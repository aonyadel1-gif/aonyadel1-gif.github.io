import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/app.css'
import './styles/polish.css'
import './styles/collage.css'
import './styles/cards.css'
import './styles/welcome.css'
import './styles/splash.css'
import App from './App.jsx'
import Splash from './components/Splash.jsx'
import { diag, banner, flushDiag } from './lib/diag.js'
import { StoreProvider } from './lib/store.jsx'
import { drainHeard } from './lib/pushRead.js'


// خطوط الإنجليزي (Cormorant + Inter) بتتحمّل بس لما اللغة إنجليزي، عشان العربي ما ينزّلش ملفات مش محتاجها
try {
  if (localStorage.getItem('ava.lang') === 'en' && !document.getElementById('ava-latin-fonts')) {
    const l = document.createElement('link')
    l.id = 'ava-latin-fonts'
    l.rel = 'stylesheet'
    l.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Inter:wght@400;600;700&display=swap'
    document.head.appendChild(l)
  }
} catch {}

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
  if (q.get('go') === 'install') { location.replace('/install.html') }
  else if (q.get('go')) {
    queueGo(q.get('go'), q.get('item'))
    history.replaceState(history.state, '', location.pathname)
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'ava-go') queueGo(e.data.go, e.data.item) })
} catch {}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <Splash />
      <App />
    </StoreProvider>
  </StrictMode>,
)

// أول فريم من شاشة البداية (المضمّن في index.html): بيفضل فوق كل حاجة لحد ما ستايل التطبيق يتطبق،
// عشان ما يبانش أي لحظة بتنسيق مكسور، وبعدها بيشيل نفسه ويبان سبلاش React اللي بيبدأ من نفس الشكل.
function dropBootFrame() {
  try { document.getElementById('boot-splash')?.remove() } catch { /* ignore */ }
}
;(() => {
  const link = [...document.querySelectorAll('link[rel="preload"][as="style"]')].find((l) => (l.getAttribute('href') || '').startsWith('/assets/'))
  if (!link || link.getAttribute('rel') === 'stylesheet') { requestAnimationFrame(dropBootFrame); return }
  let done = false
  const once = () => { if (done) return; done = true; requestAnimationFrame(dropBootFrame) }
  link.addEventListener('load', () => setTimeout(once, 0), { once: true })
  link.addEventListener('error', once, { once: true })
  setTimeout(once, 2500) // لو الستايل اتأخر أوي، منسيبش الشاشة عالقة
})()

// «سمعت» من إشعار الموبايل: الإشعار بيتشال من الشريط من غير فتح التطبيق،
// والقراءة بتتسجل هنا أول ما التطبيق يتفتح (الطابور اللي الـ service worker بيكتبه).
if ('serviceWorker' in navigator && typeof caches !== 'undefined') {
  navigator.serviceWorker.ready.then(() => drainHeard()).catch(() => {})
}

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
  if (ppAge() >= 0 || window.__avaPick) diag('popstate_in_pick', { st: JSON.stringify(e.state || {}).slice(0, 120) })
  const picking = window.__avaPick && Date.now() - window.__avaPick < 90 * 1000
  if (window.__avaSwallow > 0) { window.__avaSwallow -= 1; e.stopImmediatePropagation(); return }
  if (!picking) return
  e.stopImmediatePropagation()
  window.__avaSwallow = 1
  setTimeout(() => { window.__avaSwallow = 0 }, 800)
  window.history.go(1)
}, true)
document.addEventListener('change', (e) => { if (e.target && e.target.matches && e.target.matches('input[type="file"]')) { if (e.target.dataset.avaProxy) return; window.__avaPick = Date.now() - 55000; try { localStorage.removeItem('ava_resume'); localStorage.removeItem('ava_draft') } catch { /* ignore */ } } }, true)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && window.__avaPick) setTimeout(() => { window.__avaPick = 0; try { localStorage.removeItem('ava_resume') } catch { /* ignore */ } }, 36000)
})


