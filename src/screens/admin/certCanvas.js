// رسم شهادة التقدير (A4 أفقي) كصورة JPEG علشان تتبعت للعضو جوه التطبيق
const AM = "'AvaAmiri', 'Amiri', serif"
const RK = "'AvaReem', 'Reem Kufi', 'Amiri', serif"
const PX = "'AvaPlex', 'IBM Plex Sans Arabic', sans-serif"

function loadImg(src) {
  return new Promise((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = src
  })
}

function wrap(c, text, maxW) {
  const words = String(text).split(/\s+/)
  const lines = []
  let cur = ''
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w
    if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w } else cur = t
  }
  if (cur) lines.push(cur)
  return lines
}

let fontsP = null
function loadFonts() {
  if (fontsP) return fontsP
  const b = import.meta.env.BASE_URL + 'fonts/'
  const defs = [
    ['AvaAmiri', 'Amiri-Regular.ttf', '400'],
    ['AvaAmiri', 'Amiri-Bold.ttf', '700'],
    ['AvaReem', 'ReemKufi.ttf', '400 700'],
    ['AvaPlex', 'IBMPlexSansArabic-Medium.ttf', '400 700'],
  ]
  fontsP = Promise.all(defs.map(async ([fam, file, w]) => {
    try {
      const f = new FontFace(fam, `url(${b}${file})`, { weight: w })
      await f.load()
      document.fonts.add(f)
    } catch { /* نكمل بالخط الاحتياطي */ }
  }))
  return fontsP
}

