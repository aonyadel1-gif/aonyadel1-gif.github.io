import { useEffect, useState } from 'react'

// شاشة البداية: «الظرف» بهوية الكولاج — ٥ ثواني بالظبط، مرة واحدة في الفتح البارد بس.
// ورق كريمي منقّط + قطع كولاج ← ظرف كرافت بشرايط لاصقة ← الختم بينشق وفلاش ← الغطا بيتفتح
// والكارت بيطلع ويكبر لحد ما يملأ الشاشة ← الورقة بتطلع لفوق وتكشف التطبيق.
// كل الحركة transform + opacity بس.
let shown = false

const reduced = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

export default function Splash() {
  const [on, setOn] = useState(() => {
    if (shown) return false
    shown = true
    return true
  })

  useEffect(() => {
    if (!on) return
    // ٥ ثواني بالظبط، ونسخة ساكنة عند ١٫٢ ثانية لو الجهاز طالب تقليل الحركة
    const t = setTimeout(() => setOn(false), reduced() ? 1200 : 5000)
    return () => clearTimeout(t)
  }, [on])

  if (!on) return null

  return (
    <div className="spl" aria-hidden="true">
      <div className="spl-paper">
        <span className="spl-bit spl-tape" />
        <span className="spl-bit spl-star" />
        <span className="spl-bit spl-ring" />
        <span className="spl-bit spl-strip" />

        <div className="spl-env">
          <span className="spl-body" />
          <span className="spl-flap" />
          <span className="spl-etape spl-etape-l" />
          <span className="spl-etape spl-etape-r" />
          <span className="spl-seal">
            <i className="spl-seal-a" />
            <i className="spl-seal-b" />
          </span>
        </div>

        <div className="spl-card">
          <span className="spl-frame" />
          <span className="spl-ctape" />
          <img className="spl-logo" src="/logo.webp" alt="" width="210" height="210" />
          <span className="spl-name">Ava Mina Family</span>
          <span className="spl-ar">أسرة آڤا مينا</span>
          <span className="spl-line" />
        </div>

        <span className="spl-flash" />
      </div>
    </div>
  )
}
