// ---------------------------------------------------------------------------
// كشف التاسكات PDF — نفس شكل الملف اللي بعته للأمين: ورقة A4 بالعربي،
// بألوان التطبيق وخطوطه، فيها كل تاسك ومعاه جدول الحالة لكل خادم.
//
// بنرسم الصفحة على canvas (عشان العربي يتشكّل صح والخطوط تبان زي الشاشة)
// وبعدين نحط الصورة JPEG جوه PDF بنفس طريقة cardsPdf.js — من غير أي مكتبة.
// ---------------------------------------------------------------------------

import { buildTaskRoster } from './taskRoster.js'

const A4 = { w: 595.28, h: 841.89 }            // A4 طولي بالنقط
const W = 1240                                  // 150dpi
const H = 1754
const M = 78                                    // الهامش
const FOOT = 70

const C = {
  marble: '#f7f4ee', surface: '#ffffff', ink: '#161c2b', muted: '#5e6474',
  line: '#e3dccd', navy: '#1c2b4a', gold: '#a8803a', goldText: '#7d5b22',
  goldSoft: '#efe4cc', ok: '#2f7457', okBg: '#dcefe6', danger: '#9a3b2c', dangerBg: '#f3ded8',
}
// خطوط الورقة: العربي الأول، وبعدهم خط الإيموجي عشان 🔥 والقلوب تطلع صح مش مربعات
const F_EMOJI = '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", "Android Emoji", sans-serif'
const F_DISP = `Alexandria, ${F_EMOJI}`
const F_BODY = `"IBM Plex Sans Arabic", ${F_EMOJI}`

