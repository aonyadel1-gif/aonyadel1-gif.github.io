// شاشة الرقم السري: لوحة أرقام مرسومة بإيد على ورقة كولاج (مش بوكس فاضي).
// بتشتغل بإيد واحدة (اللوحة تحت في متناول الإبهام)، وبتقبل الكتابة من الكيبورد،
// وبتقراها قارئات الشاشة (زرار لكل رقم + خانة مخفية + إعلان حالة).
import { useCallback, useEffect, useRef, useState } from 'react'
import { lockLeftMs, noteFail, noteOk, triesLeft } from '../lib/pin.js'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

// ميل خفيف لكل مفتاح عشان يبان محطوط بإيد
const tilt = (i) => [-1.4, 0.9, -0.6, 1.1, -1.1, 0.7, -0.9, 1.3, -0.5][i % 9]

function Doodle() {
  return (
    <svg className="pindoodle" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M20 28v-6a12 12 0 0 1 24 0v6" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <rect x="14" y="28" width="36" height="26" rx="5" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <circle cx="32" cy="39" r="2.6" fill="currentColor" />
      <path d="M32 42v6" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  )
}

export default function PinPad({ title = 'الرقم السري', hint = '', len = 6, onOk, onCancel }) {
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useState(() => triesLeft())
  const [lockMs, setLockMs] = useState(() => lockLeftMs())
  const [shake, setShake] = useState(0)
  const [ann, setAnn] = useState('')
  const boxRef = useRef(null)

  // عداد القفل
  useEffect(() => {
    if (!lockMs) return
    const t = setInterval(() => setLockMs(lockLeftMs()), 1000)
    return () => clearInterval(t)
  }, [lockMs])

  const locked = lockMs > 0
  const leftTxt = left === 1 ? 'محاولة واحدة' : left === 2 ? 'محاولتين' : `${left} محاولات`
  const mmss = (() => {
    const s = Math.ceil(lockMs / 1000)
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  })()

  const submit = useCallback(
    async (code) => {
      setBusy(true)
      setErr('')
      try {
        const ok = await onOk(code)
        if (ok) {
          noteOk()
          setAnn('الرقم صح، جاري الفتح')
          return
        }
        const r = noteFail()
        setLeft(r.left)
        if (r.until) {
          setLockMs(r.until - Date.now())
          setErr('محاولات كتير. الرقم مقفول مؤقتاً.')
        } else {
          setErr(`الرقم مش صح. باقي لك ${r.left} محاولة.`)
        }
        setShake((n) => n + 1)
        setAnn('الرقم مش صح')
        setPin('')
      } catch {
        setErr('حصل خطأ، جرّب تاني.')
        setPin('')
      }
      setBusy(false)
    },
    [onOk],
  )

  const press = useCallback(
    (d) => {
      if (busy || locked) return
      setErr('')
      setPin((p) => {
        if (p.length >= len) return p
        const next = p + d
        setAnn(`اتكتب ${next.length} من ${len}`)
        if (next.length === len) setTimeout(() => submit(next), 120)
        return next
      })
    },
    [busy, locked, len, submit],
  )

  const back = () => {
    if (busy || locked) return
    setPin((p) => p.slice(0, -1))
    setErr('')
  }

  // كيبورد الكمبيوتر
  useEffect(() => {
    const onKey = (e) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        press(e.key)
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        back()
      } else if (e.key === 'Escape' && onCancel) {
        onCancel()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press, onCancel]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="pinwrap">
      <div className={'pincard' + (shake ? ' shake' : '')} key={shake} ref={boxRef}>
        <span className="pintape" aria-hidden="true" />
        <Doodle />
        <div className="pinhead">
          <p className="pineb">لوحة الأمين</p>
          <h2 className="pintitle">{title}</h2>
          <svg className="pinwave" viewBox="0 0 220 8" aria-hidden="true" focusable="false">
            <path d="M2 5c30-4 58 4 88 1s62-5 128-2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          {hint && <p className="pinhint">{hint}</p>}
        </div>

        <div className="pindots" role="img" aria-label={`اتكتب ${pin.length} من ${len} أرقام`}>
          {Array.from({ length: len }).map((_, i) => (
            <span key={i} className={'pindot' + (i < pin.length ? ' on' : '') + (i === pin.length && !locked ? ' cur' : '')} aria-hidden="true" />
          ))}
        </div>

        {/* خانة مخفية: للكيبورد وقارئ الشاشة والملء التلقائي */}
        <label className="pin-sr">
          <span>اكتب الرقم السري</span>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={len}
            value={pin}
            disabled={locked || busy}
            onChange={(e) => {
              const v = e.target.value.replace(/[^0-9]/g, '').slice(0, len)
              setPin(v)
              setErr('')
              if (v.length === len) setTimeout(() => submit(v), 120)
            }}
          />
        </label>

        <p className="pinlive" role="status" aria-live="polite">{ann}</p>
        {err && <p className="pinerr" role="alert">{err}</p>}
        {locked && <p className="pinlock">🔒 مقفول مؤقتاً — جرّب بعد {mmss}</p>}

        <div className="pinkeys" role="group" aria-label="لوحة الأرقام">
          {KEYS.map((k, i) => (
            <button
              key={k}
              type="button"
              className="pinkey"
              style={{ transform: `rotate(${tilt(i)}deg)` }}
              aria-label={`الرقم ${k}`}
              disabled={locked || busy}
              onClick={() => press(k)}
            >
              <span aria-hidden="true">{k}</span>
            </button>
          ))}
          <button type="button" className="pinkey fn" aria-label="امسح كل الأرقام" disabled={locked || busy || !pin.length} onClick={() => { setPin(''); setErr('') }}>
            <span aria-hidden="true">×</span>
          </button>
          <button type="button" className="pinkey" style={{ transform: 'rotate(0.6deg)' }} aria-label="الرقم 0" disabled={locked || busy} onClick={() => press('0')}>
            <span aria-hidden="true">0</span>
          </button>
          <button type="button" className="pinkey fn" aria-label="امسح آخر رقم" disabled={locked || busy || !pin.length} onClick={back}>
            <span aria-hidden="true">⌫</span>
          </button>
        </div>

        <div className="pinfoot">
          <span className="small muted">باقي {leftTxt}</span>
          {onCancel && (
            <button type="button" className="pinback" onClick={onCancel}>رجوع</button>
          )}
        </div>
      </div>
      <p className="pinfoot-note small muted">
        الرقم بيتحفظ مشفّر ومش بيظهر تاني. لو نسيته، افتح «مميزات الأسرة» من اللوحة والغيه وحدد واحد جديد.
      </p>
    </div>
  )
}
