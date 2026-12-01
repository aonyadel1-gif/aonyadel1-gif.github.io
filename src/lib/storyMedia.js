// تجهيز ملفات الستوري على الموبايل قبل الرفع: صور مصغّرة خفيفة، وفيديو لحد دقيقة بحجم معقول.
// الهدف: المساحة المجانية تفضل فاضية، والرفع يمشي على نت ضعيف.

const MAX_VIDEO_SEC = 181 // 3 دقايق (+ ثانية سماحية)
const SOFT_VIDEO_BYTES = 9 * 1024 * 1024 // لحد 9 ميجا و دقيقة واحدة بنرفعه زي ما هو
const SHORT_SEC = 61
const TARGET_KBPS = 850
// كل ما الفيديو يطول بنضغطه أكتر عشان المساحة المجانية تكفي
const kbpsFor = (dur) => (dur <= 60 ? 850 : dur <= 120 ? 640 : 500)

// صورة: تصغير لأقصى عرض 1080 وتحويل لـ JPEG بجودة معقولة
export async function compressImage(file, maxSide = 1080, quality = 0.82) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = () => rej(new Error('image'))
      i.src = url
    })
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0, w, h)
    const blob = await new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', quality))
    return blob || file
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function videoDuration(file) {
  return new Promise((res) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.onloadedmetadata = () => {
      const d = v.duration
      URL.revokeObjectURL(url)
      res(Number.isFinite(d) ? d : 0)
    }
    v.onerror = () => {
      URL.revokeObjectURL(url)
      res(0)
    }
    v.src = url
  })
}

// فيديو: لحد 3 دقايق. الأطول من دقيقة بيتضغط دايماً بـ 720p وبت سرعة أقل، والأطول من 3 دقايق بنرفضه
// (المساحة المجانية 1 جيجا، وستوري 3 دقايق بياخد حوالي 10-12 ميجا وبيتمسح بعد 24 ساعة).
export async function prepareVideo(file, onProgress) {
  const dur = await videoDuration(file)
  if (dur > MAX_VIDEO_SEC) {
    const err = new Error('long')
    err.code = 'long'
    err.duration = Math.round(dur)
    err.max = 180
    throw err
  }
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase()
  if (dur <= SHORT_SEC && file.size <= SOFT_VIDEO_BYTES) return { blob: file, ext, compressed: false }
  const out = await reencode(file, onProgress, kbpsFor(dur), Math.min(dur || 60, MAX_VIDEO_SEC))
  if (out && out.size < file.size) return { blob: out, ext: 'webm', compressed: true }
  return { blob: file, ext, compressed: false }
}

// إعادة ترميز خفيفة: نشغّل الفيديو ونصور الفريمات على كانفس 720p ونسجّلها بـ MediaRecorder
async function reencode(file, onProgress, kbps = TARGET_KBPS, maxTotal = 61) {
  if (typeof MediaRecorder === 'undefined') return null
  const url = URL.createObjectURL(file)
  const v = document.createElement('video')
  v.src = url
  v.playsInline = true
  v.muted = true
  try {
    await new Promise((res, rej) => {
      v.onloadeddata = () => res()
      v.onerror = () => rej(new Error('video'))
      setTimeout(() => rej(new Error('timeout')), 12000)
    })
    const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(2, Math.round(v.videoWidth * scale / 2) * 2)
    c.height = Math.max(2, Math.round(v.videoHeight * scale / 2) * 2)
    const ctx = c.getContext('2d')
    const stream = c.captureStream(24)
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m))
    if (!mime) return null
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: kbps * 1000 })
    const chunks = []
    rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data)
    const done = new Promise((res) => (rec.onstop = () => res()))
    rec.start(1000)
    await v.play().catch(() => {})
    const total = Math.min(v.duration || 60, maxTotal)
    await new Promise((res) => {
      let raf = 0
      const tick = () => {
        if (v.paused || v.ended || v.currentTime >= total) return res()
        ctx.drawImage(v, 0, 0, c.width, c.height)
        if (onProgress) onProgress(Math.min(1, v.currentTime / total))
        raf = requestAnimationFrame(tick)
      }
      v.onended = () => {
        cancelAnimationFrame(raf)
        res()
      }
      tick()
    })
    rec.stop()
    await done
    return chunks.length ? new Blob(chunks, { type: 'video/webm' }) : null
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}
