import { useEffect, useState } from 'react'

// شاشة البداية: أوفرلاي فوق التطبيق، بيقفل لوحده عند ٥ ثواني بالظبط مهما كان التطبيق جاهز أو لأ،
// ومش بيستنى أي بيانات — التحميل بيمشي تحته بالتوازي.
// بتظهر مرة واحدة في الفتح البارد بس (مش مع التنقل جوه التطبيق ولا لما التطبيق يرجع من الخلفية).
let shown = false

const SPARKS = [
  [30, 11], [63, 7], [75, 19], [23, 25], [82, 32], [17, 41], [67, 45], [45, 4],
]
const DUST = [
  [22, 57], [71, 61], [37, 69], [59, 76], [27, 83], [77, 87],
]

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
    <div className="sp" aria-hidden="true">
      <div className="sp-stage">
        <span className="sp-col" />
        <span className="sp-pt" />

        <div className="sp-core">
          <span className="sp-halo" />
          <span className="sp-wave" />
          <span className="sp-wave sp-wave2" />
          <span className="sp-ring2" />
          <span className="sp-ring" />
          <span className="sp-rays">
            {Array.from({ length: 12 }).map((_, i) => (
              <i key={i} style={{ '--i': i }} />
            ))}
          </span>
          <span className="sp-logo">
            <img src="/logo.webp" alt="" width="96" height="96" />
            <span className="sp-shine" />
          </span>
          <span className="sp-name">أسرة آڤا مينا</span>
          <span className="sp-line" />
        </div>

        <div className="sp-sparks">
          {SPARKS.map(([x, y], i) => (
            <i key={i} style={{ left: `${x}%`, top: `${y}%`, '--i': i }} />
          ))}
        </div>
        <div className="sp-dust">
          {DUST.map(([x, y], i) => (
            <i key={i} style={{ left: `${x}%`, top: `${y}%`, '--i': i }} />
          ))}
        </div>
      </div>

      <div className="sp-fill" />
      <div className="sp-flood" />
    </div>
  )
}
