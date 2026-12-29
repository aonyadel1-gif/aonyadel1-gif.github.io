// صور بتتولّد على الجهاز (من غير سيرفر): كارت العضوية، صورة اليوم للواتساب، وشهادة الحضور.
// كلها بترجّع Blob جاهز للحفظ أو المشاركة.
import { cairoDay } from './follow.js'

const PAPER = '#efe8d6'
const PAPER2 = '#fbf7ea'
const INK = '#1b1a13'
const LIME = '#c9f24d'
const RED = '#e2532f'
const MUTED = '#6b6650'

const fonts = async () => {
  try {
    await Promise.all([
      document.fonts.load('700 40px Amiri'),
      document.fonts.load('400 34px Amiri'),
      document.fonts.load('700 32px "IBM Plex Sans Arabic"'),
      document.fonts.load('400 28px "IBM Plex Sans Arabic"'),
      document.fonts.load('600 22px "IBM Plex Sans Arabic"'),
      document.fonts.load('800 26px Alexandria'),
      document.fonts.load('800 78px Alexandria'),
      document.fonts.load('600 21px "IBM Plex Sans Arabic"'),
      document.fonts.load('700 44px Amiri'),
      document.fonts.load('500 18px "IBM Plex Mono"'),
      document.fonts.load('600 38px "IBM Plex Mono"'),
      document.fonts.load('400 16px "IBM Plex Mono"'),
    ])
  } catch {
    /* خطوط بديلة */
  }
}

function canvasOf(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

// ورق بنقط خفيفة + إطار مرسوم بإيد (خطين مش مظبوطين)
function paper(ctx, w, h) {
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(27,26,19,0.06)'
  for (let y = 4; y < h; y += 6) for (let x = 4; x < w; x += 6) ctx.fillRect(x, y, 1.4, 1.4)
  ctx.strokeStyle = INK
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(18, 22)
  ctx.lineTo(w - 14, 16)
  ctx.lineTo(w - 20, h - 18)
  ctx.lineTo(16, h - 12)
  ctx.closePath()
  ctx.stroke()
}

function tape(ctx, x, y, w, h, rot) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.globalAlpha = 0.9
  ctx.fillStyle = '#e7e0c9'
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.globalAlpha = 1
  ctx.restore()
}

const rtl = (ctx, text, x, y, maxW, lineH) => {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  let line = ''
  const lines = []
  words.forEach((w) => {
    const t = line ? line + ' ' + w : w
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line)
      line = w
    } else line = t
  })
  if (line) lines.push(line)
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineH))
  return y + lines.length * lineH
}

function loadImg(src) {
  return new Promise((res, rej) => {
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.onload = () => res(im)
    im.onerror = rej
    im.src = src
  })
}

const blobOf = (c) =>
  new Promise((res) => {
    if (c.toBlob) c.toBlob((b) => res(b), 'image/jpeg', 0.92)
    else res(null)
  })

/* ---------- 1. كارت العضوية ---------- */
// ---------------------------------------------------------------------------
// كارت العضوية — التصميم المعتمد «مطبوع»
// مقاس التصميم ١٠٨٠×٦٨٠ (نفس مقاس الكارت القديم). الأمامي بس؛ الظهر واحد لكل الأعضاء.
// لو مفيش صورة، الكارت بيطلع بمونوجرام الأسرة بدل الصورة — مش بيقف.
// ---------------------------------------------------------------------------
const MONO = '"IBM Plex Mono", monospace'
const GEO = 'Alexandria, sans-serif'
const BODYF = '"IBM Plex Sans Arabic", sans-serif'
const CARD_INK = '#1b1a13'
const CARD_RED = '#e2532f'
const CARD_BROWN = '#2a2118'
const CARD_CREAM = '#f4ecd8'
const CARD_MUTED = '#6b6650'
const QR_LIGHT = '#fbf7ea'

function roundLogo(img, size) {
  if (!img) return null
  try {
    const c = canvasOf(size * 2, size * 2)
    const g = c.getContext('2d')
    g.save()
    g.beginPath()
    g.arc(size, size, size - 1, 0, Math.PI * 2)
    g.clip()
    g.drawImage(img, 0, 0, size * 2, size * 2)
    g.restore()
    return c
  } catch {
    return null
  }
}

