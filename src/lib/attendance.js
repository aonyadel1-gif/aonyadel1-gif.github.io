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


// الشهر الحالي بصيغة YYYY-MM
export const cairoMonth = () => cairoToday().slice(0, 7)

// صفوف الشهر الحالي بس (لللسجل الشهري)
export function monthRows(rows = []) {
  const m = cairoMonth()
  return rows.filter((r) => String(r.event_date || '').slice(0, 7) === m)
}

// «حضور كامل»: حضر كل الاجتماعات المتتبعة (٣ على الأقل) من غير ولا غيبة
export function fullAttendance(s) {
  return !!s && s.total >= 3 && s.pres === s.total && s.missRun === 0
}

// ترتيب العضو في الحضور. الأعضاء العاديين الصلاحية عندهم على صفوفهم بس،
// فلو القراءة رجّعت صفوف عضو واحد (أو مفيش بيانات) بنرجّع null والشاشة بتخفي الكارت.
export async function attRank(myId) {
  if (!myId) return null
  try {
    const { data, error } = await supabase.from('attendance').select('member_id,status').limit(20000)
    if (error || !data) return null
    const ids = new Set(data.map((r) => r.member_id))
    if (ids.size < 3 || !ids.has(myId)) return null
    const by = {}
    data.forEach((r) => {
      if (r.status !== 'present') return
      by[r.member_id] = (by[r.member_id] || 0) + 1
    })
    const sorted = Object.entries(by).sort((a, b) => b[1] - a[1])
    const i = sorted.findIndex(([id]) => id === myId)
    if (i < 0) return null
    return { rank: i + 1, total: ids.size, pres: sorted[i][1] }
  } catch {
    return null
  }
}
