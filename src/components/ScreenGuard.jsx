import { useEffect, useState } from 'react'

// حماية بسيطة: لو اتضغط PrintScreen بنغطي الشاشة بكلمة "ممنوع" ونمسح الحافظة.
// (مفيش متصفح يقدر يمنع لقطة الشاشة تماماً، دي مجرد رادع.)
export default function ScreenGuard() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let timer
    const hit = (e) => {
      if (e.key !== 'PrintScreen' && e.code !== 'PrintScreen') return
      setOn(true)
      try { navigator.clipboard?.writeText('') } catch { /* ignore */ }
      clearTimeout(timer)
      timer = setTimeout(() => setOn(false), 2500)
    }
    window.addEventListener('keydown', hit)
    window.addEventListener('keyup', hit)
    return () => {
      window.removeEventListener('keydown', hit)
      window.removeEventListener('keyup', hit)
      clearTimeout(timer)
    }
  }, [])
  if (!on) return null
  return (
    <div role="alert" style={{ position: 'fixed', inset: 0, zIndex: 99999, background: '#111', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 40, fontWeight: 700 }}>
      ممنوع
    </div>
  )
}
