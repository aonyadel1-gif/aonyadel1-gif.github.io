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
// ---------------------------------------------------------------------------
// كارت العضوية — هوية نبيتي وذهبي على ورق كريمي
// ---------------------------------------------------------------------------
const WINE = '#6B1220'
const GOLD = '#c39a44'
const GOLD_LT = '#e2c489'
const CARD_BG = '#fbf5e7'
const CARD_BG2 = '#f3e6cd'

function cardBase(x, W, H) {
  const g = x.createLinearGradient(0, 0, W * 0.7, H)
  g.addColorStop(0, CARD_BG)
  g.addColorStop(1, CARD_BG2)
  x.fillStyle = g
  x.fillRect(0, 0, W, H)
}

// حروف متباعدة (بدون الاعتماد على letterSpacing)
function spacedText(x, text, cx, y, spacing) {
  const chars = [...text]
  const widths = chars.map((ch) => x.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1)
  let px = cx - total / 2
  const align = x.textAlign
  x.textAlign = 'left'
  chars.forEach((ch, i) => {
    x.fillText(ch, px, y)
    px += widths[i] + spacing
  })
  x.textAlign = align
}

// أيقونة صغيرة بخط رفيع
function cardIcon(x, kind, cx, cy, color) {
  x.save()
  x.strokeStyle = color
  x.lineWidth = 2.4
  x.lineJoin = 'round'
  x.lineCap = 'round'
  const s = 13
  if (kind === 'cal') {
    x.strokeRect(cx - s, cy - s + 3, s * 2, s * 2 - 3)
    x.beginPath()
    x.moveTo(cx - s, cy - s + 10)
    x.lineTo(cx + s, cy - s + 10)
    x.moveTo(cx - 5, cy - s - 1)
    x.lineTo(cx - 5, cy - s + 5)
    x.moveTo(cx + 5, cy - s - 1)
    x.lineTo(cx + 5, cy - s + 5)
    x.stroke()
  } else if (kind === 'pin') {
    x.beginPath()
    x.arc(cx, cy - 3, 8, Math.PI, 0)
    x.lineTo(cx, cy + 13)
    x.closePath()
    x.stroke()
    x.beginPath()
    x.arc(cx, cy - 3, 3, 0, Math.PI * 2)
    x.stroke()
  } else {
    x.beginPath()
    x.moveTo(cx, cy - 13)
    x.lineTo(cx + 11, cy - 7)
    x.lineTo(cx + 11, cy + 3)
    x.quadraticCurveTo(cx + 11, cy + 10, cx, cy + 14)
    x.quadraticCurveTo(cx - 11, cy + 10, cx - 11, cy + 3)
    x.lineTo(cx - 11, cy - 7)
    x.closePath()
    x.stroke()
    x.beginPath()
    x.moveTo(cx - 4, cy - 1)
    x.lineTo(cx - 1, cy + 3)
    x.lineTo(cx + 5, cy - 4)
    x.stroke()
  }
  x.restore()
}

// كنيسة بخط ذهبي — بسيطة زي المرجع
function cardChurch(x, cx, baseY, s, color, alpha, lineW) {
  x.save()
  x.globalAlpha = alpha
  x.strokeStyle = color
  x.lineWidth = lineW || Math.max(2, 3.2 * s)
  x.lineJoin = 'round'
  x.lineCap = 'round'
  // الصحن
  x.strokeRect(cx - 58 * s, baseY - 104 * s, 116 * s, 104 * s)
  // السقف
  x.beginPath()
  x.moveTo(cx - 68 * s, baseY - 104 * s)
  x.lineTo(cx, baseY - 158 * s)
  x.lineTo(cx + 68 * s, baseY - 104 * s)
  x.stroke()
  // البرج
  x.strokeRect(cx - 21 * s, baseY - 226 * s, 42 * s, 68 * s)
  x.beginPath()
  x.moveTo(cx - 29 * s, baseY - 226 * s)
  x.lineTo(cx, baseY - 272 * s)
  x.lineTo(cx + 29 * s, baseY - 226 * s)
  x.stroke()
  // الصليب
  x.beginPath()
  x.moveTo(cx, baseY - 272 * s)
  x.lineTo(cx, baseY - 312 * s)
  x.moveTo(cx - 13 * s, baseY - 298 * s)
  x.lineTo(cx + 13 * s, baseY - 298 * s)
  x.stroke()
  // الباب
  x.beginPath()
  x.arc(cx, baseY - 38 * s, 21 * s, Math.PI, 0)
  x.lineTo(cx + 21 * s, baseY)
  x.lineTo(cx - 21 * s, baseY)
  x.closePath()
  x.stroke()
  // الشبابيك
  for (const dx of [-36, 36]) {
    x.beginPath()
    x.arc(cx + dx * s, baseY - 72 * s, 8 * s, Math.PI, 0)
    x.lineTo(cx + dx * s + 8 * s, baseY - 56 * s)
    x.lineTo(cx + dx * s - 8 * s, baseY - 56 * s)
    x.closePath()
    x.stroke()
  }
  x.restore()
}

