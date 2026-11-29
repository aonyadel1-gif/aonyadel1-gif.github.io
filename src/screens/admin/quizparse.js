// تحويل نص أسئلة (لصق أو ملف) إلى أسئلة جاهزة: اختيار من متعدد (4) أو صح/غلط
const AR = { 'أ': 0, 'ا': 0, 'ب': 1, 'ج': 2, 'د': 3 }
const LAT = { a: 0, b: 1, c: 2, d: 3 }
const TF = { 'صح': 0, 'صحيح': 0, 'true': 0, 't': 0, '✓': 0, 'غلط': 1, 'خطأ': 1, 'خطا': 1, 'false': 1, 'f': 1, '✗': 1 }
const digits = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
const clean = (s) => String(s || '').replace(/^\s*(?:س\s*)?\d+\s*[.)\-:：]\s*/, '').replace(/^\s*(?:السؤال|سؤال|س)\s*\d*\s*[:：.)\-]\s*/, '').trim()
const OPT = /^\s*([أابجدA-Da-d1-4١-٤])\s*[).\-:：]\s*(.+)$/
const ANS = /^\s*(?:الإجابة الصحيحة|الاجابة الصحيحة|الإجابة|الاجابة|الجواب|الحل|answer|ans)\s*[:：\-=]?\s*(.+)$/i

function idxOf(v, opts) {
  const x = digits(String(v).trim()).replace(/[.)]/g, '')
  if (x in TF && opts.length === 2) return TF[x]
  if (/^[1-4]$/.test(x)) return +x - 1
  if (x in AR) return AR[x]
  if (x.toLowerCase() in LAT) return LAT[x.toLowerCase()]
  const k = opts.findIndex((o) => o.trim() === x.trim())
  return k
}

function build(question, opts, ans, errs, n) {
  const q = clean(question)
  if (!q) return null
  let o = opts.map((x) => x.trim()).filter(Boolean)
  let kind = 'mcq'
  if (!o.length || (o.length === 2 && o.every((x) => x in TF))) { kind = 'tf'; o = ['صح', 'غلط'] }
  if (kind === 'mcq' && (o.length < 2 || o.length > 4)) { errs.push(`سؤال ${n}: لازم 4 اختيارات (لقيت ${o.length})`); return null }
  const c = ans == null || ans === '' ? -1 : idxOf(ans, o)
  if (c < 0 || c >= o.length) { errs.push(`سؤال ${n}: الإجابة الصحيحة مش واضحة`); return null }
  return { kind, question: q, options: o, correct: c }
}

export function parseQuestions(text) {
  const errs = []
  const out = []
  const t = String(text || '').replace(/\r/g, '').replace(/\u200f|\u200e/g, '').trim()
  if (!t) return { items: [], errs: [] }
  const hasMarkers = t.split('\n').some((l) => OPT.test(l) && !/[|\t]/.test(l)) || /^\s*(الإجابة|الاجابة|الجواب|answer)/im.test(t)
  if (!hasMarkers) {
    // سطر لكل سؤال: السؤال | اختيار | اختيار ... | الإجابة
    t.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l, i) => {
      const sep = l.includes('|') ? '|' : l.includes('\t') ? '\t' : l.includes('؛') ? '؛' : l.includes(';') ? ';' : ','
      const cells = l.split(sep).map((x) => x.trim().replace(/^"|"$/g, ''))
      if (i === 0 && /^(السؤال|question)$/i.test(cells[0])) return
      if (cells.length < 2) { errs.push(`سطر ${i + 1}: ناقص (محتاج سؤال وإجابة)`); return }
      const r = build(cells[0], cells.slice(1, -1), cells[cells.length - 1], errs, out.length + errs.length + 1)
      if (r) out.push(r)
    })
    return { items: out, errs }
  }
  const blocks = []
  let cur = []
  t.split('\n').forEach((l) => {
    if (!l.trim()) { if (cur.length) { blocks.push(cur); cur = [] } return }
    // سؤال جديد يبدأ برقم بعد أسئلة سابقة بدون سطر فاضي
    if (cur.length && /^\s*(?:س\s*)?\d+\s*[.)\-:：]\s*\S/.test(l) && !OPT.test(l) && cur.some((x) => OPT.test(x) || ANS.test(x))) { blocks.push(cur); cur = [] }
    cur.push(l)
  })
  if (cur.length) blocks.push(cur)
  blocks.forEach((b, i) => {
    let q = []
    const opts = []
    let ans = null
    let star = -1
    b.forEach((l) => {
      const a = ANS.exec(l)
      const o = OPT.exec(l)
      if (a) ans = a[1]
      else if (o && (q.length || opts.length)) {
        let tx = o[2].trim()
        if (/[*✓✔]\s*$/.test(tx)) { star = opts.length; tx = tx.replace(/\s*[*✓✔]\s*$/, '') }
        opts.push(tx)
      } else if (!opts.length) q.push(l.trim())
    })
    const r = build(q.join(' '), opts, ans ?? (star >= 0 ? String(star + 1) : null), errs, i + 1)
    if (r) out.push(r)
  })
  return { items: out, errs }
}

export const SAMPLE = `1. مين هو أول ملك على إسرائيل؟
أ) شاول
ب) داود
ج) سليمان
د) صموئيل
الإجابة: أ

2. موسى النبي قاد الشعب خارج مصر.
الإجابة: صح`
