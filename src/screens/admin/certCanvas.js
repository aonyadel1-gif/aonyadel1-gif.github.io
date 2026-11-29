// رسم شهادة التقدير (A4 أفقي) كصورة JPEG علشان تتبعت للعضو جوه التطبيق
const AM = "'Amiri', serif"
const PX = "'IBM Plex Sans Arabic', sans-serif"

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

export async function certBlob({ name, comp, ach, dateText, photo }) {
  try {
    await Promise.all([document.fonts.load('700 50px Amiri'), document.fonts.load('400 20px Amiri'), document.fonts.load('400 16px "IBM Plex Sans Arabic"'), document.fonts.load('700 16px "IBM Plex Sans Arabic"')])
  } catch { /* نكمل بالخط الاحتياطي */ }
  const K = 2, W = 1123, H = 794
  const cv = document.createElement('canvas')
  cv.width = W * K
  cv.height = H * K
  const c = cv.getContext('2d')
  c.scale(K, K)
  c.direction = 'rtl'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#fbf7ee'
  c.fillRect(0, 0, W, H)
  c.fillStyle = '#1c2b4a'
  c.fillRect(0, 0, W, H)
  c.fillStyle = '#fbf7ee'
  c.fillRect(14, 14, W - 28, H - 28)
  c.strokeStyle = '#c9a24a'
  c.lineWidth = 3
  c.strokeRect(25.5, 25.5, W - 51, H - 51)
  c.lineWidth = 1
  c.strokeRect(47.5, 47.5, W - 95, H - 95)
  const cx = W / 2
  const logo = await loadImg(import.meta.env.BASE_URL + 'img/ava-logo-cert.png')
  c.drawImage(logo, 64, 52, 112, 112)
  c.fillStyle = '#8a6a2a'
  c.font = `700 11px ${PX}`
  c.letterSpacing = '1.3px'
  c.direction = 'ltr'
  c.fillText('AVA MINA FAMILY', 120, 176)
  c.letterSpacing = '0px'
  c.direction = 'rtl'
  c.fillStyle = '#1c2b4a'
  c.font = `400 58px ${AM}`
  c.fillText('شهادة تقدير', cx, 100)
  c.fillStyle = '#8a6a2a'
  c.font = `400 20px ${AM}`
  c.fillText('أسرة AVA MINA FAMILY', cx, 150)
  c.fillStyle = '#5e6474'
  c.font = `400 16px ${PX}`
  c.fillText('تُمنح إلى:', cx, 196)
  c.fillStyle = '#1c2b4a'
  c.font = `400 50px ${AM}`
  const nm = name || ''
  const nw = Math.min(W - 200, Math.max(c.measureText(nm).width + 80, 430))
  c.fillText(nm, cx, 246, W - 220)
  c.fillStyle = '#c9a24a'
  c.fillRect(cx - nw / 2, 276, nw, 2)
  c.fillStyle = '#1c2b4a'
  c.font = `400 16px ${PX}`
  const body1 = 'تتقدم أسرة آڤا مينا بخالص الشكر والتقدير والتهنئة إليك، تقديرًا لمجهودك المتميز ومشاركتك المشرفة في مسابقة:'
  let y = 318
  wrap(c, body1, 880).forEach((l) => { c.fillText(l, cx, y); y += 30 })
  c.fillStyle = '#8a6a2a'
  c.font = `700 26px ${AM}`
  c.fillText(comp || '', cx, y + 10, W - 220)
  y += 50
  c.fillStyle = '#1c2b4a'
  c.font = `400 16px ${PX}`
  c.fillText('وحصولك على:', cx, y)
  y += 36
  c.fillStyle = '#8a6a2a'
  c.font = `700 26px ${AM}`
  c.fillText(ach || '', cx, y, W - 220)
  y += 46
  c.fillStyle = '#1c2b4a'
  c.font = `400 16px ${PX}`
  c.fillText('تقديرًا لاجتهادك وتميزك وروحك الإيجابية.', cx, y)
  c.fillText('مع أطيب تمنياتنا لك بدوام النجاح والتفوق، ومزيد من التقدم والإنجاز في كل خطواتك القادمة.', cx, y + 30, W - 220)
  // إطار صورة العضو (مستطيل طولي أسفل اليمين، مكان توقيع الأمين)
  {
    const fw = 128, fh = 172, fx = W - 84 - 130 - fw / 2, fy = 552
    const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() }
    c.save()
    c.shadowColor = 'rgba(28,43,74,.35)'
    c.shadowBlur = 12
    c.shadowOffsetY = 4
    c.fillStyle = '#c9a24a'
    rr(fx - 9, fy - 9, fw + 18, fh + 18, 10); c.fill()
    c.restore()
    c.fillStyle = '#1c2b4a'
    rr(fx - 5, fy - 5, fw + 10, fh + 10, 7); c.fill()
    c.save()
    rr(fx, fy, fw, fh, 4); c.clip()
    c.fillStyle = '#e9e1cd'
    c.fillRect(fx, fy, fw, fh)
    if (photo) {
      const s2 = Math.max(fw / photo.width, fh / photo.height)
      const w2 = photo.width * s2, h2 = photo.height * s2
      c.drawImage(photo, fx + fw / 2 - w2 / 2, fy + fh / 2 - h2 / 2 + (h2 > fh ? (h2 - fh) * 0.1 : 0), w2, h2)
    } else {
      c.fillStyle = '#1c2b4a'
      c.font = `400 64px ${AM}`
      c.fillText((name || ' ').trim().charAt(0), fx + fw / 2, fy + fh / 2 + 4)
    }
    c.restore()
    c.strokeStyle = '#fbf7ee'
    c.lineWidth = 1.5
    rr(fx - 7, fy - 7, fw + 14, fh + 14, 8); c.stroke()
    c.strokeStyle = '#c9a24a'
    c.lineWidth = 1
    rr(fx - 15, fy - 15, fw + 30, fh + 30, 12); c.stroke()
  }
  // التوقيعات
  const sig = (x, role, who, who2) => {
    c.fillStyle = '#1c2b4a'
    c.fillRect(x - 130, 676, 260, 1.5)
    c.font = `700 16px ${PX}`
    c.fillText(role, x, 698)
    if (who) { c.font = `700 14px ${PX}`; c.fillText(who, x, 720) }
    if (who2) { c.fillStyle = '#5e6474'; c.font = `400 12px ${PX}`; c.fillText(who2, x, 738) }
  }
  sig(84 + 130, 'راعي الأسرة', 'أبونا ديفيد وليم', 'كاهن كنيسة مارمينا بالحواويش بالكوثر')
  c.fillStyle = '#5e6474'
  c.font = `400 14px ${PX}`
  c.fillText(dateText || '', cx, 712)
  return await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('تعذر رسم الشهادة'))), 'image/jpeg', 0.92))
}