// وش الكارت: كريمي + شرايط نبيتي منحنية بخط ذهبي، اللوجو في الكورنر، الصورة بإطار ذهبي،
// الاسم والبيانات على اليمين، وراعي الأسرة تحت.
export async function memberCardBlob({ name = '', photo = null, logo = null, number = '', joined = '', status = 'عضو نشط', patron = CARD_PATRON } = {}) {
  await fonts()
  const W = 1080
  const H = 680
  const c = canvasOf(W, H)
  const x = c.getContext('2d')
  cardBase(x, W, H)

  // الشريط النبيتي العلوي الشمال
  x.fillStyle = WINE
  x.beginPath()
  x.moveTo(0, 0)
  x.lineTo(380, 0)
  x.bezierCurveTo(344, 88, 214, 132, 140, 196)
  x.bezierCurveTo(96, 230, 44, 252, 0, 262)
  x.closePath()
  x.fill()
  x.strokeStyle = GOLD
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(362, 0)
  x.bezierCurveTo(328, 80, 202, 124, 128, 188)
  x.bezierCurveTo(88, 222, 40, 244, 0, 254)
  x.stroke()

  // الشريط النبيتي السفلي
  x.fillStyle = WINE
  x.beginPath()
  x.moveTo(0, H)
  x.lineTo(0, H - 44)
  x.bezierCurveTo(190, H - 50, 430, H - 34, 670, H - 44)
  x.bezierCurveTo(830, H - 52, 970, H - 36, W, H - 44)
  x.lineTo(W, H)
  x.closePath()
  x.fill()
  x.strokeStyle = GOLD
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(0, H - 44)
  x.bezierCurveTo(190, H - 50, 430, H - 34, 670, H - 44)
  x.bezierCurveTo(830, H - 52, 970, H - 36, W, H - 44)
  x.stroke()

  // الكنيسة بالقلم الذهبي على اليمين
  cardChurch(x, 972, 622, 0.78, GOLD, 0.30, 3)

  // اللوجو: بادج لوحده في كورنر الكارت جوه الشريط، بعيد عن العنوان خالص
  const lg = roundLogo(await asImg(logo), 128)
  if (lg) {
    x.beginPath()
    x.arc(100, 96, 64, 0, Math.PI * 2)
    x.fillStyle = '#fdf8ec'
    x.fill()
    x.strokeStyle = GOLD
    x.lineWidth = 5
    x.stroke()
    x.drawImage(lg, 36, 32, 128, 128)
  }

  // عنوان الأسرة: بلوك مستقل في النص، بخطين ذهبيين على جنبه
  const TX = 560
  x.textAlign = 'center'
  x.fillStyle = WINE
  x.font = '800 60px ' + GEO
  x.fillText('أسرة آڤا مينا', TX, 116)
  x.fillStyle = GOLD
  x.font = '600 21px ' + GEO
  const enChars = [...'AVA MINA FAMILY']
  const enW = enChars.reduce((a, ch) => a + x.measureText(ch).width, 0) + 6 * (enChars.length - 1)
  spacedText(x, 'AVA MINA FAMILY', TX, 158, 6)
  x.strokeStyle = GOLD
  x.lineWidth = 2.6
  x.lineCap = 'round'
  for (const dir of [-1, 1]) {
    x.beginPath()
    x.moveTo(TX + dir * (enW / 2 + 30), 150)
    x.lineTo(TX + dir * (enW / 2 + 104), 150)
    x.stroke()
  }
  // شريط صغير
  x.fillStyle = WINE
  x.beginPath()
  const pillW = 306
  const pillH = 38
  if (x.roundRect) x.roundRect(TX - pillW / 2, 172, pillW, pillH, 19)
  else x.rect(TX - pillW / 2, 172, pillW, pillH)
  x.fill()
  x.fillStyle = '#f6e8cf'
  x.font = '700 19px ' + BODYF
  x.fillText('معاً .. نكمل الطريق', TX, 198)

  // الصورة بإطار ذهبي
  const PW = 292
  const PH = 306
  const PX = 60
  const PY = 248
  const im = await asImg(photo)
  x.save()
  x.shadowColor = 'rgba(77,13,24,0.22)'
  x.shadowBlur = 26
  x.shadowOffsetY = 10
  x.fillStyle = '#ffffff'
  x.fillRect(PX - 9, PY - 9, PW + 18, PH + 18)
  x.restore()
  x.save()
  x.beginPath()
  x.rect(PX, PY, PW, PH)
  x.clip()
  if (im) {
    const sc = Math.max(PW / im.width, PH / im.height)
    x.drawImage(im, PX + (PW - im.width * sc) / 2, PY + (PH - im.height * sc) / 2, im.width * sc, im.height * sc)
  } else {
    x.fillStyle = '#e9dfc6'
    x.fillRect(PX, PY, PW, PH)
    x.fillStyle = 'rgba(107,102,80,0.5)'
    x.font = '700 110px Amiri, serif'
    x.textAlign = 'center'
    x.fillText('آ', PX + PW / 2, PY + PH / 2 + 38)
  }
  x.restore()
  x.strokeStyle = GOLD
  x.lineWidth = 5
  x.strokeRect(PX - 9, PY - 9, PW + 18, PH + 18)

  // الاسم
  const parts = String(name || 'اسم المخدوم').trim().split(/\s+/).filter(Boolean)
  const first = parts.shift() || 'اسم المخدوم'
  const rest = parts.join(' ')
  const NAME_R = 902
  const NAME_MAX = NAME_R - 404
  let size = 78
  const setFont = () => { x.font = `800 ${size}px ${GEO}` }
  setFont()
  while (size > 42 && x.measureText(first + ' ' + rest).width > NAME_MAX) {
    size -= 2
    setFont()
  }
  const spaceW = x.measureText(' ').width
  const firstW = x.measureText(first).width
  const nameY = 306
  x.textAlign = 'right'
  x.fillStyle = CARD_INK
  x.fillText(first, NAME_R, nameY)
  if (rest) {
    x.fillStyle = WINE
    x.fillText(rest, NAME_R - firstW - spaceW, nameY)
  }

  // ٣ صفوف: الانضمام / الحالة / رقم العضوية
  const rows = [
    { icon: 'cal', label: 'الانضمام', value: joined || '—' },
    { icon: 'pin', label: 'الحالة', value: String(status || '') },
    { icon: 'sh', label: 'رقم العضوية', value: number || '—' },
  ]
  let ry = 372
  for (const r of rows) {
    x.textAlign = 'right'
    x.font = '600 23px ' + BODYF
    x.fillStyle = '#7d6250'
    x.fillText(r.label, NAME_R, ry)
    x.font = '700 28px ' + GEO
    x.fillStyle = CARD_INK
    x.fillText(r.value, NAME_R - 158, ry)
    cardIcon(x, r.icon, NAME_R - 366, ry - 8, GOLD)
    ry += 52
  }

  // راعي الأسرة: «راعي الأسرة» الأول وبعده اسم أبونا
  const pName = String(patron || CARD_PATRON)
  const pLabel = 'راعي الأسرة'
  x.textAlign = 'left'
  x.font = '800 30px ' + GEO
  x.fillStyle = WINE
  x.fillText(pName, PX, 600)
  const wn = x.measureText(pName).width
  x.font = '600 24px ' + BODYF
  x.fillStyle = '#8a6a55'
  x.fillText(pLabel, PX + wn + 14, 600)

  return blobOf(c)
}

