// رسم شهادة التقدير (A4 أفقي) كصورة JPEG علشان تتبعت للعضو جوه التطبيق
// الشكل المعتمد (cert-rect-v2): كحلي، اللوجو فوق شمال، الصورة مستطيل عريض بأطراف مدوّرة
// من غير برواز ولا إطار، وإمضاءة أبونا في آخر العمود الشمال وتحتها سطر الإمضاء.
const AM = "'AvaAmiri', 'Amiri', serif"
const PX = "'AvaPlex', 'IBM Plex Sans Arabic', sans-serif"
// العريض الحقيقي (Bold) للخط ده، عشان الكسرة والسطر يتطابقوا مع التصميم
const PXB = "'AvaPlexB', 'AvaPlex', 'IBM Plex Sans Arabic', sans-serif"

const GOLD = '#d8b968'
const INK = '#f5ecd6'
const INK2 = '#d8caa8'

// تدرجات الذهب زي ما هي في التصميم المعتمد
const GV = [[0, '#fbf1d2'], [0.25, '#e7ca80'], [0.52, '#b8912f'], [0.74, '#eed99e'], [1, '#8a6a24']]
const GH = [[0, '#9c7a2c'], [0.3, '#e7ca80'], [0.55, '#fbf1d2'], [1, '#a8802f']]
const NAME_G = [[0, '#f9ecc4'], [0.34, '#dcb264'], [0.62, '#a8802f'], [0.84, '#7d5f20'], [1, '#6f5418']]
const RANK_G = [[0, '#f9ecc4'], [0.36, '#dcb264'], [0.64, '#a8802f'], [0.86, '#7d5f20'], [1, '#6f5418']]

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
    ['AvaPlex', 'IBMPlexSansArabic-Medium.ttf', '400 700'],
    ['AvaPlexB', 'IBMPlexSansArabic-Bold.ttf', '700'],
  ]
  // لازم نعرّف الخطوط بـ CSS @font-face مش بـ FontFace API:
  // كروم بيرسم همزة «أ» (وأخواتها إ آ) في الكانفس بشكل مختلف لما الخط يتحمّل بالـ API
  // فبتطلع قرن كبير فوق الألف بيدخل في سطر المقدمة ويغطي الكسرة.
  const css = defs.map(([fam, file, w]) =>
    `@font-face{font-family:'${fam}';src:url('${b}${file}') format('truetype');font-weight:${w};font-style:normal;font-display:block}`,
  ).join('\n')
  let st = document.getElementById('ava-cert-fonts')
  if (!st) {
    st = document.createElement('style')
    st.id = 'ava-cert-fonts'
    document.head.appendChild(st)
  }
  st.textContent = css
  fontsP = Promise.all(defs.map(([fam, , w]) =>
    document.fonts.load(`${w.split(' ')[0]} 16px '${fam}'`, '\u0623\u0645').catch(() => null),
  )).then(() => document.fonts.ready).catch(() => null)
  return fontsP
}

const grad = (c, x0, y0, x1, y1, stops) => {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  stops.forEach(([o, col]) => g.addColorStop(o, col))
  return g
}

// زخرفة الركن (78x78) زي ما هي في SVG
function corner(c, x, y, rot) {
  c.save()
  // الدوران حوالين مركز المربع زي transform-origin في CSS
  c.translate(x + 39, y + 39)
  c.rotate(rot)
  c.translate(-39, -39)
  c.lineWidth = 3
  c.strokeStyle = grad(c, 5, 0, 74, 0, GH)
  c.beginPath(); c.arc(5, 5, 69, 0, Math.PI / 2); c.stroke()
  c.lineWidth = 1
  c.globalAlpha = 0.85
  c.beginPath(); c.arc(13, 13, 51, 0, Math.PI / 2); c.stroke()
  c.globalAlpha = 1
  const petal = (cx, cy, rx, ry, a, alpha) => {
    c.save(); c.translate(cx, cy); c.rotate(a)
    c.globalAlpha = alpha
    c.fillStyle = grad(c, 0, -ry, 0, ry, GV)
    c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill()
    c.restore()
  }
  const D = Math.PI / 4
  petal(22, 22, 8.4, 3.696, -D, 1)
  petal(33, 33, 6.6, 2.904, -D, 1)
  petal(43, 43, 5.0, 2.2, -D, 1)
  petal(52, 52, 3.6, 1.584, -D, 1)
  petal(32, 20, 5.2, 2.2, D, 0.9)
  petal(43, 31, 4.3, 1.9, D, 0.9)
  petal(54, 42, 3.4, 1.6, D, 0.9)
  c.fillStyle = grad(c, 9, 2, 9, 16, GV)
  c.beginPath(); c.moveTo(9, 9); c.lineTo(16, 2); c.lineTo(23, 9); c.lineTo(16, 16); c.closePath(); c.fill()
  c.restore()
}

