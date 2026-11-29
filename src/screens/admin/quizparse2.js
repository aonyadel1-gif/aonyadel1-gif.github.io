// قراءة مرنة للأسئلة: بترجّع أسئلة جاهزة للمراجعة، وبتعلّم المشكوك فيه بدل ما ترفضه
const D = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
const LET = { 'أ': 0, 'ا': 0, 'إ': 0, 'آ': 0, 'ب': 1, 'ج': 2, 'د': 3, a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 }
const TFW = { 'صح': 0, 'صحيح': 0, 'صحيحة': 0, true: 0, t: 0, 'غلط': 1, 'خطأ': 1, 'خطا': 1, 'خاطئة': 1, 'خاطئ': 1, false: 1, f: 1 }
const OPT_RE = /^\s*[(\[]?\s*([أابجدإآA-Da-d]|[1-4١-٤])\s*[)\]\-.:：]\s*(?=\S)/
const OPT_INLINE = /(?:^|\s)[(\[]?([أابجدA-Da-d])[)\]\-.:]\s*(?=\S)/g
const ANS_RE = /^\s*(?:الإجابة الصحيحة|الاجابة الصحيحة|الإجابة النموذجية|الإجابه|الإجابة|الاجابة|الجواب|الحل|answer|ans|correct)\s*[:：\-=]?\s*(.*)$/i
const KEY_RE = /^\s*(?:الإجابات|الاجابات|مفتاح الإجابة|مفتاح الاجابة|answers?|answer key)\s*[:：\-]?\s*(.*)$/i
const QNUM_RE = /^\s*(?:(?:السؤال|سؤال|س|Q(?:uestion)?)\s*)?(\d{1,3})\s*[.)\-:：/]\s*(?=\S)/i
const MARK_END = /\s*(?:[*✓✔✅☑]|\(\s*(?:صح|الصحيحة|correct)\s*\))\s*$/i
const MARK_START = /^\s*(?:[*✓✔✅☑])\s*/

function ansIndex(raw, opts) {
  let v = D(raw || '').trim().replace(/^[(\[]|[)\].\s]+$/g, '').trim()
  if (!v) return -1
  const lw = v.toLowerCase()
  if (lw in TFW && (!opts.length || opts.length === 2)) return TFW[lw]
  const first = v.split(/[\s).\-:]/)[0].toLowerCase()
  if (first in LET && v.length <= 3) return LET[first]
  if (first in LET && /^[\u0600-\u06FFa-d]$/i.test(first) && /^.[)\].\-:]/.test(v)) return LET[first]
  const k = opts.findIndex((o) => o.trim() === v || (v.length > 2 && (o.includes(v) || v.includes(o.trim()))))
  if (k >= 0) return k
  if (first in TFW) return TFW[first]
  return -1
}

function finish(c, out, n) {
  if (!c.opts.length && c.q.length >= 3 && /[؟?]\s*$/.test(c.q[0])) {
    c.opts = c.q.slice(1).map((x) => { if (MARK_END.test(x) || MARK_START.test(x)) c.star = c.q.indexOf(x) - 1; return x.replace(MARK_END, '').replace(MARK_START, '').trim() })
    c.q = [c.q[0]]
  }
  const q = c.q.join(' ').replace(/\s+/g, ' ').trim()
  if (!q && !c.opts.length) return
  if (!c.opts.length && c.ans == null && c.star < 0 && c.num == null && !/[؟?]/.test(q)) return // عنوان أو كلام مش سؤال
  const flags = []
  let opts = c.opts.slice()
  let kind = 'mcq'
  const tfOpts = opts.length === 2 && opts.every((o) => o.trim().toLowerCase() in TFW)
  if (!opts.length || tfOpts) { kind = 'tf'; opts = ['صح', 'غلط'] }
  if (kind === 'mcq' && opts.length < 2) flags.push('الاختيارات ناقصة')
  if (kind === 'mcq' && opts.length > 4) { flags.push('فيه أكتر من 4 اختيارات، أخدت أول 4'); opts = opts.slice(0, 4) }
  let correct = c.star >= 0 && c.star < opts.length ? c.star : -1
  if (correct < 0 && c.ans != null) correct = ansIndex(c.ans, kind === 'tf' ? [] : opts)
  if (kind === 'tf' && correct > 1) correct = -1
  if (kind === 'mcq' && correct >= opts.length) correct = -1
  if (correct < 0) flags.push('الإجابة الصحيحة مش واضحة')
  if (!q) flags.push('نص السؤال ناقص')
  out.push({ kind, question: q, options: opts, correct, flags, n: c.num || out.length + 1 })
}