export async function certBlob({ name, comp, ach, dateText, photo, intro }) {
  await loadFonts()
  const K = 2, W = 1123, H = 794
  const cv = document.createElement('canvas')
  cv.width = W * K
  cv.height = H * K
  const c = cv.getContext('2d')
  c.scale(K, K)
  c.direction = 'rtl'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const cx = W / 2
  const GOLD = '#d4af5a'
  const gold = (x0, x1) => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#b98d33'); g.addColorStop(0.5, '#f4dc92'); g.addColorStop(1, '#b98d33'); return g }
  // الخلفية: كحلي غامق مع إضاءة ناعمة
  const bg = c.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#0b1630'); bg.addColorStop(0.5, '#15264b'); bg.addColorStop(1, '#0b1630')
  c.fillStyle = bg
  c.fillRect(0, 0, W, H)
  const glow = c.createRadialGradient(cx, 330, 40, cx, 330, 620)
  glow.addColorStop(0, 'rgba(120,150,230,.22)'); glow.addColorStop(1, 'rgba(120,150,230,0)')
  c.fillStyle = glow
  c.fillRect(0, 0, W, H)
  // إطار دهبي مزدوج
  c.strokeStyle = GOLD
  c.lineWidth = 3
  c.strokeRect(22.5, 22.5, W - 45, H - 45)
  c.lineWidth = 1
  c.strokeRect(34.5, 34.5, W - 69, H - 69)
  // زخارف الأركان
  const corner = (x, y, sx, sy) => {
    c.save(); c.translate(x, y); c.scale(sx, sy)
    c.strokeStyle = GOLD; c.fillStyle = GOLD; c.lineWidth = 2
    c.beginPath(); c.moveTo(0, 46); c.lineTo(0, 0); c.lineTo(46, 0); c.stroke()
    c.beginPath(); c.arc(0, 0, 22, 0, Math.PI / 2); c.stroke()
    c.beginPath(); c.arc(0, 0, 12, 0, Math.PI / 2); c.stroke()
    c.beginPath(); c.moveTo(34, 0); c.lineTo(38, 4); c.lineTo(34, 8); c.lineTo(30, 4); c.closePath(); c.fill()
    c.beginPath(); c.moveTo(4, 34); c.lineTo(8, 38); c.lineTo(4, 42); c.lineTo(0, 38); c.closePath(); c.fill()
    c.restore()
  }
  corner(34, 34, 1, 1); corner(W - 34, 34, -1, 1); corner(34, H - 34, 1, -1); corner(W - 34, H - 34, -1, -1)
  const diamond = (x, y, r) => { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.fill() }
  const divider = (y, half) => {
    c.fillStyle = GOLD; c.strokeStyle = GOLD; c.lineWidth = 1.2
    c.beginPath(); c.moveTo(cx - half, y); c.lineTo(cx - 18, y); c.moveTo(cx + 18, y); c.lineTo(cx + half, y); c.stroke()
    diamond(cx, y, 6); diamond(cx - 26, y, 2.5); diamond(cx + 26, y, 2.5)
  }
  // الشعار داخل دايرة
  const logo = await loadImg(import.meta.env.BASE_URL + 'img/ava-logo-cert.png')
  c.save()
  c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 14; c.shadowOffsetY = 3
  c.fillStyle = GOLD; c.beginPath(); c.arc(cx, 92, 53, 0, Math.PI * 2); c.fill()
  c.restore()
  c.fillStyle = '#fbf7ee'; c.beginPath(); c.arc(cx, 92, 49, 0, Math.PI * 2); c.fill()
  c.drawImage(logo, cx - 42, 50, 84, 84)
  // العنوان
  c.fillStyle = gold(cx - 200, cx + 200)
  c.font = `700 70px ${RK}`
  c.fillText('شهادة تقدير', cx, 196)
  divider(240, 170)
  c.fillStyle = '#c9d2ea'
  c.font = `400 22px ${AM}`
  c.fillText('تتشرف أسرة آڤا مينا بمنح هذه الشهادة إلى', cx, 276)
  // الاسم
  c.fillStyle = '#fbf7ee'
  c.font = `700 62px ${AM}`
  const nm = name || ''
  c.fillText(nm, cx, 338, 760)
  const nw = Math.min(760, Math.max(c.measureText(nm).width + 60, 360))
  c.fillStyle = gold(cx - nw / 2, cx + nw / 2)
  c.fillRect(cx - nw / 2, 376, nw, 2)
  c.fillStyle = GOLD
  diamond(cx - nw / 2 - 10, 377, 4); diamond(cx + nw / 2 + 10, 377, 4)
  // النص
  c.fillStyle = '#dfe5f5'
  c.font = `400 23px ${AM}`
  let y = 418
  wrap(c, intro || 'تقديرًا لمجهودك المتميز ومشاركتك المشرفة في مسابقة', 860).forEach((l) => { c.fillText(l, cx, y); y += 32 })
  c.fillStyle = gold(cx - 220, cx + 220)
  c.font = `700 36px ${RK}`
  c.fillText(comp || '', cx, 488, 620)
  c.fillStyle = '#dfe5f5'
  c.font = `400 22px ${AM}`
  c.fillText('وحصولك على', cx, 536)
  c.fillStyle = gold(cx - 220, cx + 220)
  c.font = `700 40px ${RK}`
  c.fillText(ach || '', cx, 584, 620)
  c.fillStyle = '#c9d2ea'
  c.font = `400 20px ${AM}`
  c.fillText('مع أطيب تمنياتنا بدوام النجاح والتفوق', cx, 636, 600)
  c.fillText('ومزيد من التقدم والإنجاز في كل خطواتك القادمة', cx, 666, 600)
  // توقيع راعي الأسرة
  const sx = 84 + 130
  c.fillStyle = gold(sx - 130, sx + 130)
  c.fillRect(sx - 130, 676, 260, 1.5)
  c.fillStyle = '#fbf7ee'
  c.font = `700 22px ${AM}`
  c.fillText('راعي الأسرة', sx, 700)
  c.font = `700 19px ${AM}`
  c.fillText('أبونا ديفيد وليم', sx, 724)
  c.fillStyle = '#aab6d4'
  c.font = `400 14px ${AM}`
  c.fillText('كاهن كنيسة مارمينا بالحواويش بالكوثر', sx, 744)
  c.fillStyle = '#aab6d4'
  c.font = `400 17px ${AM}`
  c.fillText(dateText || '', cx, 724)
  // إطار صورة العضو (مستطيل طولي أسفل اليمين)
  {
    const fw = 204, fh = 234, fx = 950 - fw / 2, fy = 498
    const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() }
    c.save()
    c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 16; c.shadowOffsetY = 5
    c.fillStyle = gold(fx - 9, fx + fw + 9)
    rr(fx - 9, fy - 9, fw + 18, fh + 18, 10); c.fill()
    c.restore()
    c.fillStyle = '#0b1630'
    rr(fx - 4, fy - 4, fw + 8, fh + 8, 7); c.fill()
    c.save()
    rr(fx, fy, fw, fh, 4); c.clip()
    c.fillStyle = '#26396a'
    c.fillRect(fx, fy, fw, fh)
    if (photo) {
      const s2 = Math.max(fw / photo.width, fh / photo.height)
      const w2 = photo.width * s2, h2 = photo.height * s2
      c.drawImage(photo, fx + fw / 2 - w2 / 2, fy + fh / 2 - h2 / 2 + (h2 > fh ? (h2 - fh) * 0.1 : 0), w2, h2)
    } else {
      c.fillStyle = gold(fx, fx + fw)
      c.font = `700 84px ${RK}`
      c.fillText((name || ' ').trim().charAt(0), fx + fw / 2, fy + fh / 2 + 4)
    }
    c.restore()
    c.strokeStyle = GOLD
    c.lineWidth = 1
    rr(fx - 14, fy - 14, fw + 28, fh + 28, 12); c.stroke()
    c.fillStyle = GOLD
    ;[[fx - 14, fy - 14], [fx + fw + 14, fy - 14], [fx - 14, fy + fh + 14], [fx + fw + 14, fy + fh + 14]].forEach(([x, yy]) => diamond(x, yy, 4))
  }
  return await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('تعذر رسم الشهادة'))), 'image/jpeg', 0.93))
}