// خط ذهبي رفيع بنقط وماسة في النص (560x22)
function ruleBig(c, x, y) {
  c.save(); c.translate(x, y)
  c.fillStyle = grad(c, 0, 1, 0, 21, GV)
  c.beginPath(); c.moveTo(265, 11); c.lineTo(280, 1); c.lineTo(295, 11); c.lineTo(280, 21); c.closePath(); c.fill()
  const dot = (cx, cy, rx, ry) => { c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.fill() }
  dot(240, 11, 4.4, 2.8); dot(228, 6, 3.6, 2); dot(228, 16, 3.6, 2)
  dot(320, 11, 4.4, 2.8); dot(332, 6, 3.6, 2); dot(332, 16, 3.6, 2)
  c.restore()
}

// خط رفيع بماسة واحدة (400x10) تحت الاسم
function ruleSmall(c, x, y) {
  c.save(); c.translate(x, y)
  c.fillStyle = grad(c, 0, 1, 0, 9, GV)
  c.beginPath(); c.moveTo(194, 5); c.lineTo(200, 1); c.lineTo(206, 5); c.lineTo(200, 9); c.closePath(); c.fill()
  c.restore()
}

// وردة ذهبية 34x34
function rosette(c, x, y) {
  c.save(); c.translate(x, y)
  c.fillStyle = grad(c, 0, 1, 0, 34, GV)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const px = 17 + 9.18 * Math.sin(a)
    const py = 17 - 9.18 * Math.cos(a)
    c.beginPath(); c.ellipse(px, py, 2.55, 6.8, a, 0, Math.PI * 2); c.fill()
  }
  c.fillStyle = '#fbf1d2'
  c.beginPath(); c.arc(17, 17, 3.2, 0, Math.PI * 2); c.fill()
  c.lineWidth = 1.2
  c.strokeStyle = grad(c, 14, 0, 20, 0, GH)
  c.beginPath(); c.arc(17, 17, 3.2, 0, Math.PI * 2); c.stroke()
  c.restore()
}

// كانفس كروم بيرسم «أ» بقرن كبير فوق الألف بيرتفع ~27px وبيغطي السطر اللي فوقه،
// والتصميم المعتمد بيرسمها همزة صغيرة لازقة في الألف. فبنرسم الحرف بألف عادية
// وبنحط الهمزة/المدة بنفسنا بمقاس وموضع ثابتين، وده بيشتغل مع أي اسم.
const TALL = {
  '\u0623': { base: '\u0627', mark: '\u0621', above: true },
  '\u0625': { base: '\u0627', mark: '\u0621', above: false },
  '\u0622': { base: '\u0627', mark: '\u0653', above: true, wide: true },
}
const TALL_RE = /[\u0623\u0625\u0622]/

function plainTxt(txt) {
  return TALL_RE.test(txt) ? txt.replace(/[\u0623\u0625\u0622]/g, (ch) => TALL[ch].base) : txt
}