function cardPhoto(x, px, py, pw, ph, img) {
  // إطار أبيض رفيع + ظل ناعم
  x.save()
  x.shadowColor = 'rgba(27,26,19,0.55)'
  x.shadowBlur = 34
  x.shadowOffsetY = 18
  x.fillStyle = '#ffffff'
  x.fillRect(px - 10, py - 10, pw + 20, ph + 20)
  x.restore()
  x.strokeStyle = 'rgba(27,26,19,0.18)'
  x.lineWidth = 2
  x.strokeRect(px - 10, py - 10, pw + 20, ph + 20)

  x.save()
  x.beginPath()
  x.rect(px, py, pw, ph)
  x.clip()
  if (img) {
    const sc = Math.max(pw / img.width, ph / img.height)
    x.drawImage(img, px + (pw - img.width * sc) / 2, py + (ph - img.height * sc) / 2, img.width * sc, img.height * sc)
  } else {
    x.fillStyle = '#e6dcc4'
    x.fillRect(px, py, pw, ph)
    x.fillStyle = 'rgba(107,102,80,0.55)'
    x.font = '700 120px Amiri, serif'
    x.textAlign = 'center'
    x.fillText('آ', px + pw / 2, py + ph / 2 + 42)
    x.font = '400 20px ' + BODYF
    x.fillStyle = 'rgba(107,102,80,0.7)'
    x.fillText('من غير صورة', px + pw / 2, py + ph - 30)
  }
  x.restore()

  // علامة حمرا على حرف الصورة
  x.fillStyle = CARD_RED
  x.fillRect(px - 10, py - 10, 26, 6)
  x.fillRect(px - 10, py - 10, 6, 26)
}

// رقم العضوية والحالة وتاريخ الانضمام اللي بيظهروا على الكارت.
// الرقم مش من الداتابيز: سنة الانضمام + أول ٤ حروف من الـid — ثابت لكل عضو ومش بيتغير.
export const CARD_LINK = 'https://linktr.ee/Ava_Mina_Family'
export const CARD_YEAR = 2027
export const cardNumber = (m) => {
  const y = Number(m && m.joined_year) || (m && m.created_at ? new Date(m.created_at).getFullYear() : new Date().getFullYear())
  const code = String((m && m.id) || '').replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() || '0000'
  return `AV-${CARD_YEAR}-${code}`
}
export const cardJoined = (m) => {
  const y = Number(m && m.joined_year) || (m && m.created_at ? new Date(m.created_at).getFullYear() : 0)
  return y ? String(y) : '—'
}
export const cardStatus = (m) => ((m && m.status) === 'accepted' ? 'عضو نشط' : 'بانتظار الاعتماد')

const asImg = async (v) => {
  if (!v) return null
  if (typeof v === 'object' && v.width) return v
  try { return await loadImg(v) } catch { return null }
}

// صورة الكنيسة بالقلم — متقصّة من تصميم الكارت الأصلي، وبتتحمّل مرة واحدة
let churchImg = null
const getChurch = async () => {
  if (!churchImg) churchImg = await asImg('/card-church.png')
  return churchImg
}

export const CARD_PATRON = 'أبونا ديڤيد وليم'
export const CARD_VERSE = 'هَذِهِ هِيَ وَصِيَّتِي أَنْ تُحِبُّوا بَعْضُكُمْ بَعْضًا'
export const CARD_VERSE_REF = 'يوحنا 15:12'

function cardPaper(x, W, H) {
  const g = x.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, '#f9eed9')
  g.addColorStop(1, '#f0ddbd')
  x.fillStyle = g
  x.fillRect(0, 0, W, H)
}