const AR_DAYS = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد']
const AR_MONTHS = ['', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

// توقيت القاهرة ثابت +2 (مصر رجعت للتوقيت الشتوي) — نفس اللي التطبيق بيعرضه
export function cairoDate(ts) {
  const d = new Date(ts)
  if (!d || Number.isNaN(d.getTime())) return null
  return new Date(d.getTime() + 2 * 3600 * 1000)
}
export function arWhen(ts, withTime = true) {
  const d = cairoDate(ts)
  if (!d) return '—'
  let s = `${AR_DAYS[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${AR_MONTHS[d.getUTCMonth() + 1]} ${d.getUTCFullYear()}`
  if (withTime) {
    const h = d.getUTCHours() % 12 || 12
    s += ` — ${h}:${String(d.getUTCMinutes()).padStart(2, '0')} ${d.getUTCHours() < 12 ? 'ص' : 'م'}`
  }
  return s
}

async function loadFonts() {
  // لو خط مش راضي يتحمّل (نت بطيء أو بلوكر) منستناش أكتر من ٤ ثواني — التصدير بيكمل بالخط البديل
  const load = (async () => {
    await Promise.all([
      document.fonts.load(`800 40px ${F_DISP}`),
      document.fonts.load(`600 20px ${F_BODY}`),
      document.fonts.load(`400 20px ${F_BODY}`),
      document.fonts.load(`700 20px ${F_BODY}`),
    ])
    await document.fonts.ready
  })()
  try {
    await Promise.race([load, new Promise((r) => setTimeout(r, 4000))])
  } catch { /* الخطوط هتشتغل بالبديل لو مش متاحة */ }
}

function loadImage(src, cors = false) {
  return new Promise((resolve) => {
    const img = new Image()
    if (cors) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

// صورة مرفقة في تسليم: بنحطها بأقصى عرض 600px وأقصى ارتفاع 380px عشان الملف مايتقلش
function picSize(img) {
  const s = Math.min(1, 600 / (img.naturalWidth || 1), 380 / (img.naturalHeight || 1))
  return { w: Math.max(40, Math.round((img.naturalWidth || 1) * s)), h: Math.max(30, Math.round((img.naturalHeight || 1) * s)) }
}

const encoder = new TextEncoder()

// PDF صفحة لكل صورة — بنكتب الملف بإيدينا زي cardsPdf.js
function imagesPdfBlob(pages) {
  const parts = []
  let size = 0
  const push = (v) => { const b = typeof v === 'string' ? encoder.encode(v) : v; parts.push(b); size += b.length }
  const offsets = []
  const objStart = (n) => { offsets[n] = size; push(`${n} 0 obj\n`) }
  const objEnd = () => push('endobj\n')

  let next = 3
  const built = pages.map((p) => {
    const pageObj = next++
    const imgObj = next++
    const contentObj = next++
    return { ...p, pageObj, imgObj, contentObj }
  })
  const total = next

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')

  objStart(1); push('<< /Type /Catalog /Pages 2 0 R >>\n'); objEnd()
  objStart(2); push(`<< /Type /Pages /Count ${built.length} /Kids [${built.map((p) => `${p.pageObj} 0 R`).join(' ')}] >>\n`); objEnd()

  for (const p of built) {
    objStart(p.pageObj)
    push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /XObject << /Im0 ${p.imgObj} 0 R >> >> /Contents ${p.contentObj} 0 R >>\n`)
    objEnd()

    objStart(p.imgObj)
    push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`)
    push(p.jpeg)
    push('\nendstream\n')
    objEnd()

    const content = `q\n${A4.w} 0 0 ${A4.h} 0 0 cm\n/Im0 Do\nQ\n`
    const cb = encoder.encode(content)
    objStart(p.contentObj)
    push(`<< /Length ${cb.length} >>\nstream\n`); push(cb); push('endstream\n')
    objEnd()
  }

  const xrefAt = size
  let xref = `xref\n0 ${total}\n0000000000 65535 f \n`
  for (let n = 1; n < total; n += 1) xref += `${String(offsets[n] || 0).padStart(10, '0')} 00000 n \n`
  push(xref)
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}

function jpegBytes(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob(async (b) => {
      const buf = await b.arrayBuffer()
      resolve(new Uint8Array(buf))
    }, 'image/jpeg', 0.9)
  })
}

/* ------------------------------ الرسم ------------------------------ */
function makePen(ctx, logo) {
  const pen = {
    y: M,
    ctx,
    roundRect(x, y, w, h, r, fill, stroke) {
      ctx.beginPath()
      ctx.moveTo(x + r, y)
      ctx.arcTo(x + w, y, x + w, y + h, r)
      ctx.arcTo(x + w, y + h, x, y + h, r)
      ctx.arcTo(x, y + h, x, y, r)
      ctx.arcTo(x, y, x + w, y, r)
      ctx.closePath()
      if (fill) { ctx.fillStyle = fill; ctx.fill() }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke() }
    },
    text(str, x, y, { font, color = C.ink, align = 'right', size = 20, dir = 'rtl' } = {}) {
      ctx.font = font || `400 ${size}px ${F_BODY}`
      ctx.fillStyle = color
      ctx.textAlign = align
      ctx.direction = dir
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(str, x, y)
    },
    wrap(str, maxW, font) {
      ctx.font = font
      const lines = []
      let cur = ''
      const flushCur = () => { if (cur) { lines.push(cur); cur = '' } }
      for (const w of String(str || '').split(/\s+/).filter(Boolean)) {
        // كلمة أطول من السطر (زي لينك طويل): بنقصها بالسطر بدل ما تطلع بره الورقة
        if (ctx.measureText(w).width > maxW) {
          flushCur()
          let buf = ''
          for (const ch of w) {
            if (buf && ctx.measureText(buf + ch).width > maxW) { lines.push(buf); buf = ch } else buf += ch
          }
          if (buf) cur = buf
          continue
        }
        const test = cur ? `${cur} ${w}` : w
        if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w } else cur = test
      }
      flushCur()
      return lines.length ? lines : ['']
    },
    logo,
  }
  return pen
}

