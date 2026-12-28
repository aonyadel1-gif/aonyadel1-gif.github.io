// ---------------------------------------------------------------------------
// ملف PDF بكروت العضوية — كل كارت صورة JPEG على ورقة A4 أفقية.
// ٣×٣ كروت في الورقة بمقاس ٨٥.٦×٥٤ مم (مقاس كارت البنك) + خط قص رفيع حوالين كل كارت.
// لو اتبعت ظهر الكارت (صورة واحدة لكل الأعضاء)، كل صفحة أمامية بيتبعها صفحة ظهر،
// وأعمدة الظهر معكوسة (يمين↔شمال) عشان الطباعة على الوشين (Duplex) تتطابق كارت بكارت.
// مفيش مكتبة PDF في المشروع، فبنكتب الملف بنفسه بنفس بايتات JPEG من غير إعادة ضغط.
// ---------------------------------------------------------------------------

const A4 = { w: 841.89, h: 595.28 }          // A4 أفقي بالنقط
const CARD = { w: 242.65, h: 153.07 }         // ٨٥.٦×٥٤ مم
const COLS = 3
const ROWS = 3
const GAP_X = (A4.w - COLS * CARD.w) / (COLS + 1)
const GAP_Y = (A4.h - ROWS * CARD.h) / (ROWS + 1)

export const CARDS_PER_PAGE = COLS * ROWS

const encoder = new TextEncoder()

const place = (i, mirror = false) => {
  const col = i % COLS
  const c = mirror ? COLS - 1 - col : col
  const row = Math.floor(i / COLS)
  return {
    x: GAP_X + c * (CARD.w + GAP_X),
    y: A4.h - GAP_Y - CARD.h - row * (CARD.h + GAP_Y),
  }
}

export function cardsPdfBlob(cards = [], { backs = null } = {}) {
  const list = (cards || []).filter((c) => c && c.jpeg && c.jpeg.length)
  const back = backs && backs.jpeg && backs.jpeg.length ? backs : null
  const parts = []
  let size = 0
  const push = (v) => {
    const b = typeof v === 'string' ? encoder.encode(v) : v
    parts.push(b)
    size += b.length
  }

  const offsets = []
  const objStart = (n) => { offsets[n] = size; push(`${n} 0 obj\n`) }
  const objEnd = () => push('endobj\n')

  const frontPages = Math.max(1, Math.ceil(list.length / CARDS_PER_PAGE))

  // ترقيم الكائنات: كائن لظهر الكارت (مرة واحدة) + لكل صفحة كائن + صور + محتوى
  let next = 3
  const backImgObj = back ? next++ : null
  const pages = []
  for (let p = 0; p < frontPages; p += 1) {
    const slice = list.slice(p * CARDS_PER_PAGE, (p + 1) * CARDS_PER_PAGE)
    const pageObj = next; next += 1
    const imgs = slice.map(() => { const n = next; next += 1; return n })
    const contentObj = next; next += 1
    pages.push({ kind: 'front', pageObj, imgs, contentObj, slice })
    if (back) {
      const bPage = next; next += 1
      const bContent = next; next += 1
      pages.push({ kind: 'back', pageObj: bPage, imgs: [backImgObj], contentObj: bContent, slice })
    }
  }
  const total = next

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')

  objStart(1)
  push('<< /Type /Catalog /Pages 2 0 R >>\n')
  objEnd()

  objStart(2)
  push(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((p) => `${p.pageObj} 0 R`).join(' ')}] >>\n`)
  objEnd()

  // صورة الظهر مرة واحدة — كل صفحات الظهر بتشاور عليها
  if (back) {
    objStart(backImgObj)
    push(`<< /Type /XObject /Subtype /Image /Width ${back.w || 1080} /Height ${back.h || 680} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${back.jpeg.length} >>\nstream\n`)
    push(back.jpeg)
    push('\nendstream\n')
    objEnd()
  }

  for (const pg of pages) {
    const { kind, slice, imgs, pageObj, contentObj } = pg
    const mirror = kind === 'back'

    let content = ''
    slice.forEach((c, i) => {
      const { x, y } = place(i, mirror)
      const ref = kind === 'front' ? `Im${i}` : 'Im0'
      content += `q\n${CARD.w} 0 0 ${CARD.h} ${x.toFixed(2)} ${y.toFixed(2)} cm\n/${ref} Do\nQ\n`
    })
    content += 'q\n0.72 0.72 0.72 RG\n0.4 w\n'
    slice.forEach((c, i) => {
      const { x, y } = place(i, mirror)
      content += `${x.toFixed(2)} ${y.toFixed(2)} ${CARD.w} ${CARD.h} re S\n`
    })
    content += 'Q\n'
    const contentBytes = encoder.encode(content)

    const res = kind === 'front'
      ? imgs.map((n, i) => `/Im${i} ${n} 0 R`).join(' ')
      : `/Im0 ${backImgObj} 0 R`

    objStart(pageObj)
    push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] ` +
      `/Resources << /XObject << ${res} >> >> /Contents ${contentObj} 0 R >>\n`)
    objEnd()

    if (kind === 'front') {
      slice.forEach((c, i) => {
        objStart(imgs[i])
        push(`<< /Type /XObject /Subtype /Image /Width ${c.w || 1080} /Height ${c.h || 680} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${c.jpeg.length} >>\nstream\n`)
        push(c.jpeg)
        push('\nendstream\n')
        objEnd()
      })
    }

    objStart(contentObj)
    push(`<< /Length ${contentBytes.length} >>\nstream\n`)
    push(contentBytes)
    push('endstream\n')
    objEnd()
  }

  const xrefAt = size
  let xref = `xref\n0 ${total}\n0000000000 65535 f \n`
  for (let n = 1; n < total; n += 1) {
    xref += `${String(offsets[n] || 0).padStart(10, '0')} 00000 n \n`
  }
  push(xref)
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`)

  return new Blob(parts, { type: 'application/pdf' })
}
