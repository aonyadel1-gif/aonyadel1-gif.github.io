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
async function paintMina(x, text, ref, logo, bgImg) {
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

export const POSTER_STYLES = [
  ['night', 'ليل'],
  ['gold', 'ذهب'],
  ['dawn', 'فجر'],
  ['mina', 'مارمينا'],
]
const GOLD = '#d4b06a'
const W = 1080
const H = 1350

function glow(x, cx, cy, r, c0) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r)
  g.addColorStop(0, c0)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  x.fillStyle = g
  x.fillRect(0, 0, W, H)
}
function stars(x, seed, alpha) {
  let a = seed
  const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 70; i++) {
    const px = rnd() * W
    const py = rnd() * H * 0.9
    const r = 0.8 + rnd() * 1.8
    x.fillStyle = `rgba(255,236,190,${(0.15 + rnd() * alpha).toFixed(2)})`
    x.beginPath()
    x.arc(px, py, r, 0, Math.PI * 2)
    x.fill()
  }
}
function quoteMark(x, cx, y, size, color) {
  x.save()
  x.fillStyle = color
  x.font = `700 ${size}px Amiri, serif`
  x.textAlign = 'center'
  x.direction = 'ltr'
  x.fillText('\u201D', cx, y)
  x.restore()
}
function divider(x, cx, y, w, color) {
  x.save()
  x.strokeStyle = color
  x.lineWidth = 2
  x.beginPath()
  x.moveTo(cx - w, y)
  x.lineTo(cx - 26, y)
  x.moveTo(cx + 26, y)
  x.lineTo(cx + w, y)
  x.stroke()
  x.fillStyle = color
  cross(x, cx, y, 22)
  x.restore()
}
function corner(x, px, py, sx, sy, color) {
  x.save()
  x.translate(px, py)
  x.scale(sx, sy)
  x.strokeStyle = color
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(0, 90)
  x.lineTo(0, 22)
  x.arcTo(0, 0, 22, 0, 22)
  x.lineTo(90, 0)
  x.stroke()
  x.lineWidth = 1.5
  x.beginPath()
  x.moveTo(16, 70)
  x.lineTo(16, 34)
  x.arcTo(16, 16, 34, 16, 18)
  x.lineTo(70, 16)
  x.stroke()
  x.restore()
}

// بيحسب أكبر حجم خط يخلّي الآية كلها تدخل في الارتفاع المتاح (للآيات الطويلة)
function fit(x, text, maxW, maxH) {
  for (let fs = 76; fs >= 34; fs -= 2) {
    x.font = `700 ${fs}px Amiri, serif`
    const lh = Math.round(fs * 1.62)
    const lines = wrap(x, text, maxW)
    if (lines.length * lh <= maxH) return { fs, lh, lines }
  }
  x.font = '700 34px Amiri, serif'
  return { fs: 34, lh: 55, lines: wrap(x, text, maxW) }
}