function drawHeader(pen, { first, title, dateLine, subtitle }) {
  const { ctx } = pen
  const h = first ? 152 : 96
  pen.roundRect(M, pen.y, W - 2 * M, h, 26, C.navy)
  if (first) {
    if (pen.logo) {
      ctx.save()
      ctx.beginPath(); ctx.arc(W - M - 44, pen.y + 52, 38, 0, Math.PI * 2); ctx.closePath()
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip()
      ctx.drawImage(pen.logo, W - M - 82, pen.y + 14, 76, 76)
      ctx.restore()
    }
    pen.text('أسرة آڤا مينا', W - M - 100, pen.y + 62, { font: `800 38px ${F_DISP}`, color: '#fff', size: 38 })
    pen.text(subtitle || 'كشف التاسكات — الاسم والميعاد والحالة لكل خادم', W - M - 100, pen.y + 104, { color: '#e8e4d8', size: 19 })
    pen.roundRect(M + 20, pen.y + 26, 176, 100, 16, C.gold)
    pen.text('اتعمل يوم', M + 108, pen.y + 66, { color: '#fff', size: 17, align: 'center' })
    pen.text(dateLine, M + 108, pen.y + 100, { font: `700 19px ${F_BODY}`, color: '#fff', size: 19, align: 'center' })
  } else {
    pen.text(title || 'كشف التاسكات', W - M - 24, pen.y + 60, { font: `800 26px ${F_DISP}`, color: '#fff', size: 26 })
    pen.text(dateLine, M + 24, pen.y + 60, { color: '#e8e4d8', size: 17, align: 'left' })
  }
  pen.y += h + 18
}

function drawChips(pen, chips) {
  const { ctx } = pen
  ctx.font = `600 17px ${F_BODY}`
  let x = W - M
  for (const c of chips) {
    const tw = ctx.measureText(c).width + 34
    x -= tw
    pen.roundRect(x, pen.y, tw, 38, 19, C.goldSoft)
    pen.text(c, x + tw - 17, pen.y + 26, { font: `600 17px ${F_BODY}`, color: C.goldText, size: 17 })
    x -= 10
  }
  pen.y += 38 + 18
}