// وش الكارت: الورق الكريمي والموجة البني والكنيسة بالقلم، وفوقهم الصورة والاسم والرقم.
export async function memberCardBlob({ name = '', photo = null, logo = null, number = '', joined = '', status = 'عضو نشط', patron = CARD_PATRON, fit = null } = {}) {
  await fonts()
  const W = 1080
  const H = 680
  const RIGHT = 868
  const c = canvasOf(W, H)
  const x = c.getContext('2d')

  cardPaper(x, W, H)

  // الكنيسة بالقلم على الحرف اليمين
  const church = await getChurch()
  if (church) {
    x.save()
    x.globalAlpha = 0.55
    x.drawImage(church, 800, 0, 272, 545)
    x.restore()
  }

  // موجة بني في الحرف الشمال + خط كريمي جواها
  x.fillStyle = CARD_BROWN
  x.beginPath()
  x.moveTo(0, 0)
  x.lineTo(286, 0)
  x.bezierCurveTo(242, 48, 198, 72, 158, 106)
  x.bezierCurveTo(114, 144, 62, 170, 0, 186)
  x.closePath()
  x.fill()
  x.strokeStyle = 'rgba(249,238,217,0.55)'
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(262, 0)
  x.bezierCurveTo(220, 48, 178, 70, 138, 104)
  x.bezierCurveTo(96, 142, 48, 166, 0, 182)
  x.stroke()

  // شريط بني رفيع تحت الكارت بحدّ مايل
  x.fillStyle = CARD_BROWN
  x.beginPath()
  x.moveTo(0, H)
  x.lineTo(0, H - 30)
  x.bezierCurveTo(200, H - 46, 420, H - 16, 640, H - 30)
  x.bezierCurveTo(820, H - 42, 960, H - 20, W, H - 32)
  x.lineTo(W, H)
  x.closePath()
  x.fill()

  // شريط بني غامق رأسي على اليمين وفيه الاسم بالإنجليزي والسنة
  const BARX = 952
  const BARW = 108
  x.fillStyle = CARD_BROWN
  x.beginPath()
  if (x.roundRect) x.roundRect(BARX, 26, BARW, H - 52, 26)
  else x.rect(BARX, 26, BARW, H - 52)
  x.fill()
  x.save()
  x.translate(BARX + BARW / 2, H / 2)
  x.rotate(Math.PI / 2)
  x.textAlign = 'center'
  x.fillStyle = '#f0e3c6'
  x.font = '700 16px Alexandria, sans-serif'
  try { x.letterSpacing = '6px' } catch { /* مش مدعوم */ }
  x.fillText('AVA MINA FAMILY · ' + CARD_YEAR, 0, 5)
  try { x.letterSpacing = '0px' } catch { /* مش مدعوم */ }
  x.restore()

  // اللوجو فوق الشمال + اسم الأسرة في نص الكارت
  const lg = roundLogo(await asImg(logo), 98)
  if (lg) x.drawImage(lg, 42, 14, 98, 98)
  const HX = 484
  x.textAlign = 'center'
  x.fillStyle = CARD_INK
  x.font = '800 34px Alexandria, sans-serif'
  x.fillText('أسرة آڤا مينا', HX, 90)
  // الاسم بالإنجليزي تحت العربي مباشرة
  x.font = '700 16px Alexandria, sans-serif'
  try { x.letterSpacing = '2px' } catch { /* مش مدعوم */ }
  x.fillText('Ava Mina Family', HX, 120)
  try { x.letterSpacing = '0px' } catch { /* مش مدعوم */ }
  x.fillStyle = CARD_MUTED
  x.font = '500 12.5px ' + MONO
  x.fillText('MEMBER CARD · ' + CARD_YEAR, HX, 142)

  // الصورة: بولارويد مطبوع
  const im = await asImg(photo)
  const PW = 328
  const PH = 410
  const PX = 56
  const PY = 150
  const IW = PW - 28
  const IH = PH - 60
  x.save()
  x.translate(PX + PW / 2, PY + PH / 2)
  x.rotate(-1.2 * Math.PI / 180)
  x.shadowColor = 'rgba(27,26,19,0.34)'
  x.shadowBlur = 22
  x.shadowOffsetY = 12
  x.fillStyle = '#ffffff'
  x.fillRect(-PW / 2, -PH / 2, PW, PH)
  x.shadowColor = 'transparent'
  x.save()
  x.beginPath()
  x.rect(-IW / 2, -PH / 2 + 14, IW, IH)
  x.clip()
  if (im) {
    // ضبط العضو لصورته: تكبير/تصغير، تحريك يمين وشمال وفوق وتحت، وقلب
    const z = Math.min(3, Math.max(0.5, Number(fit?.zoom) || 1))
    const dx = Math.min(1, Math.max(-1, Number(fit?.dx) || 0))
    const dy = Math.min(1, Math.max(-1, Number(fit?.dy) || 0))
    const sc = Math.max(IW / im.width, IH / im.height) * z
    const dw = im.width * sc
    const dh = im.height * sc
    const cx = -IW / 2 + (IW - dw) / 2 + (dx * (dw - IW)) / 2
    const cy = -PH / 2 + 14 + (IH - dh) / 2 + (dy * (dh - IH)) / 2
    if (fit?.flip) {
      x.save()
      x.scale(-1, 1)
      x.drawImage(im, -cx - dw, cy, dw, dh)
      x.restore()
    } else {
      x.drawImage(im, cx, cy, dw, dh)
    }
  } else {
    x.fillStyle = '#e7dcc4'
    x.fillRect(-IW / 2, -PH / 2 + 14, IW, IH)
    x.fillStyle = 'rgba(107,102,80,0.4)'
    x.font = '700 120px Amiri, serif'
    x.textAlign = 'center'
    x.fillText('آ', 0, 40)
    x.font = '500 17px ' + BODYF
    x.fillStyle = 'rgba(107,102,80,0.65)'
    x.fillText('من غير صورة', 0, PH / 2 - 70)
  }
  x.restore()
  x.strokeStyle = 'rgba(27,26,19,0.12)'
  x.lineWidth = 1.5
  x.strokeRect(-IW / 2, -PH / 2 + 14, IW, IH)
  x.textAlign = 'center'
  x.font = '500 15px ' + MONO
  x.fillStyle = CARD_MUTED
  x.fillText('إصدار ' + CARD_YEAR, 0, PH / 2 - 15)
  x.fillStyle = CARD_RED
  x.fillRect(-PW / 2, -PH / 2, 26, 6)
  x.fillRect(-PW / 2, -PH / 2, 6, 26)
  x.restore()

  // راعي الأسرة تحت الصورة — سطر واحد، من غير نقطتين
  const pLabel = 'راعي الأسرة'
  const pName = String(patron || CARD_PATRON)
  x.textAlign = 'left'
  x.font = '800 30px Alexandria, sans-serif'
  x.fillStyle = CARD_RED
  x.fillText(pName, PX, 604)
  const nw = x.measureText(pName).width
  x.font = '700 24px ' + BODYF
  x.fillStyle = CARD_MUTED
  x.fillText(pLabel, PX + nw + 12, 604)

  // الاسم: الأول بحبر غامق والباقي بأحمر الشعار.
  // لو طويل بيلتف على سطرين، ولو لسه طويل بيصغر — ومابيقربش من الصورة في أي حال.
  const parts = String(name || 'اسم المخدوم').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) parts.push('اسم المخدوم')
  const NAME_MAX = RIGHT - 406 // حد الصورة + مسافة أمان
  const wrapAt = (sz) => {
    x.font = `800 ${sz}px Alexandria, sans-serif`
    const lines = []
    let cur = ''
    parts.forEach((w) => {
      const t = cur ? cur + ' ' + w : w
      if (x.measureText(t).width > NAME_MAX && cur) { lines.push(cur); cur = w } else cur = t
    })
    if (cur) lines.push(cur)
    return lines
  }
  let size = 88
  let lines = wrapAt(size)
  while (size > 30 && (lines.length > 2 || lines.some((l) => x.measureText(l).width > NAME_MAX))) {
    size -= 2
    lines = wrapAt(size)
  }
  if (lines.length > 2) {
    lines = lines.slice(0, 2)
    while (lines[1].length > 1 && x.measureText(lines[1] + '…').width > NAME_MAX) lines[1] = lines[1].slice(0, -1)
    lines[1] += '…'
  }
  const lineH = Math.round(size * 1.06)
  const bottomY = 336
  const spaceW = x.measureText(' ').width
  x.textAlign = 'right'
  let li = 0
  let cx = RIGHT
  parts.forEach((w, i) => {
    const ww = x.measureText(w).width
    if (cx < RIGHT && cx - ww < RIGHT - NAME_MAX) { li += 1; cx = RIGHT }
    if (li > lines.length - 1) return
    x.fillStyle = i === 0 ? CARD_INK : CARD_RED
    x.fillText(w, cx, bottomY - (lines.length - 1 - li) * lineH)
    cx -= ww + spaceW
  })

  // الجدول: الانضمام + الحالة
  const rowY = 410
  const lx = RIGHT - 300
  x.font = '600 24px ' + BODYF
  x.fillStyle = CARD_MUTED
  x.textAlign = 'right'
  x.fillText('الانضمام', RIGHT, rowY)
  x.fillText('الحالة', RIGHT, rowY + 80)
  x.font = '700 29px ' + BODYF
  x.fillStyle = CARD_INK
  x.textAlign = 'left'
  x.fillText(joined || '—', lx, rowY)
  x.fillText(String(status || ''), lx + 36, rowY + 80)
  x.fillStyle = CARD_RED
  x.beginPath()
  x.arc(lx + 18, rowY + 72, 8, 0, Math.PI * 2)
  x.fill()
  x.strokeStyle = 'rgba(27,26,19,0.2)'
  x.lineWidth = 2
  x.beginPath()
  x.moveTo(lx, rowY + 32)
  x.lineTo(RIGHT, rowY + 32)
  x.stroke()

  // رقم العضوية
  x.textAlign = 'right'
  x.font = '600 20px ' + BODYF
  x.fillStyle = CARD_MUTED
  x.fillText('رقم العضوية', RIGHT, 552)
  x.font = '800 50px Alexandria, sans-serif'
  x.fillStyle = CARD_INK
  x.fillText(number || '—', RIGHT, 612)

  return blobOf(c)
}