// تشخيص اختيار الملفات: يكتب كل خطوة ويظهر رسالة على الشاشة لو الاختيار ما رجعش بملف
const PP = 'ava_pp'
const ppAge = () => { try { const v = +localStorage.getItem(PP); return v ? Date.now() - v : -1 } catch { return -1 } }
let changeSeen = 0
// الاختيار بيتم من حقل ملف ثابت برا شجرة React: لو الشاشة اتعمل لها إعادة بناء والموبايل مشغول بالاختيار، الملف مايضيعش.
// بعد الاختيار نسلّم الملف للحقل اللي ظاهر دلوقتي (نفس النوع) ونطلّع حدث change عليه.
let pxEl = null
const sameKind = (i, sig) => (i.accept || '') === sig.accept && !!i.multiple === sig.multiple
const findTarget = (sig, orig) => {
  if (orig && orig.isConnected) return orig
  const l = [...document.querySelectorAll('input[type="file"]')].filter((i) => !i.dataset.avaProxy && sameKind(i, sig))
  return l.find((i) => (i.closest('label') || {}).textContent === sig.text) || l[0] || null
}

// نخزّن الملف المختار في IndexedDB عشان لو الصفحة اتقفلت أو الموبايل قتل التطبيق نرجّعه ونسلّمه للشاشة أول ما تفتح
const idb = (mode, fn) => new Promise((res) => {
  try {
    const r = indexedDB.open('ava_pick', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('p')
    r.onsuccess = () => { try { const tx = r.result.transaction('p', mode); const rq = fn(tx.objectStore('p')); tx.oncomplete = () => res(rq && rq.result); tx.onerror = () => res(null) } catch { res(null) } }
    r.onerror = () => res(null)
  } catch { res(null) }
})
const lateDeliver = (dt, sig, why) => {
  const t0 = Date.now()
  let iv = 0
  const stop = () => { mo.disconnect(); clearInterval(iv) }
  const tryIt = () => {
    if (Date.now() - t0 > 5 * 60 * 1000) { stop(); return }
    const t = findTarget(sig, null)
    if (!t) return
    stop()
    try { t.files = dt.files; t.dispatchEvent(new Event('change', { bubbles: true })); diag('proxy_late_delivered', { n: dt.files.length, s: Math.round((Date.now() - t0) / 1000), why }); idb('readwrite', (st) => st.delete('cur')) } catch (er) { diag('proxy_fail', { m: String(er && er.message).slice(0, 100) }) }
  }
  const mo = new MutationObserver(tryIt)
  mo.observe(document.body, { childList: true, subtree: true })
  iv = setInterval(tryIt, 1000)
}
window.addEventListener('load', () => {
  idb('readonly', (st) => st.get('cur')).then((d) => {
    if (!d || !d.files || !d.files.length || Date.now() - d.ts > 10 * 60 * 1000) return
    diag('pick_restore', { n: d.files.length, age: Date.now() - d.ts })
    const dt = new DataTransfer()
    d.files.forEach((f) => dt.items.add(f))
    banner('الصفحة اتقفلت وإنت بتختار الملف. رجّعنا الملف: افتح صفحة الرفع وهيتحط لوحده.')
    lateDeliver(dt, d.sig, 'boot')
  })
})
const deliver = (px, sig, orig) => {
  if (px.dataset.done || !px.files || !px.files.length) return
  px.dataset.done = '1'
  const dt = new DataTransfer()
  Array.from(px.files).forEach((f) => dt.items.add(f))
  idb('readwrite', (st) => st.put({ files: Array.from(px.files), sig, ts: Date.now() }, 'cur'))
  let tries = 0
  const go = () => {
    const t = findTarget(sig, orig)
    if (t) {
      try { t.files = dt.files; t.dispatchEvent(new Event('change', { bubbles: true })); diag('proxy_delivered', { n: dt.files.length, tries, same: t === orig }); idb('readwrite', (st) => st.delete('cur')) } catch (er) { diag('proxy_fail', { m: String(er && er.message).slice(0, 100) }) }
      return
    }
    if (++tries < 20) return void setTimeout(go, 300)
    let scr = ''
    try { scr = ((document.querySelector('h1,h2,h3') || {}).textContent || '').slice(0, 40) + ' | ' + (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 80) + ' | stack=' + JSON.stringify(window.__avaStack || []).slice(0, 60) } catch { /* ignore */ }
    diag('proxy_no_target', { n: dt.files.length, scr })
    banner('الملف محفوظ. افتح صفحة التدريب (أو المهمة) تاني وهيتحط لوحده خلال 5 دقايق.')
    lateDeliver(dt, sig, 'live')
    return
  }
  go()
}
let lastClick = 0
document.addEventListener('click', (e) => {
  const fi = fileInput(e)
  if (!fi || fi.dataset.avaProxy) return
  try { localStorage.setItem(PP, String(Date.now())) } catch { /* ignore */ }
  window.__avaFI = fi
  changeSeen = 0
  if (Date.now() - lastClick > 500) diag('pick_click', { acc: (fi.accept || '').slice(0, 40), mul: !!fi.multiple, proxy: 1 })
  lastClick = Date.now()
  try {
    e.preventDefault()
    if (pxEl) pxEl.remove()
    const sig = { accept: fi.accept || '', multiple: !!fi.multiple, text: (fi.closest('label') || {}).textContent }
    const px = document.createElement('input')
    px.type = 'file'
    px.accept = sig.accept
    px.multiple = sig.multiple
    px.dataset.avaProxy = '1'
    px.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0'
    px.addEventListener('change', () => deliver(px, sig, fi))
    document.body.appendChild(px)
    pxEl = px
    window.__avaPXdeliver = () => deliver(px, sig, fi)
    px.click()
  } catch (er) { diag('proxy_error', { m: String(er && er.message).slice(0, 100) }) }
}, true)
// بعض نسخ كروم على أندرويد بتحط الملف في الحقل من غير ما تطلّع حدث change: نتأكد بعد الرجوع
const checkPicked = () => { if (window.__avaPXdeliver) window.__avaPXdeliver() }
const resumeChecks = (tag) => { if (ppAge() < 0) return; for (const ms of [150, 700, 1600, 3500]) setTimeout(() => { try { checkPicked(tag + ms) } catch { /* ignore */ } }, ms) }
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
      diag('returned_no_change', { age: a, fi: window.__avaFI ? { c: !!window.__avaFI.isConnected } : null, all: [...document.querySelectorAll('input[type="file"]')].map((i) => (i.files || []).length) })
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
  // لو التطبيق فتح من كاش قديم (نت بطيء): نقارن النسخة اللي شغالة بالنسخة اللي على السيرفر ونحمّل تاني مرة واحدة
  const bootBundle = (() => {
    try {
      const u = [...document.querySelectorAll('script[type="module"]')].map((x) => x.src).find((x) => /\/assets\/index-/.test(x))
      return u ? new URL(u).pathname : ''
    } catch { return '' }
  })()
  const busyNow = () => {
    try {
      if (window.__avaPick || (window.__avaHold && window.__avaHold > Date.now())) return true
      return !!localStorage.getItem('ava_draft')
    } catch { return false }
  }
  const checkFresh = () => {
    if (!bootBundle || busyNow()) return
    try { if (Date.now() - Number(sessionStorage.getItem('ava_fresh') || 0) < 60000) return } catch { /* ignore */ }
    fetch('/index.html?ts=' + Date.now(), { cache: 'no-store' })
      .then((r) => r.text())
      .then((t) => {
        const m = t.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/)
        if (!m || m[0] === bootBundle) return
        try { sessionStorage.setItem('ava_fresh', String(Date.now())) } catch { /* ignore */ }
        diag('stale_bundle_reload', { was: bootBundle, now: m[0] })
        window.location.reload()
      })
      .catch(() => {})
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkFresh() })
  window.addEventListener('load', () => setTimeout(checkFresh, 3000))
}

// نشيل الرقم/النقطة من على أيقونة التطبيق لما العضو يفتح التطبيق
const clearBadge = () => { try { if (navigator.clearAppBadge && document.visibilityState === 'visible') navigator.clearAppBadge() } catch { /* ignore */ } }
clearBadge()
document.addEventListener('visibilitychange', clearBadge)

// بعد كل تحديث: لو ملف شاشة قديم اتمسح من السيرفر، نعمل تحميل واحد جديد بدل ما الصفحة تفضل فاضية
window.addEventListener('vite:preloadError', (e) => {
  try { if (Date.now() - Number(sessionStorage.getItem('ava_pl') || 0) < 60000) return; sessionStorage.setItem('ava_pl', String(Date.now())) } catch { /* ignore */ }
  e.preventDefault(); diag('preload_error_reload', {}); window.location.reload()
})