export function parseFlexible(text) {
  const t = String(text || '').replace(/\r/g, '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\t/g, ' ')
  const lines = t.split('\n').map((l) => l.trim())
  const out = []
  let cur = null
  const keys = {}
  let inKey = false
  const start = (num) => { cur = { q: [], opts: [], ans: null, star: -1, num } }
  const flush = () => { if (cur) finish(cur, out); cur = null }
  const addOpt = (txt) => {
    let s = txt.trim()
    if (MARK_END.test(s)) { cur.star = cur.opts.length; s = s.replace(MARK_END, '') }
    if (MARK_START.test(s)) { cur.star = cur.opts.length; s = s.replace(MARK_START, '') }
    cur.opts.push(s.trim())
  }
  for (const raw of lines) {
    if (!raw) { if (cur && (cur.opts.length || cur.ans != null || (cur.q.length >= 3 && /[؟?]\s*$/.test(cur.q[0])))) flush(); continue }
    const line = D(raw)
    const PAIR = /(\d+)\s*[-.):=]*\s*([أابجدA-Da-d]|صح|غلط|true|false)/gi
    const k = KEY_RE.exec(line)
    if (k) { flush(); inKey = true; (k[1] || '').replace(PAIR, (_, n, a) => { keys[+n] = a }); continue }
    if (inKey) {
      const before = Object.keys(keys).length
      line.replace(PAIR, (_, n, a) => { keys[+n] = a })
      if (Object.keys(keys).length > before || /^[\d\s\-.):=أابجدA-Za-zصحغلط,،]+$/.test(line)) continue
      inKey = false
    }
    const a = ANS_RE.exec(line)
    if (a && cur) { cur.ans = a[1]; continue }
    const qn = QNUM_RE.exec(line)
    const o = OPT_RE.exec(line)
    if (o && cur && (cur.q.length || cur.opts.length) && (!/^\d/.test(o[1]) || cur.numOpt || (cur.num == null && /[؟?:]\s*$/.test(cur.q[cur.q.length - 1] || '') && +o[1] === 1) || (cur.num == null && cur.opts.length && cur.opts.length < 4 && +o[1] === cur.opts.length + 1))) {
      if (/^\d/.test(o[1])) cur.numOpt = true
      // أكتر من اختيار في سطر واحد؟
      const body = line.slice(o[0].length)
      const inl = [...(' ' + line).matchAll(OPT_INLINE)]
      if (inl.length >= 2 && !cur.opts.length) {
        const idx = inl.map((m) => m.index + (m[0].length))
        inl.forEach((m, i) => addOpt((' ' + line).slice(idx[i], i + 1 < inl.length ? inl[i + 1].index : undefined)))
      } else addOpt(body)
      continue
    }
    if (qn) {
      if (cur && (cur.q.length || cur.opts.length)) flush()
      start(+qn[1])
      cur.q.push(line.slice(qn[0].length).replace(MARK_END, '').trim())
      const m = /\(\s*(صح|غلط|خطأ|صحيحة|خاطئة)\s*\)\s*$/.exec(line)
      if (m) { cur.ans = m[1]; cur.q[0] = cur.q[0].replace(/\(\s*(?:صح|غلط|خطأ|صحيحة|خاطئة)\s*\)\s*$/, '').trim() }
      continue
    }
    // سطر عادي: لو بعد اختيارات أو إجابة يبقى سؤال جديد، غير كده تكملة للسؤال
    if (!cur) start(null)
    else if (cur.opts.length || cur.ans != null) { flush(); start(null) }
    cur.q.push(line)
  }
  flush()
  out.forEach((q, i) => {
    q.n = q.n || i + 1
    if (q.correct < 0 && keys[q.n] != null) {
      q.correct = ansIndex(keys[q.n], q.kind === 'tf' ? [] : q.options)
      if (q.correct >= 0) q.flags = q.flags.filter((f) => f !== 'الإجابة الصحيحة مش واضحة')
    }
  })
  return out
}

export const isReady = (q) => !!q.question.trim() && q.correct >= 0 && q.correct < q.options.length && (q.kind === 'tf' || (q.options.filter((o) => o.trim()).length >= 2 && q.options.every((o, i) => i <= q.options.length - 1)))
