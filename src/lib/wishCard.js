// صورة تهاني عيد الميلاد: كارت بنفس ستايل الليل والذهب، فيه كل التهاني باسم اللي كتبها
const W = 1080
const GOLD = '#d4b06a'
function wrap(ctx, text, maxW) {
  const out = []
  for (const para of String(text).split('\n')) {
    let cur = ''
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const test = cur ? cur + ' ' + w : w
      if (ctx.measureText(test).width > maxW && cur) { out.push(cur); cur = w } else cur = test
    }
    out.push(cur)
  }
  return out
}
function rr(x, X, Y, w, h, R) {
  x.beginPath()
  x.moveTo(X + R, Y)
  x.arcTo(X + w, Y, X + w, Y + h, R)
  x.arcTo(X + w, Y + h, X, Y + h, R)
  x.arcTo(X, Y + h, X, Y, R)
  x.arcTo(X, Y, X + w, Y, R)
  x.closePath()
}
export async function makeWishCard(name, wishes) {
  try { await Promise.all([document.fonts.load('700 40px Amiri'), document.fonts.load('400 34px Amiri')]) } catch { /* خط بديل */ }
  const probe = document.createElement('canvas').getContext('2d')
  probe.font = '400 36px Amiri, serif'
  const bw = W - 200
  const items = wishes.map((w) => ({ who: w.author_first, lines: wrap(probe, w.body, bw - 80) }))
  const LH = 56
  const top = 330
  const heights = items.map((it) => 40 + 54 + it.lines.length * LH + 34)
  const H = Math.min(12000, top + heights.reduce((a, b) => a + b + 28, 0) + 190)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  x.direction = 'rtl'
  x.textAlign = 'center'
  const g = x.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, '#0e1120')
  g.addColorStop(1, '#1a1f33')
  x.fillStyle = g
  x.fillRect(0, 0, W, H)
  x.strokeStyle = 'rgba(212,176,106,0.95)'
  x.lineWidth = 3
  rr(x, 30, 30, W - 60, H - 60, 28)
  x.stroke()
  x.strokeStyle = 'rgba(212,176,106,0.45)'
  x.lineWidth = 1.5
  rr(x, 50, 50, W - 100, H - 100, 22)
  x.stroke()
  x.fillStyle = GOLD
  x.font = '700 120px Amiri, serif'
  x.fillText('🎂', W / 2, 190)
  x.font = '700 58px Amiri, serif'
  x.fillText('تهاني عيد ميلاد', W / 2, 262)
  x.fillStyle = '#f7f3ea'
  x.font = '700 50px Amiri, serif'
  x.fillText(name, W / 2, 322)
  let y = top + 40
  items.forEach((it, i) => {
    const h = heights[i]
    x.fillStyle = 'rgba(212,176,106,0.10)'
    rr(x, 100, y, bw, h, 26)
    x.fill()
    x.strokeStyle = 'rgba(212,176,106,0.5)'
    x.lineWidth = 1.5
    rr(x, 100, y, bw, h, 26)
    x.stroke()
    x.fillStyle = GOLD
    x.font = '700 38px Amiri, serif'
    x.textAlign = 'right'
    x.fillText(it.who, 100 + bw - 40, y + 62)
    x.fillStyle = '#f7f3ea'
    x.font = '400 36px Amiri, serif'
    let ty = y + 40 + 54 + 36
    for (const ln of it.lines) { x.fillText(ln, 100 + bw - 40, ty); ty += LH }
    x.textAlign = 'center'
    y += h + 28
  })
  x.fillStyle = GOLD
  x.direction = 'ltr'
  x.font = '600 34px "Cormorant Garamond", Amiri, serif'
  x.fillText('Ava Mina Family', W / 2, H - 80)
  return await new Promise((res) => c.toBlob(res, 'image/png'))
}