// بترسم علامات الهمزة/المدة فوق (أو تحت) الألف في نفس مكان الحرف المرسوم.
// بنرسمها شكل صغير مسطّح (مش جليف الخط) عشان تطلع زي التصميم المعتمد في كل الأجهزة.
function tallMarks(c, txt, x, y) {
  const full = c.measureText(txt)
  const W = full.width
  const size = parseFloat((c.font.match(/(\d+(?:\.\d+)?)px/) || [0, 0])[1]) || 0
  if (!size) return
  const baseY = y + (full.fontBoundingBoxAscent - full.fontBoundingBoxDescent) / 2
  const alef = c.measureText('\u0627')
  const aTop = baseY - (alef.actualBoundingBoxAscent || size * 0.7)
  const aBot = baseY - (alef.actualBoundingBoxDescent || 0)
  const fill = c.fillStyle
  let i = 0
  for (const ch of txt) {
    const spec = TALL[ch]
    if (spec) {
      const P = c.measureText(txt.slice(0, i)).width
      const wc = c.measureText(ch).width
      const cx = x + W / 2 - P - wc / 2
      const w = size * (spec.wide ? 0.26 : 0.17)
      const h = size * 0.055
      const gap = size * 0.02
      const top = spec.above ? aTop - gap - h : aBot + gap + h
      c.save()
      c.beginPath()
      c.moveTo(cx - w / 2, top - h * 0.1)
      c.quadraticCurveTo(cx, top - h * 1.15, cx + w / 2, top - h * 0.5)
      c.lineWidth = h
      c.lineCap = 'round'
      c.strokeStyle = fill
      c.stroke()
      c.restore()
    }
    i += ch.length
  }
}

