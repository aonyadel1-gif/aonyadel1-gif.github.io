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
  return y ? y.toLocaleString('ar-EG') : '—'
}
export const cardStatus = (m) => ((m && m.status) === 'accepted' ? 'عضو نشط' : 'بانتظار الاعتماد')

const asImg = async (v) => {
  if (!v) return null
  if (typeof v === 'object' && v.width) return v
  try { return await loadImg(v) } catch { return null }
}

export async function memberCardBlob({ name = '', photo = null, qr = '', logo = null, number = '', joined = '', status = 'عضو نشط' } = {}) {
  await fonts()
  const W = 1080
  const H = 680
  const SPINE = 92
  const RIGHT = W - SPINE - 52   // 936
  const LEFT = 52
  const c = canvasOf(W, H)
  const x = c.getContext('2d')

  // ورق
  x.fillStyle = '#fbf7ea'
  x.fillRect(0, 0, W, H)

  // شريط بني على الحرف + نص رأسي
  x.fillStyle = CARD_BROWN
  x.fillRect(W - SPINE, 0, SPINE, H)
  x.save()
  x.translate(W - SPINE / 2, H / 2)
  x.rotate(Math.PI / 2)
  x.globalAlpha = 0.85
  x.fillStyle = CARD_CREAM
  x.font = '500 18px ' + MONO
  x.textAlign = 'center'
  x.fillText('AVA MINA FAMILY · ' + CARD_YEAR, 0, 6)
  x.globalAlpha = 1
  x.restore()

  // سطر فوق: الشعار + الاسم الإنجليزي (يمين) · MEMBER CARD (شمال) + خط أسود تقيل
  const lg = roundLogo(await asImg(logo), 38)
  if (lg) x.drawImage(lg, RIGHT - 38, 12, 38, 38)
  x.fillStyle = CARD_INK
  x.font = '800 28px ' + GEO
  x.textAlign = 'right'
  x.fillText('Ava Mina Family', lg ? RIGHT - 50 : RIGHT, 42)
  x.fillStyle = CARD_MUTED
  x.font = '600 18px ' + MONO
  x.textAlign = 'left'
  x.fillText('MEMBER CARD · ' + CARD_YEAR.toLocaleString('ar-EG'), LEFT, 42)
  x.fillStyle = CARD_INK
  x.fillRect(LEFT, 56, RIGHT - LEFT, 8)

  // الاسم على سطر واحد: الأول بالحبر والتاني بأحمر الشعار، وبيتصغّر لوحده لو الاسم طويل
  const parts = String(name || 'اسم المخدوم').trim().split(/\s+/).filter(Boolean)
  const first = parts.shift() || 'اسم المخدوم'
  const rest = parts.join(' ')
  const NAME_MAX = RIGHT - 60 - 470
  let size = 78
  const setFont = () => { x.font = `700 ${size}px Amiri, serif` }
  setFont()
  while (size > 40 && (x.measureText(first + ' ' + rest).width > NAME_MAX)) {
    size -= 4
    setFont()
  }
  const spaceW = x.measureText(' ').width
  const firstW = x.measureText(first).width
  const baseY = 214
  x.textAlign = 'right'
  x.fillStyle = CARD_INK
  x.fillText(first, RIGHT, baseY)
  if (rest) {
    x.fillStyle = CARD_RED
    x.fillText(rest, RIGHT - firstW - spaceW, baseY)
  }

  // الجدول: الانضمام + الحالة
  const rowY = 352
  const lx = RIGHT - 240
  x.font = '600 20px ' + BODYF
  x.fillStyle = CARD_MUTED
  x.textAlign = 'right'
  x.fillText('الانضمام', RIGHT, rowY)
  x.fillText('الحالة', RIGHT, rowY + 76)
  x.font = '700 24px ' + BODYF
  x.fillStyle = CARD_INK
  x.textAlign = 'left'
  x.fillText(joined || '—', lx, rowY)
  const st = String(status || '')
  x.fillText(st, lx + 26, rowY + 76)
  x.fillStyle = CARD_RED
  x.beginPath()
  x.arc(lx + 12, rowY + 68, 7, 0, Math.PI * 2)
  x.fill()
  x.strokeStyle = 'rgba(27,26,19,0.22)'
  x.lineWidth = 2
  x.beginPath()
  x.moveTo(lx, rowY + 24)
  x.lineTo(RIGHT, rowY + 24)
  x.stroke()

  // الصورة (أو المونوجرام)
  const im = await asImg(photo)
  cardPhoto(x, 48, 84, 324, 360, im)

  // الـQR كتذكرة ورق: ورق كريمي، إطار مرسوم بإيد، لزق فوق، وركن أحمر — واللينك مش مكتوب
  const q = await asImg(qr)
  x.save()
  x.translate(152, 562)
  x.rotate(-3.2 * Math.PI / 180)
  x.fillStyle = QR_LIGHT
  x.fillRect(-96, -96, 192, 192)
  x.strokeStyle = CARD_BROWN
  x.lineWidth = 5
  x.beginPath()
  x.moveTo(-93, -90)
  x.lineTo(96, -96)
  x.lineTo(92, 93)
  x.lineTo(-96, 90)
  x.closePath()
  x.stroke()
  x.strokeStyle = 'rgba(42,33,24,0.32)'
  x.lineWidth = 2
  x.beginPath()
  x.moveTo(-87, -84)
  x.lineTo(89, -89)
  x.lineTo(86, 87)
  x.lineTo(-89, 83)
  x.closePath()
  x.stroke()
  if (q) x.drawImage(q, -78, -78, 156, 156)
  x.fillStyle = QR_LIGHT
  x.beginPath()
  x.arc(0, 0, 25, 0, Math.PI * 2)
  x.fill()
  const ql = roundLogo(await asImg(logo), 38)
  if (ql) x.drawImage(ql, -19, -19, 38, 38)
  x.restore()
  // لزق فوق الكود + ركن أحمر
  tape(x, 150, 470, 74, 22, -0.14)
  x.fillStyle = CARD_RED
  x.fillRect(250, 460, 30, 6)
  x.fillRect(274, 460, 6, 30)

  // تحت التذكرة: «امسح الكود» + الإصدار
  x.textAlign = 'left'
  x.font = '600 20px ' + BODYF
  x.fillStyle = CARD_INK
  x.fillText('امسح الكود', 262, 596)
  x.font = '500 17px ' + MONO
  x.fillStyle = CARD_MUTED
  x.fillText('إصدار ' + CARD_YEAR.toLocaleString('ar-EG'), 262, 628)

  // رقم العضوية بأرقام كبيرة في الركن
  x.textAlign = 'right'
  x.font = '600 18px ' + BODYF
  x.fillStyle = CARD_MUTED
  x.fillText('رقم العضوية', RIGHT, 600)
  x.font = '700 42px ' + MONO
  x.fillStyle = CARD_INK
  x.fillText(number || '—', RIGHT, 650)

  return blobOf(c)
}

