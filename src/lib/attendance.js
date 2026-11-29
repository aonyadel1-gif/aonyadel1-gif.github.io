import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
export const cairoToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
// rows: [{event_date, status}] من الأحدث للأقدم. excused بيتتخطى
export function attStats(rows) {
  const today = cairoToday()
  const done = rows.filter((r) => r.event_date < today || r.status)
  const ex = done.filter((r) => r.status === 'excused').length
  const pres = done.filter((r) => r.status === 'present').length
  const total = done.length - ex
  const pct = total > 0 ? Math.round((pres / total) * 100) : 0
  let streak = 0
  for (const r of done) {
    if (r.status === 'excused') continue
    if (r.status === 'present') streak++
    else break
  }
  let missRun = 0
  for (const r of done) {
    if (r.status === 'excused') continue
    if (r.status === 'present') break
    missRun++
  }
  return { total, pres, pct, streak, missRun, missed: total - pres }
}
export function attBadges(s) {
  const b = []
  if (s.total >= 4 && s.pct >= 80) b.push(['🏅', 'مواظب', 'حضورك 80% أو أكتر'])
  if (s.total >= 4 && s.pct >= 95) b.push(['🌟', 'نجم الحضور', 'حضورك 95% أو أكتر'])
  if (s.streak >= 3) b.push(['🔥', `${s.streak} مرات ورا بعض`, 'حضور متواصل'])
  if (s.total >= 10 && s.pres >= 10) b.push(['🎖️', '10 حضور', 'حضرت 10 مرات أو أكتر'])
  return b
}

export function useAttendance() {
  const [events, setEvents] = useState([])
  const [cfg, setCfg] = useState({})
  const [att, setAtt] = useState([])
  const [loading, setLoading] = useState(true)
  const reload = useCallback(async () => {
    const e = await supabase.from('events').select('id,title,kind,event_date').order('event_date', { ascending: false }).limit(300)
    const c = await supabase.from('attendance_cfg').select('*')
    const a = await supabase.from('attendance').select('event_id,member_id,status,method,at').limit(20000)
    setEvents(e.data || [])
    const o = {}
    ;(c.data || []).forEach((x) => { o[x.event_id] = x })
    setCfg(o)
    setAtt(a.data || [])
    setLoading(false)
  }, [])
  useEffect(() => { reload() }, [reload])
  return { events, cfg, att, loading, reload }
}

// لكل عضو: صفوف الأحداث المتتبعة (الأحدث أولاً) بحالته
export function memberRows(events, cfg, att, id) {
  const m = {}
  att.forEach((a) => { if (a.member_id === id) m[a.event_id] = a.status })
  return events.filter((e) => cfg[e.id] && e.event_date <= cairoToday()).map((e) => ({ event_date: e.event_date, status: m[e.id] || null }))
}