// ظهر الكارت: QR على الشمال، وشكل بني على اليمين فيه اللوجو والآية.
export async function memberCardBackBlob({ qr = '', logo = null } = {}) {
  await fonts()
  const W = 1080
  const H = 680
  const c = canvasOf(W, H)
  const x = c.getContext('2d')

  cardPaper(x, W, H)

  // شكل بني على اليمين بحدّ مايل (عمود رفيع)
  x.fillStyle = CARD_BROWN
  x.beginPath()
  x.moveTo(872, -30)
  x.bezierCurveTo(806, 110, 802, 250, 816, 366)
  x.bezierCurveTo(830, 480, 872, 580, 864, H + 30)
  x.lineTo(W + 30, H + 30)
  x.lineTo(W + 30, -30)
  x.closePath()
  x.fill()

  // اللوجو
  const lg = roundLogo(await asImg(logo), 160)
  if (lg) {
    x.save()
    x.beginPath()
    x.arc(945, 228, 88, 0, Math.PI * 2)
    x.fillStyle = '#f4e4c6'
    x.fill()
    x.restore()
    x.drawImage(lg, 865, 148, 160, 160)
  }

  // الآية + المرجع في أعلى الكارت
  x.textAlign = 'right'
  x.fillStyle = CARD_INK
  let vSize = 50
  const setV = () => { x.font = `700 ${vSize}px Amiri, serif` }
  setV()
  while (vSize > 30 && x.measureText(CARD_VERSE).width > 720) {
    vSize -= 1
    setV()
  }
  x.fillText(CARD_VERSE, 780, 96)
  x.fillStyle = CARD_MUTED
  x.font = '600 22px ' + BODYF
  x.fillText(CARD_VERSE_REF, 780, 138)

  // الـQR على ورق الكارت نفسه — من غير مربع ولا إطار حواليه
  const q = await asImg(qr)
  const FS = 400
  const FX = 300
  const FY = 146
  if (q) x.drawImage(q, FX, FY, FS, FS)
  // خط رفيع تحت الكود + «امسح الكود» بلون البني، بدل الشريط الممتلئ
  const lineW = 240
  const lineX = FX + (FS - lineW) / 2
  const lineY = FY + FS + 26
  x.strokeStyle = 'rgba(42,33,24,0.3)'
  x.lineWidth = 2
  x.beginPath()
  x.moveTo(lineX, lineY)
  x.lineTo(lineX + lineW, lineY)
  x.stroke()
  x.textAlign = 'center'
  x.fillStyle = CARD_BROWN
  x.font = '700 26px ' + BODYF
  x.fillText('امسح الكود', FX + FS / 2, lineY + 34)


  // اسم الأسرة تحت الكود — يوزّن الفراغ من غير أي لينك مكتوب
  x.textAlign = 'center'
  x.fillStyle = 'rgba(42,33,24,0.55)'
  x.font = '700 17px ' + MONO
  try { x.letterSpacing = '5px' } catch { /* مش مدعوم */ }
  x.fillText('AVA MINA FAMILY', FX + FS / 2, 646)
  try { x.letterSpacing = '0px' } catch { /* مش مدعوم */ }

  // الإصدار في الشريط البني
  x.fillStyle = '#d8bf9e'
  x.font = '500 18px ' + BODYF
  x.fillText('إصدار ' + CARD_YEAR, 945, 640)

  return blobOf(c)
}