// ظهر الكارت: واحد لكل الأعضاء — بني غامق، الاسم العربي، الـQR، وختم «أسرة آڤا مينا · سوهاج».
export async function memberCardBackBlob({ qr = '', logo = null } = {}) {
  await fonts()
  const W = 1080
  const H = 680
  const c = canvasOf(W, H)
  const x = c.getContext('2d')

  x.fillStyle = CARD_BROWN
  x.fillRect(0, 0, W, H)

  // مونوجرام مائي في الركن
  x.save()
  x.globalAlpha = 0.07
  x.fillStyle = CARD_CREAM
  x.font = '700 380px Amiri, serif'
  x.textAlign = 'left'
  x.fillText('آ', -28, H + 60)
  x.restore()

  // الاسم بالعربي + النوع
  x.textAlign = 'right'
  x.fillStyle = CARD_CREAM
  x.font = '700 80px Amiri, serif'
  x.fillText('أسرة آڤا مينا', 1020, 96)
  x.fillStyle = '#cbbfa4'
  x.font = '400 18px ' + MONO
  x.fillText('كارت العضوية · ' + CARD_YEAR.toLocaleString('ar-EG'), 1020, 148)

  // خط أحمر
  x.fillStyle = CARD_RED
  x.fillRect(60, 200, W - 120, 8)

  // الـQR كتذكرة ورق (نفس لغة الأمامي) — اللينك مش مكتوب، الكود هو الطريق الوحيد
  const q = await asImg(qr)
  x.save()
  x.translate(212, 386)
  x.rotate(2.8 * Math.PI / 180)
  x.fillStyle = QR_LIGHT
  x.fillRect(-130, -130, 260, 260)
  x.strokeStyle = CARD_CREAM
  x.lineWidth = 5
  x.beginPath()
  x.moveTo(-127, -124)
  x.lineTo(130, -130)
  x.lineTo(126, 127)
  x.lineTo(-130, 123)
  x.closePath()
  x.stroke()
  if (q) x.drawImage(q, -108, -108, 216, 216)
  x.fillStyle = QR_LIGHT
  x.beginPath()
  x.arc(0, 0, 33, 0, Math.PI * 2)
  x.fill()
  const ql = roundLogo(await asImg(logo), 50)
  if (ql) x.drawImage(ql, -25, -25, 50, 50)
  x.restore()
  // لزق + ركن أحمر
  tape(x, 212, 250, 78, 24, 0.12)
  x.fillStyle = CARD_RED
  x.fillRect(56, 242, 30, 6)
  x.fillRect(56, 242, 6, 30)

  // سطرين جنب الكود
  x.textAlign = 'right'
  x.fillStyle = '#cbbfa4'
  x.font = '600 22px ' + BODYF
  x.fillText('امسح الكود وانت داخل', 630, 452)
  x.fillText('على كل روابط الأسرة', 630, 486)

  // الختم
  x.save()
  x.translate(936, 430)
  x.rotate(-9 * Math.PI / 180)
  x.strokeStyle = CARD_RED
  x.lineWidth = 4
  x.beginPath()
  x.arc(0, 0, 84, 0, Math.PI * 2)
  x.stroke()
  x.fillStyle = '#f0b6a4'
  x.font = '400 17px ' + BODYF
  x.textAlign = 'center'
  x.fillText('أسرة آڤا مينا', 0, -6)
  x.fillText('· سوهاج ·', 0, 26)
  x.restore()

  // سطر الإصدار + الكارت شخصي
  x.textAlign = 'left'
  x.fillStyle = '#a89b80'
  x.font = '400 17px ' + MONO
  x.fillText('إصدار ' + CARD_YEAR.toLocaleString('ar-EG'), 60, H - 46)
  x.textAlign = 'right'
  x.font = '400 17px ' + BODYF
  x.fillText('الكارت شخصي — لو لقيته سلّمه لأمين الأسرة', 1020, H - 46)

  // الشعار
  const lg = roundLogo(await asImg(logo), 84)
  if (lg) x.drawImage(lg, 60, H - 148, 84, 84)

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
