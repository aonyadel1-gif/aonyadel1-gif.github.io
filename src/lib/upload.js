import { supabase } from './supabase.js'

// رفع ملفات من الموبايل: نقرأ الملف في الذاكرة فوراً (ملفات الأندرويد ممكن تتقفل بعد اختيارها)،
// نصغّر الصور الكبيرة، ونعيد المحاولة لو النت قطع.
function shrink(file, max = 1600) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const im = new Image()
    im.onload = () => {
      try {
        const s = Math.min(1, max / Math.max(im.width, im.height))
        const c = document.createElement('canvas')
        c.width = Math.max(1, Math.round(im.width * s))
        c.height = Math.max(1, Math.round(im.height * s))
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
        c.toBlob((b) => { URL.revokeObjectURL(url); resolve(b) }, 'image/jpeg', 0.85)
      } catch { URL.revokeObjectURL(url); resolve(null) }
    }
    im.onerror = () => { URL.revokeObjectURL(url); resolve(null) }
    im.src = url
  })
}

export async function prepFile(file) {
  const type = file.type || 'application/octet-stream'
  let buf
  try { buf = await file.arrayBuffer() } catch { throw new Error('تعذر قراءة الملف. اختاره تاني.') }
  let blob = new Blob([buf], { type })
  let name = file.name || 'file'
  if (/^image\/(jpeg|png|webp|heic|heif)$/i.test(type) || (/^image\//i.test(type) && !/gif|svg/i.test(type))) {
    if (blob.size > 700 * 1024 || /heic|heif/i.test(type)) {
      const b = await shrink(blob)
      if (b && b.size > 0) { blob = b; name = name.replace(/\.[^.]*$/, '') + '.jpg' }
    }
  }
  return { blob, name, type: blob.type || type, size: blob.size }
}

export async function uploadWithRetry(bucket, path, blob, contentType, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType, upsert: i > 0 })
    if (!error) return
    last = error
    if (/exceed|too large|payload|mime|not allowed|policy|row-level|unauthor/i.test(error.message || '')) break
    await new Promise((r) => setTimeout(r, 800 * (i + 1)))
  }
  const m = String(last?.message || last || '')
  if (/exceed|too large|payload/i.test(m)) throw new Error('الملف كبير على السيرفر')
  if (/abort|fetch|network|timeout/i.test(m)) throw new Error('النت ضعيف أو قطع أثناء الرفع. حاول تاني.')
  throw new Error('تعذر رفع الملف: ' + m)
}
