import { useEffect, useRef } from 'react'

// زرار الرجوع في الموبايل ما بيقفلش التطبيق أبداً. دايماً فيه حاجز في تاريخ المتصفح.
// الخروج من التطبيق بيكون بزرار الهوم/الريسنتس بتاع الموبايل نفسه.
export function ensureGuard(nav) {
  if (!(window.history.state && window.history.state.guard)) {
    window.history.replaceState({ ...nav, root: true }, '')
    window.history.pushState({ ...nav, guard: true }, '')
  }
}
export function reGuard(nav) {
  window.history.pushState({ ...nav, guard: true }, '')
}

// نافذة/شاشة فرعية فوق الصفحة: الرجوع بيقفلها بدل ما يغيّر الصفحة اللي تحتها
let skip = 0
export function useBackClose(onClose) {
  const ref = useRef(onClose)
  ref.current = onClose
  useEffect(() => {
    const cur = window.history.state || {}
    window.history.pushState({ ...cur, dlg: (cur.dlg || 0) + 1 }, '')
    const depth = (cur.dlg || 0) + 1
    let closed = false
    const onPop = () => {
      if (skip > 0) return
      if ((window.history.state?.dlg || 0) < depth && !closed) {
        closed = true
        ref.current()
      }
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      if (!closed && (window.history.state?.dlg || 0) >= depth) {
        skip++
        const done = () => { window.removeEventListener('popstate', done); setTimeout(() => { skip = Math.max(0, skip - 1) }, 0) }
        window.addEventListener('popstate', done)
        window.history.back()
      }
    }
  }, [])
}