function drawTask(pen, task, roster, doneCount) {
  const { ctx } = pen
  const top = pen.y
  const cardW = W - 2 * M

  // عنوان التاسك + العدد
  pen.roundRect(M, top, cardW, 66, 16, C.surface, C.line)
  pen.text(task.title, W - M - 18, top + 44, { font: `800 25px ${F_DISP}`, color: C.navy, size: 25 })
  pen.text(`${doneCount} من ${roster.length} سلّموا`, M + 18, top + 42, { font: `700 18px ${F_BODY}`, color: C.gold, size: 18, align: 'left' })
  pen.y = top + 66 + 12

  // الحقائق
  const boxes = [
    ['آخر ميعاد', arWhen(task.deadline)],
    ['اتكتب يوم', arWhen(task.created_at, false)],
    ['مين عليه', `كل الخدام (${roster.length})`],
  ]
  const gap = 14
  const bw = (cardW - 2 * gap) / 3
  boxes.forEach(([k, v], i) => {
    const x = W - M - bw - i * (bw + gap)
    pen.roundRect(x, pen.y, bw, 84, 14, C.marble, C.line)
    pen.text(k, x + bw - 14, pen.y + 30, { color: C.muted, size: 16 })
    pen.text(v, x + bw - 14, pen.y + 62, { font: `700 18px ${F_BODY}`, color: C.ink, size: 18 })
  })
  pen.y += 84 + 14

  // الوصف
  if (task.description) {
    const font = `400 17px ${F_BODY}`
    const inner = cardW - 40
    const lines = []
    for (const raw of String(task.description).split('\n')) {
      if (!raw.trim()) { lines.push(''); continue }
      lines.push(...pen.wrap(raw, inner, font))
    }
    const lh = 29
    const pad = 10
    const dh = lines.length * lh + pad * 2
    pen.roundRect(M, pen.y, cardW, dh, 14, '#fbf9f4', C.line)
    ctx.fillStyle = C.gold
    ctx.fillRect(W - M - 5, pen.y + 10, 5, dh - 20)
    let yy = pen.y + pad
    for (const l of lines) {
      if (l) pen.text(l, W - M - 22, yy + 20, { font, color: '#2a3040', size: 17 })
      yy += lh
    }
    pen.y += dh + 14
  }

  // الجدول
  const cols = [0.44, 0.24, 0.32] // اسم / حالة / وقت التسليم (من اليمين)
  const xs = []
  let acc = W - M
  for (const c of cols) { xs.push(acc); acc -= cardW * c }
  const rowH = 36

  const head = () => {
    pen.roundRect(M, pen.y, cardW, rowH, 10, C.navy)
    pen.text('الخادم', xs[0] - 16, pen.y + 25, { font: `600 18px ${F_BODY}`, color: '#fff', size: 18 })
    pen.text('الحالة', xs[1] - 16, pen.y + 25, { font: `600 18px ${F_BODY}`, color: '#fff', size: 18 })
    pen.text('وقت التسليم', xs[2] - 16, pen.y + 25, { font: `600 18px ${F_BODY}`, color: '#fff', size: 18 })
    pen.y += rowH
  }
  head()

  roster.forEach((r, i) => {
    if (i % 2 === 1) { ctx.fillStyle = '#fbf9f4'; ctx.fillRect(M, pen.y, cardW, rowH) }
    ctx.strokeStyle = '#eee7d8'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(M, pen.y + rowH); ctx.lineTo(W - M, pen.y + rowH); ctx.stroke()
    pen.text(r.name || 'من غير اسم في الأعضاء', xs[0] - 16, pen.y + 25,
      { font: r.name ? `600 18px ${F_BODY}` : `400 17px ${F_BODY}`, color: r.name ? C.ink : '#b9b3a4', size: 18 })
    const tw = 74
    pen.roundRect(xs[1] - 16 - tw, pen.y + 7, tw, 24, 12, r.submitted ? C.okBg : C.dangerBg)
    pen.text(r.submitted ? 'سلّم' : 'لسه', xs[1] - 16 - tw / 2, pen.y + 24,
      { font: `700 16px ${F_BODY}`, color: r.submitted ? C.ok : C.danger, size: 16, align: 'center' })
    pen.text(r.submitted ? arWhen(r.at) : '—', xs[2] - 16, pen.y + 25, { color: C.muted, size: 17 })
    pen.y += rowH
  })

  pen.y += 10
}

/* ------------------------------ المُصدِّر ------------------------------ */
/**
 * tasks: [{ id, title, description, deadline, created_at }]
 * subsByTask: { [taskId]: [{ email, name, created_at }] }
 * staff: [{ email }] — قايمة الخدام من جدول staff
 * members: [{ email, full_name }]
 * admins: [email] — أمناء بيتشالوا من القايمة (اختياري)
 */
