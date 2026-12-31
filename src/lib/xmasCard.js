// كارت الكريسماس: القالب 1199×1312 + صورة العضو + اسمه، بمقاسات التصميم بالظبط.
// كل الأرقام دي مقاسة من مرجع التصميم (ava4-template-blank.png + spec).
export const XMAS_MARK = 'card:xmas'

const SPEC = {
  width: 1199,
  height: 1312,
  template: '/cards/xmas-card.png',          // كارت الولد (وهو الافتراضي)
  girlTemplate: '/cards/xmas-girl-card.png', // كارت البنت
  heart: '/cards/xmas-heart.png',
  // نافذة الصورة: نبدأ من نقطة الأصل، نلف -12.59°، وبعدين نغطي مستطيل 376×401.8
  win: { x: 109, y: 415, deg: -12.59, w: 376.0, h: 401.8 },
  // ورقة الاسم: أصل + لف -10.43°، والشغل في إحداثيات محلية من (0,0) لـ (389.4,103)
  tag: { x: 207.0, y: 795.4, deg: -10.43, w: 389.4, h: 103.0 },
  name: { color: '#3C1B09', maxW: 282.4, maxH: 63.0, start: 84, min: 34 },
  heartBox: { w: 53, h: 75, gap: 14 },
  group: { margin: 20, cy: 51.5 },
  noPhoto: '#F3E2CD',
  font: '700 {size}px "Baloo Bhaijaan 2", "Amiri", serif',
}

// حدود النافذة بعد اللف — بتستخدمها شاشة تعديل الصورة عشان تعرض البرواز لوحده
export const WINDOW_BOX = { x: 109, y: 333, w: 446, h: 476 }
// نفس شكل ضبط صورة كارت العضوية: zoom + dx/dy من -1 لـ 1 (نسبة من المساحة المتاحة للحركة)
export const DEFAULT_FIT = { zoom: 1, dx: 0, dy: 0 }

// بنقرا/بنكتب الضبط في نفس مكان ضبط صور الأعضاء: site_settings بالمفتاح cpf_<member_id>
export const fitKey = (memberId) => 'cpf_' + memberId
export function parseFit(v) {
  const [z, dx, dy] = String(v || '').split(',').map(Number)
  return {
    zoom: Math.min(3, Math.max(1, z || 1)),
    dx: Math.min(1, Math.max(-1, dx || 0)),
    dy: Math.min(1, Math.max(-1, dy || 0)),
  }
}
export const fitValue = (f) => [f.zoom, f.dx, f.dy].map((n) => (Math.round((Number(n) || 0) * 1000) / 1000)).join(',')

const tplCache = new Map()
let heartImg = null
let fontsDone = false

// كارت البنت للبنت، وكارت الولد لأي حد تاني
export const templateFor = (gender) => (String(gender || '').trim() === 'بنت' ? SPEC.girlTemplate : SPEC.template)
const blobCache = new WeakMap()
const urlCache = new Map()

function font(size) {
  return SPEC.font.replace('{size}', size)
}

function asImg(src) {
  if (!src) return Promise.resolve(null)
  if (typeof createImageBitmap === 'function') {
    if (src instanceof Blob) return createImageBitmap(src)
    // رابط: ننزّله blob الأول، عشان الكانفس ما يبقاش tainted ومقدرناش نصدّر PNG
    return fetch(src)
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => (b ? createImageBitmap(b) : null))
      .catch(() => null)
  }
  return new Promise((res) => {
    const i = new Image()
    i.crossOrigin = 'anonymous'
    i.onload = () => res(i)
    i.onerror = () => res(null)
    i.src = src
  })
}

// الصورة بتتحمّل مرة واحدة وبتفضل في الكاش — شاشة التعديل بترسم عشرات المرات
function img(src) {
  if (!src) return Promise.resolve(null)
  if (src instanceof Blob) {
    if (!blobCache.has(src)) blobCache.set(src, asImg(src))
    return blobCache.get(src)
  }
  if (typeof src === 'string') {
    if (!urlCache.has(src)) urlCache.set(src, asImg(src))
    return urlCache.get(src)
  }
  return Promise.resolve(null)
}

async function ready(gender) {
  if (!fontsDone) {
    try {
      await Promise.all([
        document.fonts.load(font(84), 'آڤا مينا'),
        document.fonts.load(font(40), 'آڤا مينا'),
      ])
      await document.fonts.ready
    } catch {
      /* الخط مش موجود: بنكمل بخط احتياطي */
    }
    fontsDone = true
  }
  if (!heartImg) heartImg = await asImg(SPEC.heart)
  const src = templateFor(gender)
  if (!tplCache.has(src)) tplCache.set(src, await asImg(src))
  return tplCache.get(src)
}

function measure(x, text, size) {
  x.font = font(size)
  const m = x.measureText(text)
  return {
    w: (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || 0) || m.width,
    h: (m.actualBoundingBoxAscent || 0) + (m.actualBoundingBoxDescent || 0),
    asc: m.actualBoundingBoxAscent || 0,
    desc: m.actualBoundingBoxDescent || 0,
  }
}

