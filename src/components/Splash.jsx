import { useEffect, useState } from 'react'

// شاشة فتح قصيرة: اللوجو يطلع بهدوء أول ما التطبيق يفتح.
// مرة واحدة في الجلسة، ومش بتستنى أي بيانات — بتشيل نفسها لوحدها.
let shown = false

export default function Splash() {
  const [on, setOn] = useState(() => {
    if (shown) return false
    shown = true
    return true
  })
  useEffect(() => {
    if (!on) return
    const t = setTimeout(() => setOn(false), 1150)
    return () => clearTimeout(t)
  }, [on])
  if (!on) return null
  return (
    <div className="splash" aria-hidden="true">
      <div className="splash-inner">
        <span className="splash-ring" />
        <img className="splash-logo" src="/logo.webp" alt="" width="104" height="104" />
        <span className="splash-name">أسرة آڤا مينا</span>
      </div>
    </div>
  )
}
