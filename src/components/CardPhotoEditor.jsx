// تعديل صورة الكارت: العضو يحرّك صورته ويكبّرها جوه برواز البولارويد، ويشوف الكارت بيتغير قدامه
import { useEffect, useRef, useState } from 'react'
import { drawCard, drawWindowOnly, WINDOW_BOX, DEFAULT_FIT } from '../lib/xmasCard.js'

const clampZoom = (z) => Math.max(1, Math.min(3, z))

export default function CardPhotoEditor({ photo, name, fit, onClose, onSave }) {
  const [f, setF] = useState({ ...DEFAULT_FIT, ...(fit || {}) })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const winRef = useRef(null)
  const cardRef = useRef(null)
  const frame = useRef(0)
  const drag = useRef(null)
  const pts = useRef(new Map())
  const pinch = useRef(null)

  // كل تغيير بيرسم المعاينتين (البرواز المكبّر + الكارت نفسه)
  useEffect(() => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      if (winRef.current) drawWindowOnly(winRef.current, { photo, fit: f, width: 700 }).catch(() => {})
      if (cardRef.current) drawCard(cardRef.current, { photo, name, fit: f, width: 480 }).catch(() => {})
    })
    return () => cancelAnimationFrame(frame.current)
  }, [f, photo, name])

  // قد إيه بكسل كارت في كل بكسل شاشة، عشان السحب يبقى مضبوط
  const ratio = () => {
    const el = winRef.current
    const w = el?.getBoundingClientRect().width || 300
    return WINDOW_BOX.w / w
  }

  const down = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pts.current.size === 1) drag.current = { x: e.clientX, y: e.clientY, fit: { ...f } }
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()]
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: f.zoom }
      drag.current = null
    }
  }

  const move = (e) => {
    if (!pts.current.has(e.pointerId)) return
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    // بإصبعين: تكبير/تصغير
    if (pts.current.size === 2 && pinch.current) {
      const [a, b] = [...pts.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch.current.dist > 4) {
        const z = clampZoom((pinch.current.zoom * d) / pinch.current.dist)
        setF((v) => ({ ...v, zoom: Math.round(z * 100) / 100 }))
      }
      return
    }
    // بإصبع واحد: تحريك
    if (!drag.current) return
    const k = ratio()
    const dx = (e.clientX - drag.current.x) * k
    const dy = (e.clientY - drag.current.y) * k
    setF({ ...drag.current.fit, x: drag.current.fit.x + dx, y: drag.current.fit.y + dy })
  }

  const up = (e) => {
    pts.current.delete(e.pointerId)
    if (pts.current.size < 2) pinch.current = null
    if (pts.current.size === 0) drag.current = null
    else if (pts.current.size === 1) {
      const [p] = [...pts.current.values()]
      drag.current = { x: p.x, y: p.y, fit: { ...f } }
    }
  }

  const save = async () => {
    setBusy(true)
    setMsg('')
    try {
      await onSave({ zoom: f.zoom, x: f.x, y: f.y })
    } catch {
      setMsg('مقدرتش أحفظ التعديل — جرّب تاني')
      setBusy(false)
      return
    }
    setBusy(false)
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تعديل الصورة"
      style={{ position: 'fixed', inset: 0, zIndex: 95, background: 'rgba(8,6,4,.94)', overflowY: 'auto', padding: '14px 14px 22px' }}
    >
      <div className="stack gap10" style={{ maxWidth: 430, margin: '0 auto' }}>
        <div className="row between" style={{ alignItems: 'center' }}>
          <b style={{ color: '#f5eee2' }}>✏️ تعديل الصورة</b>
          <button type="button" className="btn btn-sm" onClick={onClose}>إغلاق</button>
        </div>

        <canvas
          ref={winRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          style={{ width: '100%', display: 'block', borderRadius: 14, touchAction: 'none', cursor: 'grab', background: '#F3E2CD' }}
        />
        <p className="small" style={{ margin: 0, color: '#cfc3ae', textAlign: 'center' }}>اسحب الصورة بإيدك تحرّكها، وبإصبعين تكبّرها وتصغّرها</p>

        <div className="row gap8" style={{ alignItems: 'center' }}>
          <span className="small" style={{ color: '#cfc3ae' }}>−</span>
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={f.zoom}
            onChange={(e) => setF((v) => ({ ...v, zoom: Number(e.target.value) }))}
            aria-label="تكبير الصورة"
            style={{ flex: 1 }}
          />
          <span className="small" style={{ color: '#cfc3ae' }}>+</span>
          <span className="small" style={{ color: '#f5eee2', minWidth: 44, textAlign: 'center' }}>{Math.round(f.zoom * 100)}%</span>
        </div>

        <div style={{ maxWidth: 220, margin: '0 auto' }}>
          <canvas ref={cardRef} style={{ width: '100%', display: 'block', borderRadius: 12 }} />
        </div>

        {msg && <p className="small" style={{ margin: 0, color: '#ffb4a8', textAlign: 'center' }} role="alert">{msg}</p>}

        <div className="row gap8" style={{ flexWrap: 'nowrap' }}>
          <button type="button" className="btn btn-p" style={{ flex: '1 1 0', width: 'auto', minWidth: 0, whiteSpace: 'nowrap' }} disabled={busy} onClick={save}>{busy ? '...' : 'حفظ'}</button>
          <button type="button" className="btn" style={{ flex: '0 0 auto', width: 'auto', whiteSpace: 'nowrap', padding: '0 18px' }} disabled={busy} onClick={() => setF({ ...DEFAULT_FIT })}>إعادة ضبط</button>
        </div>
      </div>
    </div>
  )
}