function paintModern(x, text, ref, logo, st) {
  const P = {
    night: { a: '#0a1020', b: '#16234a', txt: '#f6f1e4', acc: GOLD, glow: 'rgba(212,176,106,0.20)', gy: 0.12 },
    gold: { a: '#08080a', b: '#18130a', txt: '#f1d9a0', acc: '#e0bd73', glow: 'rgba(224,189,115,0.16)', gy: 0.5 },
    dawn: { a: '#0d1730', b: '#2a2150', txt: '#f4ecdf', acc: '#e3c28a', glow: 'rgba(227,150,120,0.22)', gy: 1.0 },
  }[st]
  const g = x.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, P.a)
  g.addColorStop(1, P.b)
  x.fillStyle = g
  x.fillRect(0, 0, W, H)
  glow(x, W / 2, H * P.gy, 760, P.glow)
  if (st !== 'gold') stars(x, st === 'night' ? 7 : 11, st === 'night' ? 0.5 : 0.3)
  if (st === 'gold') {
    x.strokeStyle = P.acc
    x.lineWidth = 2
    rr(x, 44, 44, W - 88, H - 88, 6)
    x.stroke()
    corner(x, 70, 70, 1, 1, P.acc)
    corner(x, W - 70, 70, -1, 1, P.acc)
    corner(x, 70, H - 70, 1, -1, P.acc)
    corner(x, W - 70, H - 70, -1, -1, P.acc)
  } else {
    x.strokeStyle = 'rgba(212,176,106,0.28)'
    x.lineWidth = 1.5
    rr(x, 40, 40, W - 80, H - 80, 34)
    x.stroke()
  }
  if (st === 'dawn') {
    // أفق خفيف في الأسفل
    const hz = x.createLinearGradient(0, H * 0.78, 0, H)
    hz.addColorStop(0, 'rgba(0,0,0,0)')
    hz.addColorStop(1, 'rgba(227,150,120,0.16)')
    x.fillStyle = hz
    x.fillRect(0, H * 0.78, W, H * 0.22)
  }

  x.textAlign = 'center'
  x.direction = 'rtl'
  // رأس: عنوان صغير
  x.fillStyle = P.acc
  x.font = '700 40px Amiri, serif'
  x.fillText('آية اليوم', W / 2, 150)
  divider(x, W / 2, 186, 150, P.acc)
  quoteMark(x, W / 2, 318, 190, st === 'gold' ? 'rgba(224,189,115,0.35)' : 'rgba(212,176,106,0.30)')

  // الآية: بلوك متوسّط في المساحة بين 330 و1010، والخط بيصغر للطويل
  const top = 360
  const bottom = 1010
  const f = fit(x, text, W - 220, bottom - top - 20 - 90)
  const blockH = f.lines.length * f.lh + 90
  let y = top + Math.max(0, (bottom - top - blockH) / 2) + f.lh * 0.75
  x.font = `700 ${f.fs}px Amiri, serif`
  if (st === 'gold') {
    const tg = x.createLinearGradient(0, top, 0, bottom)
    tg.addColorStop(0, '#f8e3ab')
    tg.addColorStop(1, '#cfa75a')
    x.fillStyle = tg
  } else x.fillStyle = P.txt
  x.shadowColor = 'rgba(0,0,0,0.45)'
  x.shadowBlur = 14
  for (const ln of f.lines) {
    x.fillText(ln, W / 2, y)
    y += f.lh
  }
  x.shadowBlur = 0
  // المرجع في كبسولة
  const ry = y + 18
  x.font = '700 42px Amiri, serif'
  const rw = x.measureText(ref).width + 80
  x.fillStyle = 'rgba(212,176,106,0.14)'
  rr(x, W / 2 - rw / 2, ry - 46, rw, 70, 35)
  x.fill()
  x.strokeStyle = P.acc
  x.lineWidth = 1.5
  rr(x, W / 2 - rw / 2, ry - 46, rw, 70, 35)
  x.stroke()
  x.fillStyle = P.acc
  x.fillText(ref, W / 2, ry + 4)

  // الفوتر: اللوجو والاسم
  divider(x, W / 2, 1062, 220, 'rgba(212,176,106,0.5)')
  if (logo) {
    const cx = W / 2
    const cy = 1150
    const r = 52
    x.save()
    x.beginPath()
    x.arc(cx, cy, r, 0, Math.PI * 2)
    x.clip()
    x.drawImage(logo, cx - r, cy - r, r * 2, r * 2)
    x.restore()
    x.strokeStyle = P.acc
    x.lineWidth = 3
    x.beginPath()
    x.arc(cx, cy, r + 3, 0, Math.PI * 2)
    x.stroke()
  }
  x.fillStyle = P.txt
  x.direction = 'ltr'
  x.font = '600 44px "Cormorant Garamond", Amiri, serif'
  x.fillText('Ava Mina Family', W / 2, 1244)
  x.direction = 'rtl'
  x.fillStyle = P.acc
  x.font = '700 28px Amiri, serif'
  x.fillText('أسرة آڤا مينا • سوهاج', W / 2, 1286)
}

// بيرجع Blob للصورة، أو null لو فشل التوليد. style: night | gold | dawn | mina
export async function makeVersePoster(text, ref, style = 'night') {
  try {
    await document.fonts.load('700 56px Amiri')
    await document.fonts.load('700 44px Amiri')
    await document.fonts.load('600 52px "Cormorant Garamond"')
  } catch {
    /* الخطوط هتكمل بالبدائل */
  }
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  const logo = await loadImg('/logo.webp')
  const bg = style === 'mina' ? await loadImg('/img/mina-bg.jpg') : null
  const draw = (withImgs) => (style === 'mina' ? paintMina(x, text, ref, withImgs ? logo : null, withImgs ? bg : null) : paintModern(x, text, ref, withImgs ? logo : null, style))
  const blob = () => new Promise((res) => c.toBlob(res, 'image/jpeg', 0.93))
  try {
    await draw(true)
    return await blob()
  } catch {
    await draw(false)
    return await blob()
  }
}
