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
