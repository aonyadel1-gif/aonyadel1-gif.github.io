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

// حد أقصى لحجم أي ملف بيترفع من التطبيق (بعد تصغير الصور) — حماية من رفع ملفات ضخمة
const MAX_UPLOAD = 20 * 1024 * 1024
// أنواع ممنوعة تماماً مهما كان امتدادها
const BLOCKED = /^(text\/html|application\/xhtml|application\/javascript|text\/javascript|application\/x-msdownload|application\/x-sh)/i

export async function prepFile(file) {
  const type = file.type || 'application/octet-stream'
  if (file.size > MAX_UPLOAD) throw new Error('الملف أكبر من ٢٠ ميجا. صغّره وجرّب تاني.')
  if (BLOCKED.test(type)) throw new Error('نوع الملف ده مش مسموح.')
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
  if (blob.size > MAX_UPLOAD) throw new Error('الملف أكبر من ٢٠ ميجا بعد الضغط. جرّب ملف أصغر.')
  diag('prep_done', { sz: blob.size, ms: Date.now() - t0 })
  return { blob, name, type: blob.type || type, size: blob.size }
}

function xhrUpload(bucket, path, blob, contentType, upsert, token, onPct) {
  return new Promise((resolve) => {
    const x = new XMLHttpRequest()
    const enc = path.split('/').map(encodeURIComponent).join('/')
    x.open('POST', `${supabase.supabaseUrl}/storage/v1/object/${bucket}/${enc}`)
    x.setRequestHeader('apikey', supabase.supabaseKey)
    x.setRequestHeader('Authorization', 'Bearer ' + token)
    x.setRequestHeader('Content-Type', contentType || 'application/octet-stream')
    x.setRequestHeader('x-upsert', upsert ? 'true' : 'false')
    x.setRequestHeader('cache-control', 'max-age=3600')
    x.timeout = 180000
    x.upload.onprogress = (e) => { if (e.lengthComputable && onPct) onPct(Math.round((e.loaded / e.total) * 100)) }
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return resolve(null)
      let m = ''
      try { m = JSON.parse(x.responseText).message || '' } catch { m = x.responseText || '' }
      resolve({ message: (m || 'http ' + x.status) + ' [' + x.status + ']' })
    }
    x.onerror = () => resolve({ message: 'network error' })
    x.ontimeout = () => resolve({ message: 'timeout' })
    x.onabort = () => resolve({ message: 'abort' })
    x.send(blob)
  })
}

export const MAX_MB = 25
export async function uploadWithRetry(bucket, path, blob, contentType, tries = 3) {
  let last
  const pct = (n) => { try { window.dispatchEvent(new CustomEvent('ava-up', { detail: { pct: n } })) } catch { /* ignore */ } }
  for (let i = 0; i < tries; i++) {
    diag('up_start', { bk: bucket, sz: blob.size, i })
    pct(0)
    let error = null
    try {
      const { data } = await supabase.auth.getSession()
      const token = data?.session?.access_token
      if (!token) throw new Error('no session')
      error = await xhrUpload(bucket, path, blob, contentType, i > 0, token, pct)
    } catch (e) { error = { message: String((e && e.message) || e) } }
    if (!error) { pct(100); diag('up_ok', { bk: bucket }); return }
    // محاولة تانية بالطريقة العادية لو XHR فشل بسبب الشبكة
    diag('up_err', { bk: bucket, m: String(error.message || error).slice(0, 150) })
    last = error
    if (/exceed|too large|payload|mime|not allowed|policy|row-level|unauthor|\[4\d\d\]/i.test(error.message || '') && !/\[(408|429)\]/.test(error.message || '')) {
      if (!/Duplicate|already exists/i.test(error.message || '')) break
    }
    await new Promise((r) => setTimeout(r, 800 * (i + 1)))
  }
  const m = String(last?.message || last || '')
  if (/exceed|too large|payload/i.test(m)) throw new Error('الملف كبير على السيرفر')
  if (/abort|fetch|network|timeout/i.test(m)) throw new Error('النت ضعيف أو قطع أثناء الرفع. حاول تاني.')
  throw new Error('تعذر رفع الملف: ' + m)
}
