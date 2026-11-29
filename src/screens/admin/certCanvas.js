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

export async function certBlob({ name, comp, ach, dateText }) {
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
  // التوقيعات
  const sig = (x, role, who, who2) => {
    c.fillStyle = '#1c2b4a'
    c.fillRect(x - 130, 676, 260, 1.5)
    c.font = `700 16px ${PX}`
    c.fillText(role, x, 698)
    if (who) { c.font = `700 14px ${PX}`; c.fillText(who, x, 720) }
    if (who2) { c.fillStyle = '#5e6474'; c.font = `400 12px ${PX}`; c.fillText(who2, x, 738) }
  }
  sig(W - 84 - 130, 'أمين الأسرة')
  sig(84 + 130, 'راعي الأسرة', 'أبونا ديفيد وليم', 'كاهن كنيسة مارمينا بالحواويش بالكوثر')
  c.fillStyle = '#5e6474'
  c.font = `400 14px ${PX}`
  c.fillText(dateText || '', cx, 712)
  return await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('تعذر رسم الشهادة'))), 'image/jpeg', 0.92))
}
