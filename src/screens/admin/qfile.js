// قراءة النص من ملف أسئلة: PDF أو Word (docx) أو نص عادي
const nfkc = (s) => String(s || '').normalize('NFKC').replace(/\u00a0/g, ' ')

async function pdfText(file) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.min.mjs')
  const worker = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const pages = []
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent()
    // نجمّع القطع في سطور حسب الارتفاع
    const rows = []
    for (const it of tc.items) {
      if (!it.str) continue
      const y = it.transform[5]
      const x = it.transform[4]
      let r = rows.find((q) => Math.abs(q.y - y) < 4)
      if (!r) { r = { y, parts: [] }; rows.push(r) }
      r.parts.push({ x, w: it.width || 0, h: Math.abs(it.transform[3]) || 10, s: it.str.normalize('NFKC') })
    }
    rows.sort((a, b) => b.y - a.y)
    const lines = rows.map((r) => {
      const all = r.parts.map((q) => q.s).join('')
      const ar = (all.match(/[\u0600-\u06FF]/g) || []).length > all.replace(/\s/g, '').length / 3
      const glyph = r.parts.reduce((n, q) => n + q.s.length, 0) / r.parts.length <= 1.4
      if (glyph) {
        // كل حرف قطعة لوحده: نرتّبهم بصريًا ونحط مسافات من الفراغات
        r.parts.sort((a, b) => a.x - b.x)
        const vis = []
        r.parts.forEach((q, i) => {
          const prev = r.parts[i - 1]
          if (prev && !/\s$/.test(prev.s) && !/^\s/.test(q.s) && q.x - (prev.x + prev.w) > q.h * 0.18) vis.push(' ')
          vis.push(q.s)
        })
        if (!ar) return vis.join('').replace(/\s+/g, ' ').trim()
        // عربي: الترتيب بصري (من الشمال لليمين)، فنعكسه ونرجّع الأرقام واللاتيني زي ما هي
        const sw = { '(': ')', ')': '(', '[': ']', ']': '[' }
        const toks = vis.reverse().map((c) => sw[c] || c)
        const isL = (t) => /^[A-Za-z0-9٠-٩]+$/.test(t)
        const outT = []
        for (let i = 0; i < toks.length;) {
          if (/^[A-Za-z0-9٠-٩]+$/.test(toks[i])) {
            let j = i
            while (j < toks.length && isL(toks[j])) j++
            outT.push(...toks.slice(i, j).reverse())
            i = j
          } else outT.push(toks[i++])
        }
        return outT.join('').replace(/\s+/g, ' ').trim()
      }
      return r.parts.map((q) => q.s).join(' ').replace(/\s+/g, ' ').trim()
    })
    pages.push(lines.join('\n'))
  }
  return pages.join('\n')
}

async function inflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw')
  const w = ds.writable.getWriter()
  w.write(bytes); w.close()
  return new Uint8Array(await new Response(ds.readable).arrayBuffer())
}

async function docxText(file) {
  const buf = new Uint8Array(await file.arrayBuffer())
  const dv = new DataView(buf.buffer)
  // نلاقي word/document.xml جوه الـ zip
  let eocd = -1
  for (let i = buf.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new Error('ملف Word مش سليم')
  const n = dv.getUint16(eocd + 10, true)
  let p = dv.getUint32(eocd + 16, true)
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(p + 10, true)
    const csize = dv.getUint32(p + 20, true)
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true)
    const off = dv.getUint32(p + 42, true)
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl))
    if (name === 'word/document.xml') {
      const lnl = dv.getUint16(off + 26, true), lel = dv.getUint16(off + 28, true)
      const data = buf.subarray(off + 30 + lnl + lel, off + 30 + lnl + lel + csize)
      const xml = new TextDecoder().decode(method === 0 ? data : await inflateRaw(data))
      return xml
        .replace(/<w:tab\/>/g, ' ').replace(/<w:br\/>/g, '\n').replace(/<\/w:p>/g, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    }
    p += 46 + nl + el + cl
  }
  throw new Error('ملف Word مش سليم')
}

// بعض ملفات PDF بتطلّع العربي بالمقلوب (حروف وكلمات)؛ بنكتشف ده سطر بسطر ونصلحه
const revLine = (l) => {
  const sw = { '(': ')', ')': '(', '[': ']', ']': '[' }
  return [...l].reverse().map((c) => sw[c] || c).join('').replace(/[A-Za-z0-9٠-٩]+(?:[.,:][A-Za-z0-9٠-٩]+)*/g, (m) => [...m].reverse().join(''))
}
function fixVisual(text) {
  const lines = text.split('\n')
  const score = (l) => {
    let rv = 0, fw = 0
    for (const w of l.split(/\s+/)) {
      if ((w.match(/[\u0600-\u06FF]/g) || []).length < 3) continue
      if (/^[ةىءئ]/.test(w) || /لا$/.test(w) || /^[^\u0600-\u06FF]*[ةى]/.test(w)) rv++
      if (/^ال/.test(w) || /[ةى]$/.test(w) && w.length > 2) fw++
    }
    return [rv, fw]
  }
  const sc = lines.map(score)
  const totRv = sc.reduce((n, [r, f]) => n + (r > f ? 1 : 0), 0)
  const totFw = sc.reduce((n, [r, f]) => n + (f > r ? 1 : 0), 0)
  if (totRv <= totFw) return text
  return lines.map((l, i) => {
    const [r, f] = sc[i]
    if (r > f) return revLine(l)
    if (r === f && /\s[(\[]\s*[أابجدa-dA-D]\s*$/.test(l)) return revLine(l)
    return l
  }).join('\n')
}

// بيرجّع { text, note } — note لو الملف صور أو مفيهوش نص
export async function fileToText(file) {
  const n = (file.name || '').toLowerCase()
  let text = ''
  if (n.endsWith('.pdf') || file.type === 'application/pdf') text = await pdfText(file)
  else if (n.endsWith('.docx')) text = await docxText(file)
  else if (n.endsWith('.doc')) return { text: '', note: 'ملف doc القديم مش مدعوم. احفظه docx أو PDF.' }
  else if (/\.(png|jpe?g|webp|heic)$/.test(n) || file.type.startsWith('image/')) return { text: '', note: 'الصور مش بتتقرا. ارفع PDF فيه نص، أو الصق النص.' }
  else text = await file.text()
  text = nfkc(text).replace(/ا([إأآ])ل/g, 'ال$1')
  if (n.endsWith('.pdf') || file.type === 'application/pdf') text = text.replace(/ا([إأآ])ل/g, 'ال$1')
  if (!text.trim()) return { text: '', note: 'الملف ده صور (سكان) ومفيهوش نص أقدر أقراه. ارفع نسخة PDF/Word فيها نص، أو الصق الأسئلة.' }
  return { text, note: '' }
}