export async function tasksPdfBlob({ tasks = [], subsByTask = {}, roster: givenRoster = null, staff = [], members = [], admins = [], amins = [], today = new Date() }) {
  await loadFonts()
  const logo = await loadImage('/logo-192.png')

  // القايمة واحدة في كل حاجة: نفس دالة الشاشة (خدام بس — من غير الأمناء وأمينة الأسرة والصفوف من غير اسم)
  const roster = Array.isArray(givenRoster) && givenRoster.length
    ? givenRoster
      .map((r) => ({ email: String(r.email || '').trim().toLowerCase(), name: String(r.name || '').replace(/\s+/g, ' ').trim() }))
      .filter((r) => r.email && r.name)
    : buildTaskRoster({ staff, members, admins, amins })

  const day = today.getDate()
  const dateLine = `${day} ${AR_MONTHS[today.getMonth() + 1]} ${today.getFullYear()}`
  const list = [...tasks].sort((a, b) => new Date(a.deadline) - new Date(b.deadline))

  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  const pages = []

  const newPage = (first) => {
    ctx.fillStyle = C.marble
    ctx.fillRect(0, 0, W, H)
    const pen = makePen(ctx, logo)
    drawHeader(pen, { first, dateLine })
    if (first) {
      const totalDone = list.reduce((n, t) => n + (subsByTask[t.id] || []).length, 0)
      drawChips(pen, [`عدد التاسكات: ${list.length}`, `الخدام في القايمة: ${roster.length}`, `سلّموا: ${totalDone}`])
    }
    pen.text('نسخة من بيانات التطبيق لحظة الضغط على الزر', M, H - 34, { color: C.muted, size: 15, align: 'left' })
    pen.text(`صفحة ${pages.length + 1}`, W - M, H - 34, { color: C.muted, size: 15 })
    return pen
  }

  let pen = newPage(true)

  for (const t of list) {
    const subs = subsByTask[t.id] || []
    const subByEmail = new Map(subs.map((s) => [String(s.email || '').toLowerCase(), s]))
    const rows = roster.map((r) => ({ ...r, submitted: subByEmail.has(r.email), at: subByEmail.get(r.email)?.created_at }))
    rows.sort((a, b) => (a.submitted === b.submitted ? (a.name || '').localeCompare(b.name || '', 'ar') : a.submitted ? -1 : 1))

    // مساحة كافية؟ (عنوان + حقائق + أول ٦ صفوف على الأقل)
    if (pen.y + 66 + 12 + 84 + 14 + 36 * 5 > H - FOOT) {
      pages.push({ jpeg: await jpegBytes(canvas), w: W, h: H })
      pen = newPage(false)
    }
    drawTask(pen, t, rows, rows.filter((r) => r.submitted).length)
  }

  if (!list.length) {
    pen.text('مفيش تاسكات لحد دلوقتي.', W - M, pen.y + 40, { color: C.muted, size: 22 })
  }

  pages.push({ jpeg: await jpegBytes(canvas), w: W, h: H })
  return imagesPdfBlob(pages)
}

/* ------------------------------ تفريغ التاسكات ------------------------------ */
// ورقة «تفريغ التاسكات»: كل تاسك وتحته **محتوى التسليمات** (النص + اللينكات + أسماء الملفات)،
// من غير أي أسماء خدام. نفس ورقة التطبيق (ورق كريمي، حدود، ألوان).
const DG_PAD = 22
const DG_LH = 30
const DG_SLH = 26
const DG_F = `400 19px ${F_BODY}`
const DG_SF = `400 17px ${F_BODY}`
const DG_FILES = `600 17px ${F_BODY}`

function wrapLines(pen, text, maxW, font) {
  const out = []
  for (const raw of String(text || '').split('\n')) {
    if (!raw.trim()) { out.push(''); continue }
    out.push(...pen.wrap(raw, maxW, font))
  }
  return out
}

function drawDigestHead(pen, b, cont) {
  const cardW = W - 2 * M
  const top = pen.y
  const h = cont ? 52 : 74
  pen.roundRect(M, top, cardW, h, 16, C.navy)
  pen.text(cont ? `${b.title} (تابع)` : b.title, W - M - DG_PAD, top + (cont ? 34 : 40), { font: `800 ${cont ? 22 : 27}px ${F_DISP}`, color: '#fff', size: cont ? 22 : 27 })
  pen.text(`${b.items.length} تسليم`, M + DG_PAD, top + (cont ? 34 : 40), { font: `700 18px ${F_BODY}`, color: '#e8e4d8', size: 18, align: 'left' })
  if (!cont) pen.text(b.deadline ? `آخر ميعاد: ${arWhen(b.deadline)}` : 'مفيش ميعاد', M + DG_PAD, top + 64, { color: '#cfc9ba', size: 15, align: 'left' })
  pen.y = top + h + 12
}

function itemHeight(pen, it, innerW, pics = {}) {
  const body = it.body ? wrapLines(pen, it.body, innerW, DG_F) : []
  const links = it.links ? wrapLines(pen, it.links, innerW, DG_SF) : []
  let h = 22 + (body.length || (it.noPlaceholder ? 0 : 1)) * DG_LH
  if (links.length) h += 8 + links.length * DG_SLH
  for (const f of it.files || []) {
    const p = pics[f?.path]
    h += p ? p.h + 26 : 26
  }
  return h + 8
}