// نص في منتصف عمود، مع إمكانية تدرّج ذهبي وتصغير تلقائي لو طويل
function line(c, txt, { font, color, x, y, maxW, gradStops, fitW, gradHalf }) {
  if (!txt) return
  c.font = font
  if (fitW) {
    const w = c.measureText(txt).width
    if (w > fitW) {
      const size = parseFloat(font.match(/(\d+(?:\.\d+)?)px/)[1]) * (fitW / w)
      c.font = font.replace(/(\d+(?:\.\d+)?)px/, size.toFixed(1) + 'px')
    }
  }
  let g0 = y - (gradHalf || 46), g1 = y + (gradHalf || 46)
  if (gradStops && !gradHalf) {
    const m = c.measureText(txt)
    const asc = m.actualBoundingBoxAscent || 46
    const desc = m.actualBoundingBoxDescent || 0
    g0 = y - asc
    g1 = y + desc
  }
  c.fillStyle = gradStops ? grad(c, 0, g0, 0, g1, gradStops) : color
  const plain = plainTxt(txt)
  c.fillText(plain, x, y, maxW)
  if (plain !== txt) tallMarks(c, txt, x, y)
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

  // الخلفية: كحلي بتدرّج 160deg
  const a = (160 * Math.PI) / 180
  const dx = Math.sin(a), dy = -Math.cos(a)
  const L = (Math.abs(W * dx) + Math.abs(H * dy)) / 2
  c.fillStyle = grad(c, W / 2 - dx * L, H / 2 - dy * L, W / 2 + dx * L, H / 2 + dy * L,
    [[0, '#0b1730'], [0.48, '#152747'], [1, '#091325']])
  c.fillRect(0, 0, W, H)

  // الإطار الذهبي المزدوج + الأركان
  c.strokeStyle = GOLD
  c.lineWidth = 2
  c.strokeRect(19, 19, W - 38, H - 38)
  c.strokeStyle = 'rgba(226,199,124,.7)'
  c.lineWidth = 1
  c.strokeRect(27.5, 27.5, W - 55, H - 55)
  corner(c, 20, 20, 0)
  corner(c, 1025, 20, Math.PI / 2)
  corner(c, 1025, 696, Math.PI)
  corner(c, 20, 696, (3 * Math.PI) / 2)

  // اللوجو فوق شمال
  {
    const cx = 200, cy = 126, r = 70
    c.save()
    c.shadowColor = 'rgba(60,45,15,.14)'
    c.shadowBlur = 5
    c.shadowOffsetY = 1
    c.fillStyle = 'rgba(255,255,255,.92)'
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill()
    c.restore()
    c.strokeStyle = GOLD
    c.lineWidth = 3
    c.beginPath(); c.arc(cx, cy, r - 1, 0, Math.PI * 2); c.stroke()
    try {
      const logo = await loadImg(import.meta.env.BASE_URL + 'img/ava-logo-cert.png')
      c.save()
      c.beginPath(); c.arc(cx, cy, r - 5, 0, Math.PI * 2); c.clip()
      c.drawImage(logo, cx - (r - 5), cy - (r - 5), (r - 5) * 2, (r - 5) * 2)
      c.restore()
    } catch { /* من غير لوجو */ }
  }

  // صورة العضو: مستطيل عريض بأطراف مدوّرة، من غير برواز
  {
    const fx = 80, fy = 286, fw = 240, fh = 218, fr = 30
    c.save()
    c.beginPath(); c.roundRect(fx, fy, fw, fh, fr); c.clip()
    if (photo && photo.width) {
      const s = Math.max(fw / photo.width, fh / photo.height)
      const w2 = photo.width * s, h2 = photo.height * s
      c.filter = 'brightness(.99) saturate(.96)'
      c.drawImage(photo, fx + fw / 2 - w2 / 2, fy + (fh - h2) * 0.12, w2, h2)
      c.filter = 'none'
    } else {
      c.fillStyle = '#26396a'
      c.fillRect(fx, fy, fw, fh)
      c.fillStyle = grad(c, 0, fy, 0, fy + fh, GV)
      c.font = `700 84px ${AM}`
      c.fillText(String(name || ' ').trim().charAt(0), fx + fw / 2, fy + fh / 2)
    }
    c.restore()
  }

  // لوحة العنوان + كلمة شهادة تقدير
  c.fillStyle = grad(c, 0, 62, 0, 166, [[0, 'rgba(255,255,255,.055)'], [1, 'rgba(255,255,255,.015)']])
  c.fillRect(400, 62, 644, 104)
  c.strokeStyle = GOLD
  c.lineWidth = 1.6
  c.beginPath(); c.moveTo(400, 62.8); c.lineTo(1044, 62.8); c.moveTo(400, 165.2); c.lineTo(1044, 165.2); c.stroke()
  c.font = `700 64px ${AM}`
  c.fillStyle = '#f3dda2'
  c.fillText('شهادة تقدير', 722, 120)
  ruleBig(c, 444, 174)

  // العمود اليمين (النص)
  const CX = 722
  line(c, 'تتشرف أسرة آڤا مينا بمنح هذه الشهادة إلى', { font: `700 34px ${PXB}`, color: INK, x: CX, y: 225 })
  line(c, name || '', { font: `700 88px ${AM}`, x: CX, y: 303.5, maxW: 732, fitW: 700, gradStops: NAME_G, gradHalf: 50.6 })
  ruleSmall(c, 522, 361)
  c.font = `400 33px ${AM}`
  let by = 401
  wrap(c, intro || 'تقديرًا لمجهودك المتميز ومشاركتك المشرفة في مسابقة', 732).forEach((l) => {
    c.fillStyle = INK
    c.fillText(l, CX, by)
    by += 33 * 1.5
  })
  line(c, comp || '', { font: `700 39px ${AM}`, color: INK, x: CX, y: 451, maxW: 732, fitW: 700 })
  line(c, ach || '', { font: `700 57px ${AM}`, x: CX, y: 518, maxW: 732, fitW: 700, gradStops: RANK_G, gradHalf: 39.9 })
  line(c, 'مع أطيب تمنياتنا بدوام النجاح والتفوق', { font: `400 29px ${AM}`, color: INK2, x: CX, y: 581 })
  line(c, 'ومزيد من التقدم والإنجاز في كل خطواتك القادمة', { font: `400 29px ${AM}`, color: INK2, x: CX, y: 619 })
  rosette(c, 705, 640)
  line(c, dateText || '', { font: `700 30px ${AM}`, color: INK, x: CX, y: 708, maxW: 320 })

  // إمضاء راعي الأسرة في آخر العمود الشمال، وسطر الإمضاء تحته
  c.font = `400 15px ${AM}`
  c.letterSpacing = '1.5px'
  c.fillStyle = '#e3c274'
  c.fillText('راعي الأسرة', 200, 571)
  c.letterSpacing = '0px'
  // ڤ لازم تتقري: الاسم في خط بلكس
  line(c, 'ابونا ديڤيد وليم', { font: `700 32px ${PXB}`, color: '#f3dda2', x: 200, y: 615, maxW: 300 })
  line(c, 'كاهن كنيسة مارمينا بالحواويش بالكوثر', { font: `400 14.5px ${AM}`, color: INK2, x: 200, y: 648, maxW: 300 })
  c.fillStyle = grad(c, 88, 0, 312, 0, [[0, 'rgba(216,185,104,0)'], [0.14, GOLD], [0.86, GOLD], [1, 'rgba(216,185,104,0)']])
  c.fillRect(88, 680.7, 224, 1.6)

  return await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('تعذر رسم الشهادة'))), 'image/jpeg', 0.93))
}
