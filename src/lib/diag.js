import { supabase } from './supabase.js'

// تشخيص الرفع: بنسجل كل خطوة محلياً (عشان لو الصفحة اتقفلت ما تضيعش) وبعدين نبعتها للسيرفر.
const BUILD = 'v20'
const QK = 'ava_diagq'
const readQ = () => { try { return JSON.parse(localStorage.getItem(QK) || '[]') } catch { return [] } }
const writeQ = (q) => { try { localStorage.setItem(QK, JSON.stringify(q.slice(-40))) } catch { /* ignore */ } }

export function flushDiag() {
  try {
    const q = readQ()
    if (!q.length || !supabase) return
    writeQ([])
    supabase.from('ava_diag').insert(q).then((r) => { if (r && r.error) writeQ([...q, ...readQ()]) }, () => writeQ([...q, ...readQ()]))
  } catch { /* ignore */ }
}

export function diag(ev, info) {
  try {
    const q = readQ()
    q.push({ ev: String(ev).slice(0, 50), info: { b: BUILD, t: Date.now(), ua: (navigator.userAgent || '').slice(0, 110), sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller), vis: document.visibilityState, ...(info || {}) } })
    writeQ(q)
    flushDiag()
  } catch { /* ignore */ }
}

export function banner(msg) {
  try {
    let el = document.getElementById('ava-diag-banner')
    if (!el) {
      el = document.createElement('div')
      el.id = 'ava-diag-banner'
      el.setAttribute('role', 'alert')
      el.style.cssText = 'position:fixed;top:8px;left:8px;right:8px;z-index:99999;background:#7a1f1f;color:#fff;padding:12px 14px;border-radius:12px;font-size:14px;line-height:1.6;direction:rtl;box-shadow:0 4px 18px rgba(0,0,0,.35)'
      el.addEventListener('click', () => el.remove())
      document.body.appendChild(el)
    }
    el.textContent = msg + ' (اضغط للإغلاق)'
  } catch { /* ignore */ }
}