function drawItem(pen, it, innerW, h, pics = {}) {
  const cardW = W - 2 * M
  const top = pen.y
  pen.roundRect(M, top, cardW, h, 14, C.surface, C.line)
  // رقم التسليم
  const cx = W - M - DG_PAD - 14
  pen.ctx.fillStyle = C.goldSoft
  pen.ctx.beginPath(); pen.ctx.arc(cx, top + 26, 14, 0, Math.PI * 2); pen.ctx.fill()
  pen.text(String(it.n), cx, top + 32, { font: `700 16px ${F_BODY}`, color: C.goldText, size: 16, align: 'center' })
  const x = W - M - DG_PAD - 40
  let y = top + 22
  const body = it.body ? wrapLines(pen, it.body, innerW, DG_F) : []
  if (body.length) {
    for (const l of body) { if (l) pen.text(l, x, y + 20, { font: DG_F, color: C.ink, size: 19 }); y += DG_LH }
  } else if (!it.noPlaceholder) {
    pen.text('(من غير نص — ملفات أو لينكات)', x, y + 20, { font: DG_SF, color: C.muted, size: 17 })
    y += DG_LH
  }
  if (it.links) {
    y += 8
    for (const l of wrapLines(pen, it.links, innerW, DG_SF)) {
      if (l) pen.text(l, x, y + 17, { font: DG_SF, color: C.navy, size: 17 })
      y += DG_SLH
    }
  }
  for (const f of it.files || []) {
    const size = f?.size ? ` — ${Math.round(f.size / 1024)} ك.ب` : ''
    const p = pics[f?.path]
    if (p) {
      // الصورة نفسها جوه الـPDF، وتحتها اسمها
      try { pen.ctx.drawImage(p.img, W - M - DG_PAD - p.w, y, p.w, p.h) } catch { /* لو فشل الرسم نكمل بالاسم */ }
      y += p.h + 4
      pen.text(`${String(f?.name || 'صورة')}${size}`, x, y + 14, { font: `400 14px ${F_BODY}`, color: C.muted, size: 14 })
      y += 22
    } else {
      pen.text(`ملف: ${String(f?.name || 'بدون اسم')}${size}`, x, y + 18, { font: DG_FILES, color: C.goldText, size: 17 })
      y += 26
    }
  }
  pen.y = top + h + 12
}

/**
 * blocks: [{ id, title, description, deadline, items: [{ n, body, links, files: [{name,size}] }] }]
 */
function chunkText(pen, text, innerW, maxLines) {
  const lines = wrapLines(pen, text, innerW, DG_F)
  if (lines.length <= maxLines) return [String(text || '')]
  const out = []
  for (let i = 0; i < lines.length; i += maxLines) out.push(lines.slice(i, i + maxLines).join('\n'))
  return out
}

/**
 * blocks: [{ id, title, description, deadline, items, files }] — من buildDigest في lib/taskDigest.js
 * images: { [filePath]: signedUrl } — الصور المرفقة بتتحط جوه الـPDF (أول ١٢ صورة)
 */
