import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'

// وقت بدء الفعالية بتوقيت القاهرة (بيراعي التوقيت الصيفي)
export function startsAtOf(date, time) {
  if (!date) return null
  const m = /^(\d{1,2}):(\d{2})/.exec(time || '')
  const [y, mo, d] = String(date).slice(0, 10).split('-').map(Number)
  if (!y) return null
  const hh = m ? +m[1] : 0
  const mm = m ? +m[2] : 0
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
    if (days <= 0) return ar ? 'النهارده' : 'Today'
    return ar ? `باقي ${days} يوم` : `${days}d left`
  }
  if (days > 0) return ar ? `باقي ${days} يوم و${hrs} ساعة` : `${days}d ${hrs}h left`
  if (hrs > 0) return ar ? `باقي ${hrs} ساعة و${mn} دقيقة` : `${hrs}h ${mn}m left`
  return ar ? `باقي ${mn} دقيقة` : `${mn}m left`
}

export default function Countdown({ date, time }) {
  const { lang } = useStore()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(i)
  }, [])
  const txt = countdownText(startsAtOf(date, time), now, lang)
  if (!txt) return null
  return <p className="small" style={{ margin: '6px 0 0', color: 'var(--gold-text)', fontWeight: 700 }}>⏳ {txt}</p>
}
