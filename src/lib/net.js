// أدوات الشبكة الضعيفة: مهلة للطلبات، وتخزين آخر بيانات اتقرت محلياً.

// بيرفض لو الطلب اتأخر أكتر من المدة المحددة، عشان الشاشة متفضلش مستنية للأبد
export function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    Promise.resolve(promise).then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

// fetch لـ Supabase بمهلة، وبيلغي الطلب لو المكالمة نفسها اتلغت
export function fetchWithTimeout(input, init = {}, ms = 15000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  if (init.signal) init.signal.addEventListener('abort', () => ctrl.abort(), { once: true })
  return fetch(input, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer))
}

const PREFIX = 'ava.cache.'

// ملحوظة: بنخزن بيانات عامة بس (فعاليات، مكتبة، أرشيف) مش بيانات أعضاء
export function readCache(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function writeCache(key, data) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(data))
  } catch {
    /* التخزين ممتلئ أو مقفول: بنكمل من غير كاش */
  }
}