export async function digestPdfBlob({ blocks = [], images = {}, today = new Date() }) {
  await loadFonts()
  const logo = await loadImage('/logo-192.png')

  // الصور: أول ١٢ صورة بس، ولو صورة مش راضية تتحمّل بنكتب اسمها
  const pics = {}
  let picCount = 0
  const filesOf = (b) => (b.items || []).flatMap((it) => it.files || [])
  for (const b of blocks) {
    for (const f of filesOf(b)) {
      if (picCount >= 12) break
      if (!f?.path || pics[f.path] || !/^image\//.test(f.type || '')) continue
      const url = images[f.path]
      if (!url) continue
      const img = await loadImage(url, true)
      if (!img || !img.naturalWidth) continue
      const { w, h } = picSize(img)
      pics[f.path] = { img, w, h }
      picCount += 1
    }
  }

  const day = today.getDate()
  const dateLine = `${day} ${AR_MONTHS[today.getMonth() + 1]} ${today.getFullYear()}`
  const totalItems = blocks.reduce((n, b) => n + (b.items || []).length, 0)

  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  const pages = []
  const flush = async () => { pages.push({ jpeg: await jpegBytes(canvas), w: W, h: H }) }

  const newPage = (first) => {
    ctx.fillStyle = C.marble
    ctx.fillRect(0, 0, W, H)
    const pen = makePen(ctx, logo)
    drawHeader(pen, { first, title: 'تفريغ التاسكات', dateLine, subtitle: 'تفريغ التاسكات — محتوى تسليمات كل تاسك' })
    if (first) drawChips(pen, [`عدد التاسكات: ${blocks.length}`, `التسليمات: ${totalItems}`])
    pen.text('نسخة من بيانات التطبيق لحظة الضغط على الزر', M, H - 34, { color: C.muted, size: 15, align: 'left' })
    pen.text(`صفحة ${pages.length + 1}`, W - M, H - 34, { color: C.muted, size: 15 })
    return pen
  }

  let pen = newPage(true)
  const cardW = W - 2 * M
  const innerW = cardW - DG_PAD * 2 - 46
  const MAX_LINES = 34 // أقصى عدد سطور في كارت واحد — الباقي بينزل كارت تاني (عشان مفيش كارت أكبر من صفحة)

  // بيرسم كارت نص، وبيقسمه على قد المساحة الفاضية في الصفحة (عشان الورق مايبقاش فاضي)
  const drawTextCard = async (b, n, text, extraFiles = []) => {
    let remaining = wrapLines(pen, text, innerW, DG_F)
    if (!remaining.length) remaining = ['']
    while (remaining.length) {
      const fit = Math.max(3, Math.min(MAX_LINES, Math.floor((H - FOOT - pen.y - 44) / DG_LH)))
      const chunk = remaining.slice(0, fit)
      const isLast = chunk.length === remaining.length
      const card = { n, body: chunk.join('\n'), links: '', files: isLast ? extraFiles : [], noPlaceholder: true }
      const h = itemHeight(pen, card, innerW, pics)
      if (pen.y + h > H - FOOT) { await flush(); pen = newPage(false); drawDigestHead(pen, b, true); continue }
      drawItem(pen, card, innerW, h, pics)
      remaining = remaining.slice(fit)
    }
  }

  for (const b of blocks) {
    if (pen.y + 74 + 170 > H - FOOT) { await flush(); pen = newPage(false) }
    drawDigestHead(pen, b, false)
    if (b.description) {
      for (const l of wrapLines(pen, b.description, innerW, DG_SF)) {
        if (pen.y + DG_SLH > H - FOOT) { await flush(); pen = newPage(false); drawDigestHead(pen, b, true) }
        if (l) pen.text(l, W - M - DG_PAD, pen.y + 17, { font: DG_SF, color: C.muted, size: 17 })
        pen.y += DG_SLH
      }
      pen.y += 8
    }

    if (!b.items.length) {
      pen.text('محدش سلّم لسه.', W - M - DG_PAD, pen.y + 20, { color: C.muted, size: 18 })
      pen.y += 40
      continue
    }
    for (const it of b.items) {
      const text = [it.body, it.links].filter(Boolean).join('\n')
      if (text.trim()) await drawTextCard(b, it.n, text, it.files || [])
      else if ((it.files || []).length) {
        const card = { n: it.n, body: '', links: '', files: it.files, noPlaceholder: true }
        const h = itemHeight(pen, card, innerW, pics)
        if (pen.y + h > H - FOOT) { await flush(); pen = newPage(false); drawDigestHead(pen, b, true) }
        drawItem(pen, card, innerW, h, pics)
      }
    }
    pen.y += 6
  }

  if (!blocks.length) pen.text('مفيش تاسكات لحد دلوقتي.', W - M, pen.y + 40, { color: C.muted, size: 22 })

  await flush()
  return imagesPdfBlob(pages)
}
