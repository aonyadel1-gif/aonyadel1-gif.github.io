import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/app.css'
import App from './App.jsx'
import { diag, banner, flushDiag } from './lib/diag.js'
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


// تشخيص اختيار الملفات: يكتب كل خطوة ويظهر رسالة على الشاشة لو الاختيار ما رجعش بملف
const PP = 'ava_pp'
const ppAge = () => { try { const v = +localStorage.getItem(PP); return v ? Date.now() - v : -1 } catch { return -1 } }
let lastClick = 0
let changeSeen = 0
document.addEventListener('click', (e) => {
  const fi = fileInput(e)
  if (!fi) return
  try { localStorage.setItem(PP, String(Date.now())) } catch { /* ignore */ }
  window.__avaFI = fi
  changeSeen = 0
  if (Date.now() - lastClick > 500) diag('pick_click', { acc: (fi.accept || '').slice(0, 40), mul: !!fi.multiple })
  lastClick = Date.now()
}, true)
// بعض نسخ كروم على أندرويد بتحط الملف في الحقل من غير ما تطلّع حدث change: لو رجعنا من الاختيار والحقل فيه ملف، نطلّع الحدث بنفسنا
const checkPicked = (tag) => {
  if (changeSeen) return
  const cands = [window.__avaFI, ...document.querySelectorAll('input[type="file"]')].filter(Boolean)
  const withFiles = cands.find((i) => i.files && i.files.length)
  if (withFiles) {
    changeSeen = Date.now()
    diag('synth_change', { tag, n: withFiles.files.length, att: !!withFiles.isConnected })
    try { withFiles.dispatchEvent(new Event('change', { bubbles: true })) } catch { /* ignore */ }
  }
}
const resumeChecks = (tag) => { if (ppAge() < 0) return; for (const ms of [150, 700, 1600, 3500]) setTimeout(() => checkPicked(tag + ms), ms) }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resumeChecks('vis') })
window.addEventListener('focus', () => resumeChecks('foc'))
window.addEventListener('pageshow', () => resumeChecks('ps'))
document.addEventListener('cancel', (e) => { if (e.target && e.target.matches && e.target.matches('input[type="file"]')) diag('pick_cancel', {}) }, true)
document.addEventListener('change', (e) => {
  const t = e.target
  if (!t || !t.matches || !t.matches('input[type="file"]')) return
  const fl = Array.from(t.files || []).slice(0, 5).map((f) => ({ ty: f.type || '?', sz: f.size, ex: ((f.name || '').split('.').pop() || '').slice(0, 5) }))
  changeSeen = Date.now()
  try { localStorage.removeItem(PP) } catch { /* ignore */ }
  diag('pick_change', { n: (t.files || []).length, f: fl })
}, true)
window.addEventListener('pagehide', () => { if (ppAge() >= 0) diag('pagehide_in_pick', { age: ppAge() }) })
window.addEventListener('load', () => {
  flushDiag()
  const a = ppAge()
  if (a >= 0 && a < 15 * 60 * 1000) {
    diag('reload_after_pick', { age: a })
    try { localStorage.removeItem(PP) } catch { /* ignore */ }
    banner('الصفحة اتحمّلت من جديد وإنت بتختار الملف، فالملف ما وصلش. جرّب تاني.')
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return
  setTimeout(() => {
    const a = ppAge()
    if (a >= 0 && a < 15 * 60 * 1000) {
      diag('returned_no_change', { age: a, fi: window.__avaFI ? { c: !!window.__avaFI.isConnected, n: (window.__avaFI.files || []).length } : null, all: [...document.querySelectorAll('input[type="file"]')].map((i) => (i.files || []).length) })
      try { localStorage.removeItem(PP) } catch { /* ignore */ }
      banner('رجعت من اختيار الملف بس الموبايل ما بعتش الملف للتطبيق. جرّب تختار من "الملفات" بدل المعرض، أو صوّره تاني.')
    }
  }, 2500)
})
window.addEventListener('error', (e) => { diag('js_error', { m: String(e.message || '').slice(0, 200) }); if (ppAge() >= 0 || (window.__avaPick && Date.now() - window.__avaPick < 120000)) banner('حصل خطأ: ' + String(e.message || '').slice(0, 120)) })
window.addEventListener('unhandledrejection', (e) => { diag('js_reject', { m: String((e.reason && e.reason.message) || e.reason || '').slice(0, 200) }) })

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
