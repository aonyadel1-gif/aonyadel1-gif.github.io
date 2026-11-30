import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/app.css'
import App from './App.jsx'
import { StoreProvider } from './lib/store.jsx'


// رابط QR للحضور: ?att=<event>&c=<code> نحفظه ونفتح صفحة حضوري
try {
  const q = new URLSearchParams(location.search)
  if (q.get('att')) {
    localStorage.setItem('ava_att_pending', JSON.stringify({ e: q.get('att'), c: q.get('c') || '', ts: Date.now() }))
    localStorage.setItem('ava_resume', JSON.stringify({ stack: ['attendance'], ts: Date.now() }))
    history.replaceState(null, '', location.pathname)
  }
} catch {}

// فتح إشعار: ?go=events|birthday|verse|story|lib&item=<id> بيودّي على الحاجة نفسها
const queueGo = (go, item) => {
  try {
    if (!go) return
    sessionStorage.setItem('ava_go', JSON.stringify({ go, item: item || '', ts: Date.now() }))
    window.dispatchEvent(new Event('ava-go'))
  } catch {}
}
try {
  const q = new URLSearchParams(location.search)
  if (q.get('go')) {
    queueGo(q.get('go'), q.get('item'))
    history.replaceState(history.state, '', location.pathname)
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'ava-go') queueGo(e.data.go, e.data.item) })
} catch {}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
)

try {
  const pal = localStorage.getItem('ava.pal')
  if (pal && pal !== 'lapis') document.documentElement.setAttribute('data-pal', pal)
} catch {}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  window.__avaInstall = e
  window.dispatchEvent(new Event('ava-install-ready'))
})


// اختيار ملف على الموبايل بيخلي الصفحة في الخلفية: نمنع إعادة التحميل التلقائي (تحديث النسخة) ونحفظ مكانه عشان يرجع له لو الصفحة اتحمّلت تاني
const fileInput = (e) => { const t = e.target; if (!t || !t.closest) return null; return t.matches('input[type="file"]') ? t : (t.closest('label') || {}).querySelector?.('input[type="file"]') || null }
// لقطة من الحقول المكتوبة قبل فتح اختيار الملف: لو أندرويد قفل الصفحة وهو بيختار، نرجّع الكلام المكتوب بعد التحميل
const fieldKey = (el, nth) => [el.tagName, el.type || '', el.name || el.id || el.placeholder || el.getAttribute('aria-label') || '', nth].join('|')
const scanFields = () => {
  const seen = {}
  return [...document.querySelectorAll('input,textarea,select')].filter((el) => !['file', 'password', 'hidden', 'checkbox', 'radio', 'button', 'submit'].includes(el.type)).map((el) => {
    const base = fieldKey(el, '')
    seen[base] = (seen[base] || 0) + 1
    return { el, key: fieldKey(el, seen[base]) }
  })
}
function snapDraft() {
  try {
    const f = {}
    for (const { el, key } of scanFields()) if (el.value) f[key] = el.value
    if (Object.keys(f).length) localStorage.setItem('ava_draft', JSON.stringify({ f, ts: Date.now() }))
  } catch { /* ignore */ }
}
function restoreDraft() {
  let d = null
  try { d = JSON.parse(localStorage.getItem('ava_draft') || 'null') } catch { /* ignore */ }
  if (!d || Date.now() - d.ts > 5 * 60 * 1000) { try { localStorage.removeItem('ava_draft') } catch { /* ignore */ } return }
  const done = new Set()
  let n = 0
  const iv = setInterval(() => {
    for (const { el, key } of scanFields()) {
      if (done.has(key) || d.f[key] === undefined || el.value || document.activeElement === el) continue
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
      const set = Object.getOwnPropertyDescriptor(proto, 'value').set
      set.call(el, d.f[key]); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); done.add(key)
    }
    if (++n > 24 || done.size === Object.keys(d.f).length) { clearInterval(iv); try { localStorage.removeItem('ava_draft') } catch { /* ignore */ } }
  }, 400)
}
window.addEventListener('load', () => setTimeout(restoreDraft, 1200))
document.addEventListener('click', (e) => {
  if (!fileInput(e)) return
  window.__avaHold = Date.now() + 10 * 60 * 1000
  window.__avaPick = Date.now()
  try { localStorage.setItem('ava_resume', JSON.stringify({ stack: window.__avaStack || [], mtab: window.__avaTab && window.__avaTab !== 'home' ? window.__avaTab : null, tab: (window.history.state || {}).adm || null, ts: Date.now() })) } catch { /* ignore */ }
  snapDraft()
}, true)
// بعض موبايلات الأندرويد بتبعت "رجوع" للصفحة لما شاشة اختيار الملفات تتقفل: نتجاهله لو كان لسه فاتح اختيار ملف
window.addEventListener('popstate', (e) => {
  const picking = window.__avaPick && Date.now() - window.__avaPick < 90 * 1000
  if (window.__avaSwallow > 0) { window.__avaSwallow -= 1; e.stopImmediatePropagation(); return }
  if (!picking) return
  e.stopImmediatePropagation()
  window.__avaSwallow = 1
  setTimeout(() => { window.__avaSwallow = 0 }, 800)
  window.history.go(1)
}, true)
document.addEventListener('change', (e) => { if (e.target && e.target.matches && e.target.matches('input[type="file"]')) { window.__avaPick = Date.now() - 87000; try { localStorage.removeItem('ava_resume'); localStorage.removeItem('ava_draft') } catch { /* ignore */ } } }, true)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && window.__avaPick) setTimeout(() => { window.__avaPick = 0; try { localStorage.removeItem('ava_resume') } catch { /* ignore */ } }, 4000)
})

// الكاش بيشتغل في الإنتاج بس، ومش بيأثر على التطوير
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // لو فيه نسخة جديدة: تتفعّل لوحدها والصفحة تتحمّل تاني مرة واحدة
  const hadController = !!navigator.serviceWorker.controller
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return
    // لو المستخدم بيختار ملف (أو كاتب مسودة) منعيدش تحميل الصفحة عليه
    if (window.__avaHold && window.__avaHold > Date.now()) return
    reloaded = true
    window.location.reload()
  })
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        const check = () => reg.update().catch(() => {})
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') check()
        })
        setInterval(check, 30 * 60 * 1000)
      })
      .catch(() => {})
  })
}

// نشيل الرقم/النقطة من على أيقونة التطبيق لما العضو يفتح التطبيق
const clearBadge = () => { try { if (navigator.clearAppBadge && document.visibilityState === 'visible') navigator.clearAppBadge() } catch { /* ignore */ } }
clearBadge()
document.addEventListener('visibilitychange', clearBadge)