/* ---------- 2. صورة اليوم (آية + قصة) للواتساب ---------- */
export async function dailyCardBlob({ verse = '', ref = '', story = '', storyRef = '', day = cairoDay() } = {}) {
  await fonts()
  const W = 1080
  const H = 1350
  const c = canvasOf(W, H)
  const x = c.getContext('2d')
  paper(x, W, H)
  tape(x, W / 2, 24, 260, 56, 0.03)

  x.textAlign = 'center'
  x.fillStyle = MUTED
  x.font = '400 28px "IBM Plex Sans Arabic", sans-serif'
  x.fillText('أسرة آڤا مينا · ' + day, W / 2, 96)

  x.fillStyle = INK
  x.font = '700 30px "IBM Plex Sans Arabic", sans-serif'
  x.fillText('آية اليوم', W / 2, 160)

  x.fillStyle = INK
  x.font = '400 50px Amiri, serif'
  x.textAlign = 'right'
  const y1 = rtl(x, verse, W - 110, 250, W - 240, 74)
  x.textAlign = 'center'
  x.font = '400 28px "IBM Plex Sans Arabic", sans-serif'
  x.fillStyle = MUTED
  x.fillText(ref, W / 2, y1 + 26)

  // فاصل مرسوم
  x.strokeStyle = INK
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(150, y1 + 96)
  x.lineTo(W - 150, y1 + 102)
  x.stroke()

  x.fillStyle = INK
  x.font = '700 30px "IBM Plex Sans Arabic", sans-serif'
  x.fillText('قصة اليوم', W / 2, y1 + 162)
  x.font = '400 36px Amiri, serif'
  x.textAlign = 'right'
  const y2 = rtl(x, story, W - 110, y1 + 230, W - 240, 58)
  x.textAlign = 'center'
  if (storyRef) {
    x.font = '400 26px "IBM Plex Sans Arabic", sans-serif'
    x.fillStyle = MUTED
    x.fillText(storyRef, W / 2, Math.min(y2 + 18, H - 220))
  }

  // شريط سفلي ليموني فيه اسم الأسرة + ستيكر
  x.fillStyle = LIME
  x.fillRect(70, H - 150, W - 140, 74)
  x.strokeStyle = INK
  x.lineWidth = 4
  x.strokeRect(70, H - 150, W - 140, 74)
  x.fillStyle = INK
  x.font = '700 30px "IBM Plex Sans Arabic", sans-serif'
  x.textAlign = 'center'
  x.fillText('خدمة الخلوة · أسرة آڤا مينا', W / 2, H - 100)

  x.save()
  x.translate(126, H - 196)
  x.rotate(-0.14)
  x.fillStyle = PAPER2
  x.strokeStyle = INK
  x.lineWidth = 4
  x.beginPath()
  x.arc(0, 0, 44, 0, Math.PI * 2)
  x.fill()
  x.stroke()
  x.fillStyle = INK
  x.font = '700 40px Amiri, serif'
  x.fillText('آ', 0, 15)
  x.restore()

  return blobOf(c)
}

