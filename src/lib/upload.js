import { supabase } from './supabase.js'
import { diag } from './diag.js'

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
        setTimeout(() => resolve(null), 15000)
      } catch { URL.revokeObjectURL(url); resolve(null) }
    }
    im.onerror = () => { URL.revokeObjectURL(url); resolve(null) }
    im.src = url
    setTimeout(() => resolve(null), 20000)
  })
}

export async function prepFile(file) {
  const type = file.type || 'application/octet-stream'
  const t0 = Date.now()
  diag('prep_start', { ty: type, sz: file.size })
  let buf = null
  try { buf = await Promise.race([file.arrayBuffer(), new Promise((_, rj) => setTimeout(() => rj(new Error('read timeout')), 25000))]) } catch (e) { diag('prep_read_fail', { m: String(e && e.message).slice(0, 100) }) }
  if (!buf) throw new Error('تعذر قراءة الملف من الموبايل. اختاره تاني (من "الملفات" أو صوّره تاني).')
  let blob = new Blob([buf], { type })
  let name = file.name || 'file'
  if (/^image\/(jpeg|png|webp|heic|heif)$/i.test(type) || (/^image\//i.test(type) && !/gif|svg/i.test(type))) {
    if (blob.size > 700 * 1024 || /heic|heif/i.test(type)) {
      const b = await shrink(blob)
      if (b && b.size > 0) { blob = b; name = name.replace(/\.[^.]*$/, '') + '.jpg' }
    }
  }
  diag('prep_done', { sz: blob.size, ms: Date.now() - t0 })
  return { blob, name, type: blob.type || type, size: blob.size }
}

export async function uploadWithRetry(bucket, path, blob, contentType, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    diag('up_start', { bk: bucket, sz: blob.size, i })
    const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType, upsert: i > 0 })
    if (!error) { diag('up_ok', { bk: bucket }); return }
    diag('up_err', { bk: bucket, m: String(error.message || error).slice(0, 150) })
    last = error
    if (/exceed|too large|payload|mime|not allowed|policy|row-level|unauthor/i.test(error.message || '')) break
    await new Promise((r) => setTimeout(r, 800 * (i + 1)))
  }
  const m = String(last?.message || last || '')
  if (/exceed|too large|payload/i.test(m)) throw new Error('الملف كبير على السيرفر')
  if (/abort|fetch|network|timeout/i.test(m)) throw new Error('النت ضعيف أو قطع أثناء الرفع. حاول تاني.')
  throw new Error('تعذر رفع الملف: ' + m)
}