function roundFill(x, px, py, w, h, r) {
  x.beginPath()
  if (x.roundRect) x.roundRect(px, py, w, h, r)
  else x.rect(px, py, w, h)
  x.fill()
}

// ظهر الكارت: هيدر نبيتي، الآية فوق الباركود، باركود كبير، بانل نبيتي على اليمين فيه اللوجو والكنيسة.
export async function memberCardBackBlob({ qr = '', logo = null } = {}) {
  await fonts()
  const W = 1080
  const H = 680
  const c = canvasOf(W, H)
  const x = c.getContext('2d')
  cardBase(x, W, H)

  // الهيدر النبيتي بحرف منحني
  x.fillStyle = WINE
  x.beginPath()
  x.moveTo(0, 0)
  x.lineTo(W, 0)
  x.lineTo(W, 82)
  x.bezierCurveTo(820, 96, 260, 96, 0, 82)
  x.closePath()
  x.fill()
  x.strokeStyle = GOLD
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(0, 82)
  x.bezierCurveTo(260, 96, 820, 96, W, 82)
  x.stroke()
  x.textAlign = 'center'
  x.fillStyle = '#f6e8cf'
  x.font = '800 32px ' + GEO
  x.fillText('كارِت العضوية', 423, 56)

  // البانل النبيتي على اليمين
  x.fillStyle = WINE
  x.beginPath()
  x.moveTo(846, 0)
  x.lineTo(W, 0)
  x.lineTo(W, H)
  x.lineTo(846, H)
  x.bezierCurveTo(806, 540, 806, 140, 846, 0)
  x.closePath()
  x.fill()
  x.strokeStyle = GOLD
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(846, 0)
  x.bezierCurveTo(806, 140, 806, 540, 846, H)
  x.stroke()

  // البانل: اللوجو مرفوع فوق، وتحته اسم الأسرة، وبعدهم الكنيسة
  const lg = roundLogo(await asImg(logo), 116)
  if (lg) {
    x.beginPath()
    x.arc(952, 156, 58, 0, Math.PI * 2)
    x.fillStyle = '#fdf8ec'
    x.fill()
    x.strokeStyle = GOLD
    x.lineWidth = 3
    x.stroke()
    x.drawImage(lg, 894, 98, 116, 116)
  }
  x.textAlign = 'center'
  x.fillStyle = '#f6e8cf'
  x.font = '800 26px ' + GEO
  x.fillText('أسرة آڤا مينا', 952, 244)
  x.fillStyle = GOLD_LT
  x.font = '600 13px ' + GEO
  spacedText(x, 'AVA MINA FAMILY', 952, 270, 3)
  cardChurch(x, 952, 592, 0.72, GOLD_LT, 0.92, 3)
  x.fillStyle = GOLD_LT
  x.font = '600 16px ' + BODYF
  x.fillText('إصدار ' + CARD_YEAR, 952, 648)

  // الآية والمرجع في سطر واحد: الآية على اليمين والمرجع جنبها على الشمال
  const CX = 440
  const verse = CARD_VERSE
  const ref = '(' + CARD_VERSE_REF + ')'
  const REF_SZ = 24
  const gap = 12
  x.textAlign = 'left'
  x.font = '600 ' + REF_SZ + 'px ' + BODYF
  const refW = x.measureText(ref).width
  let vSize = 40
  const setV = () => { x.font = `700 ${vSize}px Amiri, serif` }
  setV()
  while (vSize > 22 && x.measureText(verse).width > 776 - refW - gap) {
    vSize -= 1
    setV()
  }
  const vW = x.measureText(verse).width
  const startX = CX - (vW + gap + refW) / 2
  x.fillStyle = '#8a6a55'
  x.font = '600 ' + REF_SZ + 'px ' + BODYF
  x.fillText(ref, startX, 136)
  x.fillStyle = CARD_INK
  setV()
  x.fillText(verse, startX + refW + gap, 134)

  // الباركود: وحدات مدورة جوه لوحة بيضاء بإطار ذهبي
  const q = await asImg(qr)
  const FS = 368
  const FX = CX - FS / 2
  const FY = 196
  const PAD = 26
  const PR = 16
  x.save()
  x.shadowColor = 'rgba(77,13,24,0.16)'
  x.shadowBlur = 22
  x.shadowOffsetY = 8
  x.fillStyle = '#fffdf7'
  x.beginPath()
  if (x.roundRect) x.roundRect(FX - PAD, FY - PAD, FS + PAD * 2, FS + PAD * 2, PR)
  else x.rect(FX - PAD, FY - PAD, FS + PAD * 2, FS + PAD * 2)
  x.fill()
  x.restore()
  x.strokeStyle = GOLD
  x.lineWidth = 2.5
  x.beginPath()
  if (x.roundRect) x.roundRect(FX - PAD, FY - PAD, FS + PAD * 2, FS + PAD * 2, PR)
  else x.rect(FX - PAD, FY - PAD, FS + PAD * 2, FS + PAD * 2)
  x.stroke()

  // بنرسم وحدات الباركود من نفس رابط الأسرة اللي في الصورة (CARD_LINK) عشان تطلع مدورة ونضيفة
  let mtx = null
  try {
    const QRCode = (await import('qrcode')).default
    const m = QRCode.create(CARD_LINK, { errorCorrectionLevel: 'H' })
    if (m && m.modules && m.modules.size) mtx = { n: m.modules.size, bits: m.modules.data }
  } catch { mtx = null }

  if (mtx) {
    const n = mtx.n
    const at = (r, cc) => !!mtx.bits[r * n + cc]
    const mod = FS / n
    const finder = (r, cc) => (r < 7 && cc < 7) || (r < 7 && cc >= n - 7) || (r >= n - 7 && cc < 7)
    x.fillStyle = '#2a2118'
    for (let r = 0; r < n; r++) {
      for (let cc = 0; cc < n; cc++) {
        if (!at(r, cc) || finder(r, cc)) continue
        const s2 = mod * 0.92
        roundFill(x, FX + cc * mod + (mod - s2) / 2, FY + r * mod + (mod - s2) / 2, s2, s2, s2 * 0.28)
      }
    }
    // زوايا القراءة بزوايا مدورة خفيفة
    for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      const ox = FX + c0 * mod
      const oy = FY + r0 * mod
      x.strokeStyle = '#2a2118'
      x.lineWidth = mod
      x.beginPath()
      if (x.roundRect) x.roundRect(ox + mod / 2, oy + mod / 2, mod * 6, mod * 6, mod * 0.55)
      else x.rect(ox + mod / 2, oy + mod / 2, mod * 6, mod * 6)
      x.stroke()
      x.beginPath()
      if (x.roundRect) x.roundRect(ox + mod * 2, oy + mod * 2, mod * 3, mod * 3, mod * 0.33)
      else x.rect(ox + mod * 2, oy + mod * 2, mod * 3, mod * 3)
      x.fill()
    }
  } else if (q) {
    x.drawImage(q, FX, FY, FS, FS)
  }

  // زر «امسح الكود»
  const pw = 320
  const ph = 46
  const px = CX - pw / 2
  const py = FY + FS + PAD + 16
  x.fillStyle = WINE
  x.beginPath()
  if (x.roundRect) x.roundRect(px, py, pw, ph, 23)
  else x.rect(px, py, pw, ph)
  x.fill()
  x.textAlign = 'center'
  x.fillStyle = '#f6e8cf'
  x.font = '700 25px ' + BODYF
  x.fillText('امسح الكود', CX, py + 32)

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
