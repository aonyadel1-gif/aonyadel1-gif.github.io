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
export async function memberCardBlob({ name = '', sub = '', photo = null, qr = '', family = 'أسرة آڤا مينا', badge = '', streak = 0 } = {}) {
  await fonts()
  const W = 1080
  const H = 680
  const c = canvasOf(W, H)
  const x = c.getContext('2d')
  paper(x, W, H)
  tape(x, 150, 26, 220, 52, -0.06)
  tape(x, W - 170, H - 30, 200, 48, 0.05)

  // هيدر
  x.fillStyle = INK
  x.font = '700 40px Amiri, serif'
  x.textAlign = 'right'
  x.fillText(family, W - 56, 96)
  x.font = '400 26px "IBM Plex Sans Arabic", sans-serif'
  x.fillStyle = MUTED
  x.fillText('كارت العضوية', W - 56, 132)

  // ستيكر ليموني
  x.save()
  x.translate(96, 108)
  x.rotate(-0.08)
  x.fillStyle = LIME
  x.fillRect(-52, -30, 104, 60)
  x.strokeStyle = INK
  x.lineWidth = 4
  x.strokeRect(-52, -30, 104, 60)
  x.fillStyle = INK
  x.font = '700 26px "IBM Plex Sans Arabic", sans-serif'
  x.textAlign = 'center'
  x.fillText('عضو', 0, 9)
  x.restore()

  // الصورة
  const px = 96
  const py = 190
  const ps = 300
  x.save()
  x.translate(px + ps / 2, py + ps / 2)
  x.rotate(0.02)
  x.fillStyle = PAPER2
  x.fillRect(-ps / 2 - 10, -ps / 2 - 10, ps + 20, ps + 20)
  x.strokeStyle = INK
  x.lineWidth = 5
  x.strokeRect(-ps / 2 - 10, -ps / 2 - 10, ps + 20, ps + 20)
  x.restore()
  if (photo) {
    try {
      const im = await loadImg(photo)
      x.save()
      x.beginPath()
      x.rect(px, py, ps, ps)
      x.clip()
      const s = Math.max(ps / im.width, ps / im.height)
      x.drawImage(im, px + (ps - im.width * s) / 2, py + (ps - im.height * s) / 2, im.width * s, im.height * s)
      x.restore()
    } catch {
      /* بدون صورة */
    }
  } else {
    x.fillStyle = '#e2d9c2'
    x.fillRect(px, py, ps, ps)
    x.fillStyle = MUTED
    x.font = '400 90px Amiri, serif'
    x.textAlign = 'center'
    x.fillText('آ', px + ps / 2, py + ps / 2 + 30)
  }

  // الاسم والتفاصيل
  x.textAlign = 'right'
  x.fillStyle = INK
  x.font = '700 54px Amiri, serif'
  const afterName = rtl(x, name || 'اسم المخدوم', W - 96, py + 60, W - 96 - (px + ps + 60), 62)
  x.font = '400 28px "IBM Plex Sans Arabic", sans-serif'
  x.fillStyle = MUTED
  if (sub) rtl(x, sub, W - 96, afterName + 14, W - 96 - (px + ps + 60), 38)

  // ستيكر «حضور كامل» — بيتحط تحت التفاصيل على الشمال
  if (badge) {
    x.save()
    x.translate(px + 8, py + ps + 62)
    x.rotate(-0.06)
    x.fillStyle = LIME
    x.fillRect(0, -26, 250, 52)
    x.strokeStyle = INK
    x.lineWidth = 4
    x.strokeRect(0, -26, 250, 52)
    x.fillStyle = INK
    x.font = '700 26px "IBM Plex Sans Arabic", sans-serif'
    x.textAlign = 'center'
    x.fillText(badge, 125, 10)
    x.restore()
  }

  // ستيكر السلسلة: كام مرة ورا بعض حضر
  if (Number(streak) >= 2) {
    x.save()
    x.translate(px + 272, py + ps + 62)
    x.rotate(0.05)
    x.fillStyle = '#f3ded8'
    x.fillRect(0, -26, 250, 52)
    x.strokeStyle = INK
    x.lineWidth = 4
    x.strokeRect(0, -26, 250, 52)
    x.fillStyle = INK
    x.font = '700 26px "IBM Plex Sans Arabic", sans-serif'
    x.textAlign = 'center'
    x.fillText(`🔥 ${streak} مرات ورا بعض`, 125, 10)
    x.restore()
  }

  // خط تحت الاسم (فوق الـQR بحيث ميتقاطعش معاه)
  x.strokeStyle = INK
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(px + ps + 34, H - 336)
  x.lineTo(W - 90, H - 342)
  x.stroke()

  // الـQR
  if (qr) {
    try {
      const q = await loadImg(qr)
      x.fillStyle = '#fff'
      x.fillRect(W - 300, H - 300, 190, 190)
      x.strokeStyle = INK
      x.lineWidth = 4
      x.strokeRect(W - 300, H - 300, 190, 190)
      x.drawImage(q, W - 290, H - 290, 170, 170)
    } catch {
      /* بدون QR */
    }
  }
  x.fillStyle = MUTED
  x.font = '400 22px "IBM Plex Sans Arabic", sans-serif'
  x.textAlign = 'right'
  rtl(x, 'الكارت شخصي — امسح الكود عشان تتأكد من العضوية', W - 96, H - 60, W - 430, 30)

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
