// أدوات رسم بسيطة لصور الكولاج (ورق كريمي، برواز حبر، شريط لاصق، أختام).
// كله Canvas عادي — مفيش أي مكتبة بفلوس.
export const CW = 1080
export const INK = '#1b1a13'
export const PAPER = '#fbf7ea'
export const PAPER2 = '#efe8d6'
export const LIME = '#c9f24d'
export const RED = '#9a3b2c'
export const GOLD = '#7d5b22'

export function rr(x, X, Y, w, h, R) {
  x.beginPath()
  x.moveTo(X + R, Y)
  x.arcTo(X + w, Y, X + w, Y + h, R)
  x.arcTo(X + w, Y + h, X, Y + h, R)
  x.arcTo(X, Y + h, X, Y, R)
  x.arcTo(X, Y, X + w, Y, R)
  x.closePath()
}

export function wrap(x, text, maxW) {
  const out = []
  for (const para of String(text || '').split('\n')) {
    let cur = ''
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const test = cur ? cur + ' ' + w : w
      if (x.measureText(test).width > maxW && cur) {
        out.push(cur)
        cur = w
      } else cur = test
    }
    out.push(cur)
  }
  return out
}

export async function loadFonts() {
  try {
    await Promise.all([
      document.fonts.load('700 60px Amiri'),
      document.fonts.load('400 40px Amiri'),
      document.fonts.load('600 36px "IBM Plex Sans Arabic"'),
    ])
  } catch {
    /* الخط البديل كفاية */
  }
}

// ورقة: خلفية ورق + خطوط خفيفة + بروازين
export function paperSheet(x, W, H) {
  x.fillStyle = PAPER
  x.fillRect(0, 0, W, H)
  x.strokeStyle = 'rgba(27,26,19,0.06)'
  x.lineWidth = 1
  for (let y = 64; y < H; y += 46) {
    x.beginPath()
    x.moveTo(0, y)
    x.lineTo(W, y)
    x.stroke()
  }
  x.strokeStyle = INK
  x.lineWidth = 5
  rr(x, 26, 26, W - 52, H - 52, 18)
  x.stroke()
  x.strokeStyle = 'rgba(27,26,19,0.32)'
  x.lineWidth = 1.6
  rr(x, 44, 44, W - 88, H - 88, 12)
  x.stroke()
}

export function tape(x, cx, cy, w = 230, rot = -2) {
  x.save()
  x.translate(cx, cy)
  x.rotate((rot * Math.PI) / 180)
  x.fillStyle = 'rgba(201,242,77,0.78)'
  x.fillRect(-w / 2, -17, w, 34)
  x.strokeStyle = 'rgba(27,26,19,0.2)'
  x.lineWidth = 1.5
  x.strokeRect(-w / 2, -17, w, 34)
  x.restore()
}

export function stamp(x, text, cx, cy, rot = -3, size = 26, fill = LIME) {
  x.save()
  x.translate(cx, cy)
  x.rotate((rot * Math.PI) / 180)
  x.font = `700 ${size}px Amiri, serif`
  const w = x.measureText(text).width + 40
  x.fillStyle = fill
  rr(x, -w / 2, -size, w, size * 1.95, 9)
  x.fill()
  x.strokeStyle = INK
  x.lineWidth = 2.5
  rr(x, -w / 2, -size, w, size * 1.95, 9)
  x.stroke()
  x.fillStyle = INK
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText(text, 0, 2)
  x.restore()
  x.textAlign = 'center'
  x.textBaseline = 'alphabetic'
}

export function bar(x, X, Y, w, pct, h = 24) {
  x.strokeStyle = INK
  x.lineWidth = 2.5
  rr(x, X, Y, w, h, 9)
  x.stroke()
  const p = Math.max(0, Math.min(100, Number(pct) || 0)) / 100
  const fw = Math.max(0, (w - 6) * p)
  if (fw > 2) {
    x.fillStyle = LIME
    rr(x, X + 3, Y + 3, fw, h - 6, 6)
    x.fill()
  }
}

export function squiggle(x, cx, y, w = 260) {
  x.strokeStyle = GOLD
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(cx - w / 2, y)
  x.bezierCurveTo(cx - w / 4, y - 8, cx - w / 6, y + 8, cx, y)
  x.bezierCurveTo(cx + w / 6, y - 8, cx + w / 4, y + 8, cx + w / 2, y)
  x.stroke()
}
