import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { useCdOn } from '../lib/countdowns.js'

// يفهم: 18:00 / 6:30 م / ٦ مساءً / 6 PM / ٠٦:٣٠ ص / الساعة ٧ (مفيش ص/م = زي ما هو)
export function parseTime(str) {
  if (!str) return null
  let s = String(str).replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 1776)
  const m = /(\d{1,2})(?:\s*[:.٫]\s*(\d{2}))?/.exec(s)
  if (!m) return null
  let h = +m[1]
  const mn = m[2] ? +m[2] : 0
  if (h > 24 || mn > 59) return null
  const pm = /(م|مساء|مساءً|عصر|ليل|pm|p\.m)/i.test(s.replace(m[0], ''))
  const am = /(ص|صباح|صباحاً|صباحًا|فجر|am|a\.m)/i.test(s.replace(m[0], ''))
  if (pm && h < 12) h += 12
  if (am && h === 12) h = 0
  if (h === 24) h = 0
  return { h, m: mn }
}
export function toHHMM(str) {
  const t = parseTime(str)
  return t ? String(t.h).padStart(2, '0') + ':' + String(t.m).padStart(2, '0') : ''
}

// وقت بدء الفعالية بتوقيت القاهرة (بيراعي التوقيت الصيفي)
export function startsAtOf(date, time) {
  if (!date) return null
  const tm = parseTime(time)
  const m = !!tm
  const [y, mo, d] = String(date).slice(0, 10).split('-').map(Number)
  if (!y) return null
  const hh = m ? tm.h : 0
  const mm = m ? tm.m : 0
  const guess = Date.UTC(y, mo - 1, d, hh, mm)
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(guess))
  const g = (k) => +parts.find((x) => x.type === k).value
  const asCairo = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'))
  return { ts: guess - (asCairo - guess), hasTime: !!m }
}

export function countdownText(start, now, lang) {
  if (!start) return ''
  const diff = start.ts - now
  const ar = lang !== 'en'
  if (diff <= 0) return start.hasTime ? (diff > -3 * 3600e3 ? (ar ? 'بدأت الآن' : 'Started') : '') : ''
  const mins = Math.floor(diff / 60000)
  const days = Math.floor(mins / 1440)
  const hrs = Math.floor((mins % 1440) / 60)
  const mn = mins % 60
  if (!start.hasTime) {
    if (days <= 0) return ar ? 'اليوم' : 'Today'
    return ar ? `باقي ${days} يوم` : `${days}d left`
  }
  if (days > 0) return ar ? `باقي ${days} يوم و${hrs} ساعة` : `${days}d ${hrs}h left`
  if (hrs > 0) return ar ? `باقي ${hrs} ساعة و${mn} دقيقة` : `${hrs}h ${mn}m left`
  return ar ? `باقي ${mn} دقيقة` : `${mn}m left`
}

export function BigCountdown({ date, time, title }) {
  const { lang } = useStore()
  const on = useCdOn('meeting_home')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(i)
  }, [])
  const st = startsAtOf(date, time)
  if (!st || !on) return null
  const ar = lang !== 'en'
  const diff = st.ts - now
  if (diff <= 0) {
    const msg = st.hasTime ? (ar ? 'بدأت الآن' : 'Started') : (ar ? 'النهاردة' : 'Today')
    return (
      <div className="card" style={{ padding: 16 }}>
        <p className="small muted" style={{ margin: 0 }}>⏳ <b style={{ color: 'var(--gold-text)' }}>{title}</b></p>
        <p className="h3" style={{ margin: '6px 0 0', color: 'var(--gold-text)' }}>{msg} 🎉</p>
      </div>
    )
  }
  const days = Math.floor(diff / 864e5), hrs = Math.floor((diff % 864e5) / 36e5), mn = Math.floor((diff % 36e5) / 6e4), sc = Math.floor((diff % 6e4) / 1e3)
  const box = (n, l) => (
    <div style={{ flex: 1, textAlign: 'center', background: 'rgba(255,255,255,.06)', borderRadius: 12, padding: '10px 4px' }}>
      <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--gold-text)', fontVariantNumeric: 'tabular-nums' }}>{String(n).padStart(2, '0')}</div>
      <div className="small muted">{l}</div>
    </div>
  )
  return (
    <div className="card" style={{ padding: 16 }}>
      <p className="small muted" style={{ margin: 0 }}>⏳ {ar ? 'العد التنازلي لـ' : 'Countdown to'} <b style={{ color: 'var(--gold-text)' }}>{title}</b></p>
      <div className="row gap12" style={{ marginTop: 10, direction: 'ltr' }}>
        {box(days, ar ? 'يوم' : 'days')}{box(hrs, ar ? 'ساعة' : 'hrs')}{box(mn, ar ? 'دقيقة' : 'min')}{box(sc, ar ? 'ثانية' : 'sec')}
      </div>
      {!st.hasTime && <p className="small muted" style={{ margin: '8px 0 0' }}>{ar ? 'العد لبداية اليوم (الميعاد مش محدد)' : 'Counting to start of day (no time set)'}</p>}
    </div>
  )
}

export default function Countdown({ date, time }) {
  const { lang } = useStore()
  const on = useCdOn('events')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(i)
  }, [])
  const txt = countdownText(startsAtOf(date, time), now, lang)
  if (!txt || !on) return null
  return <p className="small" style={{ margin: '6px 0 0', color: 'var(--gold-text)', fontWeight: 700 }}>⏳ {txt}</p>
}

// عداد عام لأي موعد (ISO أو ms) بتحكم من لوحة الأمين: <Cd to={...} k="competitions" pre="تقفل بعد" />
export function Cd({ to, k, pre = '', style }) {
  const on = useCdOn(k || 'events')
  const [now, setNow] = useState(() => Date.now())
  const ts = typeof to === 'number' ? to : to ? new Date(to).getTime() : NaN
  const near = ts - now < 3600e3
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), near ? 1000 : 15000)
    return () => clearInterval(i)
  }, [near])
  if (!on || !ts || isNaN(ts)) return null
  const diff = ts - now
  if (diff <= 0) return null
  const d = Math.floor(diff / 864e5), h = Math.floor((diff % 864e5) / 36e5), m = Math.floor((diff % 36e5) / 6e4), sc = Math.floor((diff % 6e4) / 1e3)
  const txt = d > 0 ? `${d} يوم و${h} ساعة` : h > 0 ? `${h} ساعة و${m} دقيقة` : `${m}:${String(sc).padStart(2, '0')} دقيقة`
  return <span className="small" style={{ color: 'var(--gold-text)', fontWeight: 700, ...style }}>⏳ {pre} {txt}</span>
}
