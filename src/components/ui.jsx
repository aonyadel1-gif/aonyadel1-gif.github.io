import { useEffect, useState } from 'react'
import '../styles/avatar.css'

const PATHS = {
  home: 'M3.4 10.6 12 3.4l8.6 7.2M5.6 9.9V20a1.2 1.2 0 0 0 1.2 1.2h10.4A1.2 1.2 0 0 0 18.4 20V9.9M9.6 21.2v-4.6a2.4 2.4 0 0 1 4.8 0v4.6',
  quiz: 'M7.2 3.4h9.6a2 2 0 0 1 2 2v13.2a2 2 0 0 1-2 2H7.2a2 2 0 0 1-2-2V5.4a2 2 0 0 1 2-2zM9.8 9.1a2.3 2.3 0 1 1 3.1 2.2c-.6.25-1 .85-1 1.5v.4M12 16.3h.01',
  join: 'M9.6 11.4a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3.4 20.6a6.2 6.2 0 0 1 12.4 0M18.4 8v5.4M21.1 10.7h-5.4',
  book: 'M6 3h11a2 2 0 0 1 2 2v16H8a2 2 0 0 1-2-2zM6 17h13M9 7h6',
  library: 'M12 6.6C10.3 5 7.9 4.4 5.4 4.4H3.8v13.4h1.6c2.5 0 4.9.6 6.6 2.2 1.7-1.6 4.1-2.2 6.6-2.2h1.6V4.4h-1.6c-2.5 0-4.9.6-6.6 2.2zM12 6.6v13.4',
  archive: 'M3.6 5.2h16.8v4.2H3.6zM5.4 9.4v9.4a1.6 1.6 0 0 0 1.6 1.6h10a1.6 1.6 0 0 0 1.6-1.6V9.4M12 12.6v2.6',
  more: 'M6.2 12a.9.9 0 1 0 1.8 0 .9.9 0 0 0-1.8 0zM11.1 12a.9.9 0 1 0 1.8 0 .9.9 0 0 0-1.8 0zM16 12a.9.9 0 1 0 1.8 0 .9.9 0 0 0-1.8 0z',
  back: 'M9 6l6 6-6 6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5',
  share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13',
  copy: 'M9 9h11v11H9zM5 15V5a2 2 0 0 1 2-2h10',
  lock: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  calendar: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3a4 4 0 0 1 0 8M22 21a7 7 0 0 0-5-6.7',
  prayerbox: 'M4 4h16v12H9l-5 4zM12 7v6M9.5 9.5h5',
  pray: 'M12 3v4M8 9l4-2 4 2M7 21v-6a5 5 0 0 1 10 0v6M4 21h16',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  cake: 'M4 21h16M5 21v-8h14v8M5 13a2 2 0 0 1 0-4M12 9V5M9 9a3 3 0 0 1 6 0',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  wifi: 'M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M3 3l18 18',
  check: 'M5 12l4 4 9-9',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  question: 'M9 9a3 3 0 1 1 4 2.8c-.7.3-1 1-1 1.7V15M12 19h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  play: 'M8 5v14l11-7z',
  pause: 'M8 5v14M16 5v14',
  audio: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  down: 'M6 9l6 6 6-6',
}

export function Icon({ name, size, className = '', ...rest }) {
  return (
    <svg
      className={`ic ${size === 'sm' ? 'sm' : ''} ${className}`}
      viewBox="0 0 24 24"
      aria-hidden="true"
      {...rest}
    >
      <path d={PATHS[name] || ''} />
    </svg>
  )
}

// عدّاد رقمي: الرقم بيطلع من صفر للقيمة بهدوء، ولو الحركة مش متاحة بيفضل الرقم الصح ظاهر
const counted = new Set()
export function CountUp({ to = 0, k = 'n', ms = 650, fmt = (v) => v, className = '' }) {
  const target = Number(to) || 0
  const [v, setV] = useState(target)
  useEffect(() => {
    if (!target || counted.has(k)) { setV(target); return }
    counted.add(k)
    let reduce = false
    try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches } catch { /* ignore */ }
    if (reduce) { setV(target); return }
    let raf
    let t0 = 0
    const step = (t) => {
      if (!t0) t0 = t
      const p = Math.min(1, (t - t0) / ms)
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    // شبكة أمان: لو الحركة اتوقفت لأي سبب، الرقم يوصل لقيمته الصح
    const guard = setTimeout(() => setV(target), ms + 250)
    return () => { cancelAnimationFrame(raf); clearTimeout(guard) }
  }, [target, k, ms])
  return <span className={className}>{fmt(v)}</span>
}

export function Logo({ size = 44, float = false, ring = false, className = '' }) {
  return (
    <span className={`logo-wrap ${className}`} style={{ width: size, height: size }}>
      {ring && <span className="logo-ring" />}
      <img
        src="/logo.webp"
        decoding="async"
        alt=""
        width={size}
        height={size}
        className={`logo-img ${float ? 'logo-float' : ''}`}
        style={{ width: size, height: size }}
      />
    </span>
  )
}

// صورة العضو بإطار ذهبي متحرك. لو مفيش صورة بنعرض أول حرف من الاسم.
export function Avatar({ src, name = '', size = 56 }) {
  const initial = name.trim().charAt(0) || '؟'
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      <span className="avatar-ring" aria-hidden="true" />
      <span className="avatar-in">
        {src ? <img src={src} alt={name} /> : <span aria-hidden="true">{initial}</span>}
      </span>
    </span>
  )
}

export function Top({ left, right, title, eyebrow, children }) {
  return (
    <header className="row between" style={{ padding: '18px 22px 12px', gap: 12 }}>
      <div className="row gap12" style={{ minWidth: 0 }}>{left}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        {title && <h1 className="title">{title}</h1>}
        {children}
      </div>
      <div className="row gap8">{right}</div>
    </header>
  )
}

export function BackBtn({ onClick, label }) {
  return (
    <button type="button" className="ibtn" onClick={onClick} aria-label={label}>
      <span className="dir-flip"><Icon name="back" /></span>
    </button>
  )
}

export function Skeleton({ rows = 2 }) {
  return (
    <div className="stack gap12" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className={`card row gap12 reveal d${i + 1}`} style={{ padding: 14 }}>
          <div className="sk" style={{ width: 56, height: 56, borderRadius: 18, flex: 'none' }} />
          <div style={{ flex: 1 }}>
            <div className="sk" style={{ height: 14, width: '70%', marginBottom: 8 }} />
            <div className="sk" style={{ height: 12, width: '45%' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ icon = 'calendar', text }) {
  return (
    <div className="card empty reveal">
      <div className="empty-ico">
        <Icon name={icon} />
      </div>
      <p className="muted" style={{ margin: 0 }}>{text}</p>
    </div>
  )
}

export function ErrorState({ text, onRetry, retryLabel }) {
  return (
    <div className="card row gap12 reveal" style={{ borderColor: 'var(--danger)', padding: 16 }}>
      <Icon name="alert" style={{ color: 'var(--danger)' }} />
      <div style={{ flex: 1 }}>
        <p className="h3" style={{ margin: 0 }}>{text}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-p btn-sm" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  )
}

export function Toast({ text, onDone }) {
  useEffect(() => {
    const id = setTimeout(onDone, 2200)
    return () => clearTimeout(id)
  }, [onDone])
  return (
    <div className="toast" role="status">
      {text}
    </div>
  )
}

// هوك بيتابع الاتصال، عشان لو النت قطع نعرض رسالة أوفلاين
export function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}
