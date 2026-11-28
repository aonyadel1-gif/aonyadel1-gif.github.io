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
  if (bgImg) {
    x.drawImage(bgImg, 0, 0, W, H)
    x.fillStyle = 'rgba(14,17,32,0.55)'
    x.fillRect(0, 0, W, H)
  } else {
    const g = x.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, '#0e1120')
    g.addColorStop(1, '#1a1f33')
    x.fillStyle = g
    x.fillRect(0, 0, W, H)
  }
  x.fillStyle = 'rgba(200,169,106,0.08)'
  for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) cross(x, 90 + i * 180, 84 + j * 180, 26)
  x.strokeStyle = 'rgba(200,169,106,0.9)'
  x.lineWidth = 3
  rr(x, 28, 28, W - 56, H - 56, 26)
  x.stroke()
  x.strokeStyle = 'rgba(200,169,106,0.45)'
  x.lineWidth = 1.5
  rr(x, 44, 44, W - 88, H - 88, 20)
  x.stroke()
  // اللوجو صغير في الركن فوق، عشان وش الصورة يبقى واضح
  if (logo) {
    const ls = 96
    x.drawImage(logo, W - 70 - ls, 70, ls, ls)
  }
  let y = 250
  x.fillStyle = '#c8a96a'
  x.font = '700 44px Amiri, serif'
  x.textAlign = 'center'
  x.fillText('آية اليوم', W / 2, y)
  y += 32
  x.fillRect(W / 2 - 110, y, 220, 2)
  y += 70
  x.fillStyle = '#f5f3ee'
  x.font = '700 56px Amiri, serif'
  const lines = wrap(x, text, W - 220)
  const lh = 92
  let ty = y + (H - y - 160 - lines.length * lh) / 2
  for (const ln of lines) {
    x.fillText(ln, W / 2, ty)
    ty += lh
  }
  const fy = Math.min(ty + 30, H - 190)
  x.fillStyle = '#c8a96a'
  x.font = '700 52px "Cormorant Garamond", serif'
  x.direction = 'ltr'
  x.fillText('† ' + ref + ' †', W / 2, fy)
  x.font = '500 34px "IBM Plex Sans Arabic", sans-serif'
  x.fillStyle = 'rgba(245,243,238,0.6)'
  x.fillText('أسرة آڤا مينا • خدام مدارس الأحد', W / 2, H - 90)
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