/* ---------- 3. شهادة حضور آخر السنة ---------- */
export async function attCertBlob({ name = '', pct = 0, pres = 0, total = 0, label = '', dateText = '' } = {}) {
  await fonts()
  const W = 1080
  const H = 1528
  const c = canvasOf(W, H)
  const x = c.getContext('2d')
  x.fillStyle = PAPER
  x.fillRect(0, 0, W, H)
  x.fillStyle = 'rgba(27,26,19,0.05)'
  for (let yy = 5; yy < H; yy += 7) for (let xx = 5; xx < W; xx += 7) x.fillRect(xx, yy, 1.5, 1.5)
  x.strokeStyle = INK
  x.lineWidth = 8
  x.strokeRect(46, 46, W - 92, H - 92)
  x.lineWidth = 2
  x.strokeRect(64, 64, W - 128, H - 128)

  x.textAlign = 'center'
  x.fillStyle = MUTED
  x.font = '400 30px "IBM Plex Sans Arabic", sans-serif'
  x.fillText('أسرة آڤا مينا', W / 2, 190)

  x.fillStyle = INK
  x.font = '700 62px Amiri, serif'
  x.fillText('شهادة حضور', W / 2, 280)
  x.font = '400 30px "IBM Plex Sans Arabic", sans-serif'
  x.fillStyle = MUTED
  x.fillText(label || 'آخر السنة', W / 2, 330)

  x.fillStyle = INK
  x.font = '400 34px "IBM Plex Sans Arabic", sans-serif'
  x.fillText('تُمنح هذه الشهادة إلى', W / 2, 450)
  x.font = '700 58px Amiri, serif'
  x.fillText(name || 'اسم المخدوم', W / 2, 540)

  x.strokeStyle = INK
  x.lineWidth = 2
  x.beginPath()
  x.moveTo(W / 2 - 260, 572)
  x.lineTo(W / 2 + 260, 568)
  x.stroke()

  x.fillStyle = INK
  x.font = '400 32px "IBM Plex Sans Arabic", sans-serif'
  x.textAlign = 'right'
  rtl(x, 'تقديراً لمواظبته على حضور اجتماعات الأسرة، بنسبة حضور', W - 150, 656, W - 300, 46)
  x.textAlign = 'center'

  // ختم النسبة
  x.save()
  x.translate(W / 2, 880)
  x.rotate(-0.04)
  x.fillStyle = LIME
  x.beginPath()
  x.arc(0, 0, 150, 0, Math.PI * 2)
  x.fill()
  x.strokeStyle = INK
  x.lineWidth = 6
  x.stroke()
  x.fillStyle = INK
  x.font = '700 78px Amiri, serif'
  x.fillText(String(pct) + '%', 0, 18)
  x.font = '400 24px "IBM Plex Sans Arabic", sans-serif'
  x.fillText('نسبة الحضور', 0, 62)
  x.restore()

  x.fillStyle = MUTED
  x.font = '400 28px "IBM Plex Sans Arabic", sans-serif'
  x.fillText(`حضر ${pres} من ${total} اجتماع`, W / 2, 1090)

  x.fillStyle = INK
  x.font = '400 26px "IBM Plex Sans Arabic", sans-serif'
  x.fillText(dateText || cairoDay(), W / 2, H - 300)
  x.fillStyle = MUTED
  x.font = '400 22px "IBM Plex Sans Arabic", sans-serif'
  x.fillText('أمين الأسرة', W / 2, H - 250)
  // ختم الأسرة
  x.save()
  x.translate(W - 220, H - 280)
  x.rotate(-0.12)
  x.strokeStyle = RED
  x.lineWidth = 4
  x.beginPath()
  x.arc(0, 0, 74, 0, Math.PI * 2)
  x.stroke()
  x.fillStyle = RED
  x.font = '700 22px "IBM Plex Sans Arabic", sans-serif'
  x.textAlign = 'center'
  x.fillText('أسرة آڤا مينا', 0, -4)
  x.font = '400 17px "IBM Plex Sans Arabic", sans-serif'
  x.fillText('خدمة الخلوة', 0, 24)
  x.restore()

  return blobOf(c)
}
