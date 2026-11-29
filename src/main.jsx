import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/app.css'
import App from './App.jsx'
import { StoreProvider } from './lib/store.jsx'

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
document.addEventListener('click', (e) => {
  if (!fileInput(e)) return
  window.__avaHold = Date.now() + 10 * 60 * 1000
  try { localStorage.setItem('ava_resume', JSON.stringify({ stack: window.__avaStack || [], ts: Date.now() })) } catch { /* ignore */ }
}, true)
document.addEventListener('change', (e) => { if (e.target && e.target.matches && e.target.matches('input[type="file"]')) { try { localStorage.removeItem('ava_resume') } catch { /* ignore */ } } }, true)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(() => { try { localStorage.removeItem('ava_resume') } catch { /* ignore */ } }, 4000)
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
