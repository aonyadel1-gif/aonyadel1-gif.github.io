// كارت الكريسماس: القالب 1199×1312 + صورة العضو + اسمه، بمقاسات التصميم بالظبط.
// كل الأرقام دي مقاسة من مرجع التصميم (ava4-template-blank.png + spec).
export const XMAS_MARK = 'card:xmas'

const SPEC = {
  width: 1199,
  height: 1312,
  template: '/cards/xmas-card.png',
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

let tplImg = null
let heartImg = null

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

async function ready() {
  try {
    await Promise.all([
      document.fonts.load(font(84), 'آڤا مينا'),
      document.fonts.load(font(40), 'آڤا مينا'),
    ])
    await document.fonts.ready
  } catch {
    /* الخط مش موجود: بنكمل بخط احتياطي */
  }
  if (!tplImg) tplImg = await asImg(SPEC.template)
  if (!heartImg) heartImg = await asImg(SPEC.heart)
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

export async function renderXmasCard({ photo, name } = {}) {
  await ready()
  const c = document.createElement('canvas')
  c.width = SPEC.width
  c.height = SPEC.height
  const x = c.getContext('2d')
  x.drawImage(tplImg, 0, 0, SPEC.width, SPEC.height)

  // 1) الصورة: بتغطي النافذة بالكامل، ومقصورة عليها، من غير ما تخرج بره
  const img = await asImg(photo)
  const W = SPEC.win
  x.save()
  x.translate(W.x, W.y)
  x.rotate((W.deg * Math.PI) / 180)
  x.beginPath()
  x.rect(0, 0, W.w, W.h)
  x.clip()
  if (img) {
    const s = Math.max(W.w / img.width, W.h / img.height)
    const dw = img.width * s
    const dh = img.height * s
    x.drawImage(img, (W.w - dw) / 2, (W.h - dh) / 2, dw, dh)
  } else {
    x.fillStyle = SPEC.noPhoto
    x.fillRect(0, 0, W.w, W.h)
  }
  x.restore()

  // 2) الاسم + القلب على ورقة الاسم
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

  return await new Promise((res) => c.toBlob(res, 'image/png'))
}

export function cardFileName(name) {
  const n = String(name || '').trim().replace(/\s+/g, '-').replace(/[\\/:*?"<>|]/g, '')
  return `ava-christmas${n ? '-' + n : ''}.png`
}