// الاسم لازم يمشي داخل ورقة الاسم: نكبّر ونصغّر لحد ما يمشي، ولو لسه طويل ناخد أول كلمتين
// (من غير ما نقص كلمة مركبة زي «عبد المسيح»)، والتصغير آخر حل.
function fitName(x, raw) {
  const N = SPEC.name
  const full = String(raw || '').replace(/\s+/g, ' ').trim() || 'آڤا'
  const shrink = (text) => {
    let size = N.start
    let m = measure(x, text, size)
    while (size > N.min && (m.w > N.maxW || m.h > N.maxH)) {
      size -= 1
      m = measure(x, text, size)
    }
    return { text, size, ...m }
  }
  const first = shrink(full)
  if (first.w <= N.maxW && first.h <= N.maxH) return first
  const words = full.split(' ').filter((w) => w.length > 1)
  if (words.length > 1) return shrink(words.slice(0, 2).join(' '))
  return first
}

// مكان الصورة جوه النافذة: تغطية كاملة + تكبير + إزاحة، ومتقصوصة على حدود النافذة
function place(image, fit) {
  const W = SPEC.win
  const f = fit || DEFAULT_FIT
  const zoom = Math.max(1, Math.min(3, Number(f.zoom) || 1))
  const base = Math.max(W.w / image.width, W.h / image.height)
  const s = base * zoom
  const dw = image.width * s
  const dh = image.height * s
  // dx/dy نسبة من المساحة المتاحة للحركة على كل ناحية (زي كارت العضوية بالظبط)
  const travelX = Math.max(0, (dw - W.w) / 2)
  const travelY = Math.max(0, (dh - W.h) / 2)
  const nx = Math.min(1, Math.max(-1, Number(f.dx) || 0))
  const ny = Math.min(1, Math.max(-1, Number(f.dy) || 0))
  let dx = (W.w - dw) / 2 + nx * travelX
  let dy = (W.h - dh) / 2 + ny * travelY
  dx = Math.min(0, Math.max(W.w - dw, dx))
  dy = Math.min(0, Math.max(W.h - dh, dy))
  return { dx, dy, dw, dh }
}

function drawWindow(x, image, fit) {
  const W = SPEC.win
  x.save()
  x.translate(W.x, W.y)
  x.rotate((W.deg * Math.PI) / 180)
  x.beginPath()
  x.rect(0, 0, W.w, W.h)
  x.clip()
  if (image) {
    const p = place(image, fit)
    x.drawImage(image, p.dx, p.dy, p.dw, p.dh)
  } else {
    x.fillStyle = SPEC.noPhoto
    x.fillRect(0, 0, W.w, W.h)
  }
  x.restore()
}

function drawName(x, name) {
  const T = SPEC.tag
  const H = SPEC.heartBox
  x.save()
  x.translate(T.x, T.y)
  x.rotate((T.deg * Math.PI) / 180)
  x.direction = 'rtl'
  x.textAlign = 'center'
  x.textBaseline = 'alphabetic'
  const f = fitName(x, name)
  const groupW = f.w + H.gap + H.w
  const left = Math.max(SPEC.group.margin, (T.w - groupW) / 2)
  x.font = font(f.size)
  x.fillStyle = SPEC.name.color
  x.fillText(f.text, left + f.w / 2, SPEC.group.cy + (f.asc - f.desc) / 2)
  if (heartImg) x.drawImage(heartImg, left + f.w + H.gap, SPEC.group.cy - H.h / 2, H.w, H.h)
  x.restore()
}

// بترسم الكارت كامل جوه كانفس جاهز (بمقاس أصغر لو عايزين معاينة سريعة)
export async function drawCard(canvas, { photo, name, fit, width, gender } = {}) {
  const tpl = await ready(gender)
  const k = (Number(width) || SPEC.width) / SPEC.width
  canvas.width = Math.round(SPEC.width * k)
  canvas.height = Math.round(SPEC.height * k)
  const x = canvas.getContext('2d')
  x.setTransform(k, 0, 0, k, 0, 0)
  x.clearRect(0, 0, SPEC.width, SPEC.height)
  if (tpl) x.drawImage(tpl, 0, 0, SPEC.width, SPEC.height)
  drawWindow(x, await img(photo), fit)
  drawName(x, name)
  return canvas
}

// بترسم البرواز لوحده مكبّر — شاشة تعديل الصورة بتعرضها عشان الإيد تتحرك بدقة
export async function drawWindowOnly(canvas, { photo, fit, width } = {}) {
  await ready()
  const k = (Number(width) || 600) / WINDOW_BOX.w
  canvas.width = Math.round(WINDOW_BOX.w * k)
  canvas.height = Math.round(WINDOW_BOX.h * k)
  const x = canvas.getContext('2d')
  x.setTransform(k, 0, 0, k, 0, 0)
  x.clearRect(0, 0, WINDOW_BOX.w, WINDOW_BOX.h)
  x.translate(-WINDOW_BOX.x, -WINDOW_BOX.y)
  // خلفية ورق البولارويد تحت الصورة، عشان لو حصل فراغ يبان لون الورق
  x.fillStyle = SPEC.noPhoto
  x.fillRect(WINDOW_BOX.x, WINDOW_BOX.y, WINDOW_BOX.w, WINDOW_BOX.h)
  drawWindow(x, await img(photo), fit)
  return canvas
}

export async function renderXmasCard({ photo, name, fit, width, gender } = {}) {
  const c = document.createElement('canvas')
  await drawCard(c, { photo, name, fit, width, gender })
  return await new Promise((res) => c.toBlob(res, 'image/png'))
}

export function cardFileName(name) {
  const n = String(name || '').trim().replace(/\s+/g, '-').replace(/[\\/:*?"<>|]/g, '')
  return `ava-christmas${n ? '-' + n : ''}.png`
}
