// صورة مشاركة الآية: نفس تصميم النسخة القديمة (كانفس 1080×1350 بخلفية وإطار دهبي).
function wrap(ctx, text, maxW) {
  const words = text.split(/\s+/)
  const lines = []
  let cur = ''
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur)
      cur = w
    } else cur = test
  }
  if (cur) lines.push(cur)
  return lines
}
function rr(x, X, Y, W, H, R) {
  x.beginPath()
  x.moveTo(X + R, Y)
  x.arcTo(X + W, Y, X + W, Y + H, R)
  x.arcTo(X + W, Y + H, X, Y + H, R)
  x.arcTo(X, Y + H, X, Y, R)
  x.arcTo(X, Y, X + W, Y, R)
  x.closePath()
}
function cross(x, cx, cy, s) {
  const t = s / 6
  x.beginPath()
  x.moveTo(cx - t / 2, cy - s / 2)
  x.lineTo(cx + t / 2, cy - s / 2)
  x.lineTo(cx + t / 2, cy - t / 2)
  x.lineTo(cx + s / 2, cy - t / 2)
  x.lineTo(cx + s / 2, cy + t / 2)
  x.lineTo(cx + t / 2, cy + t / 2)
  x.lineTo(cx + t / 2, cy + s / 2)
  x.lineTo(cx - t / 2, cy + s / 2)
  x.lineTo(cx - t / 2, cy + t / 2)
  x.lineTo(cx - s / 2, cy + t / 2)
  x.lineTo(cx - s / 2, cy - t / 2)
  x.lineTo(cx - t / 2, cy - t / 2)
  x.closePath()
  x.fill()
}
function loadImg(src) {
  return new Promise((res) => {
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.onload = () => res(im)
    im.onerror = () => res(null)
    im.src = src
  })
}
async function paintCard(x, text, ref, logo, bgImg) {
  const W = 1080
  const H = 1350
  // الخلفية: صورة القديس مينا كاملة من غير تعتيم
  if (bgImg) {
    x.drawImage(bgImg, 0, 0, W, H)
  } else {
    const g = x.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, '#0e1120')
    g.addColorStop(1, '#1a1f33')
    x.fillStyle = g
    x.fillRect(0, 0, W, H)
  }
  // صلبان خفيفة حوالين التصميم
  x.fillStyle = 'rgba(200,169,106,0.10)'
  for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) cross(x, 90 + i * 180, 84 + j * 180, 24)
  // إطار دهبي مزدوج
  x.strokeStyle = 'rgba(200,169,106,0.95)'
  x.lineWidth = 3
  rr(x, 30, 30, W - 60, H - 60, 28)
  x.stroke()
  x.strokeStyle = 'rgba(200,169,106,0.45)'
  x.lineWidth = 1.5
  rr(x, 52, 52, W - 104, H - 104, 22)
  x.stroke()
  // اللوجو: دايرة في الركن الشمال فوق بحلقة دهبية
  if (logo) {
    const cx = 158
    const cy = 178
    const r = 80
    x.save()
    x.beginPath()
    x.arc(cx, cy, r, 0, Math.PI * 2)
    x.clip()
    x.drawImage(logo, cx - r, cy - r, r * 2, r * 2)
    x.restore()
    x.strokeStyle = '#c8a96a'
    x.lineWidth = 5
    x.beginPath()
    x.arc(cx, cy, r, 0, Math.PI * 2)
    x.stroke()
    x.strokeStyle = 'rgba(200,169,106,0.5)'
    x.lineWidth = 1.5
    x.beginPath()
    x.arc(cx, cy, r + 8, 0, Math.PI * 2)
    x.stroke()
  }
  // كارت الآية: مستطيل غامق شفاف في النص
  const cardX = 90
  const cardW = W - 180
  const cardTop = Math.round(H * 0.32)
  const cardBot = Math.round(H * 0.72)
  x.fillStyle = 'rgba(13,18,38,0.88)'
  rr(x, cardX, cardTop, cardW, cardBot - cardTop, 26)
  x.fill()
  x.strokeStyle = 'rgba(200,169,106,0.35)'
  x.lineWidth = 1.5
  rr(x, cardX, cardTop, cardW, cardBot - cardTop, 26)
  x.stroke()
  x.textAlign = 'center'
  // العنوان
  let y = cardTop + 64
  x.fillStyle = '#c8a96a'
  x.font = '700 46px Amiri, serif'
  x.fillText('آية اليوم', W / 2, y)
  // خط تحت العنوان وصليب صغير في نصه
  y += 34
  x.fillRect(W / 2 - 195, y - 1, 160, 2)
  x.fillRect(W / 2 + 35, y - 1, 160, 2)
  x.font = '700 30px Amiri, serif'
  x.fillText('†', W / 2, y + 8)
  // الآية والمرجع بلوك واحد بيتوسّط رأسياً جوه الكارت
  x.fillStyle = '#f5f3ee'
  x.font = '700 60px Amiri, serif'
  const lines = wrap(x, text, cardW - 110)
  const lh = 96
  const blockH = lines.length * lh + 96 // الآية + فراغ + سطر المرجع
  let ty = y + 46 + Math.max(0, (cardBot - (y + 46) - blockH) / 2) + lh * 0.78
  const refY = ty + lines.length * lh + 20
  for (const ln of lines) {
    x.fillText(ln, W / 2, ty)
    ty += lh
  }
  // المرجع دهبي تحت الآية على طول
  x.fillStyle = '#c8a96a'
  x.font = '700 44px Amiri, serif'
  x.fillText(ref, W / 2, refY)
  // صليب صغير تحت الكارت
  x.font = '700 42px Amiri, serif'
  x.fillText('†', W / 2, cardBot + 78)
  // الفوتر: الاسم إنجليزي أبيض وتحته عربي دهبي
  x.fillStyle = '#f5f3ee'
  x.font = '600 62px "Cormorant Garamond", serif'
  x.direction = 'ltr'
  x.fillText('Ava Mina Family', W / 2, H - 168)
  x.font = '700 40px Amiri, serif'
  x.fillStyle = '#c8a96a'
  x.direction = 'rtl'
  x.fillText('أسرة آڤا مينا • سوهاج', W / 2, H - 106)
}
// بيرجع Blob للصورة، أو null لو فشل التوليد.
export async function makeVersePoster(text, ref) {
  try {
    await document.fonts.load('700 56px Amiri')
    await document.fonts.load('700 44px Amiri')
    await document.fonts.load('700 52px "Cormorant Garamond"')
    await document.fonts.load('500 34px "IBM Plex Sans Arabic"')
  } catch {
    /* الخطوط هتكمل بالبدائل */
  }
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1350
  const x = c.getContext('2d')
  const logo = await loadImg('/logo.webp')
  const bg = await loadImg('/img/mina-bg.jpg')
  const make = (withImgs) =>
    new Promise(async (res) => {
      await paintCard(x, text, ref, withImgs ? logo : null, withImgs ? bg : null)
      c.toBlob(res, 'image/jpeg', 0.92)
    })
  try {
    return await make(true)
  } catch {
    return await make(false)
  }
}
