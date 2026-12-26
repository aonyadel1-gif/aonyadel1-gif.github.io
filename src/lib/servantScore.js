// نقاط الخدام: نسبة افتقاد مخدومينهم + حضور مخدومينهم في الاجتماعات + التزامهم بتاسكاتهم.
// الحساب كله على الجهاز من جداول موجودة أصلاً (follow_state / notes / attendance / servant_tasks)
// فمفيش أي تغيير في قاعدة البيانات.
import { attStats, memberRows, cairoToday } from './attendance.js'
import { lastNotes, DAY_MS } from './follow.js'

export const DEF_W = { fu: 40, att: 40, task: 20 }

// اجتماعات الشهر المتتبعة + حضور الأسرة فيها
export function monthAtt(ad, members = [], month = cairoToday().slice(0, 7)) {
  if (!ad) return { pres: 0, total: 0, meetings: 0, pct: 0 }
  const today = cairoToday()
  const meetings = (ad.events || []).filter((e) => ad.cfg?.[e.id] && String(e.event_date || '').slice(0, 7) === month && String(e.event_date || '') <= today).length
  let pres = 0
  let total = 0
  members.forEach((m) => {
    memberRows(ad.events, ad.cfg, ad.att, m.id).forEach((r) => {
      if (String(r.event_date || '').slice(0, 7) !== month) return
      if (r.status === 'excused' || !r.status) return
      total++
      if (r.status === 'present') pres++
    })
  })
  return { pres, total, meetings, pct: total ? Math.round((100 * pres) / total) : 0 }
}

export function scoreServants({
  members = [],
  st = {},
  notes = [],
  ad = null,
  staff = [],
  tasks = [],
  subs = [],
  subsOk = false,
  weights = DEF_W,
  days = 30,
  now = Date.now(),
}) {
  const since = now - days * DAY_MS
  const last = lastNotes(notes)
  const by = {}
  const get = (e) => by[e] || (by[e] = { email: e, members: 0, contacted: 0, pres: 0, total: 0 })
  members.forEach((m) => {
    const e = String(st[m.id]?.assigned_email || '').toLowerCase()
    if (!e) return
    const r = get(e)
    r.members++
    const t = last[m.id]
    if (t && t >= since) r.contacted++
    if (ad) {
      const s = attStats(memberRows(ad.events, ad.cfg, ad.att, m.id))
      r.pres += s.pres
      r.total += s.total
    }
  })
  const taskTotal = (tasks || []).length
  const doneBy = {}
  ;(subs || []).forEach((s) => {
    const e = String(s.email || '').toLowerCase()
    if (e) doneBy[e] = (doneBy[e] || 0) + 1
  })
  const taskOn = !!subsOk && taskTotal > 0
  const nm = {}
  ;(staff || []).forEach((p) => {
    nm[String(p.email || '').toLowerCase()] = p.name
  })
  const W = { fu: Number(weights?.fu) || 0, att: Number(weights?.att) || 0, task: Number(weights?.task) || 0 }
  const max = W.fu + W.att + (taskOn ? W.task : 0)
  const build = (r, bare) => {
    const fuPct = r.members ? Math.round((100 * r.contacted) / r.members) : 0
    const attPct = r.total ? Math.round((100 * r.pres) / r.total) : 0
    const taskPct = taskOn ? Math.round((100 * (doneBy[r.email] || 0)) / taskTotal) : null
    const fuPts = Math.round((fuPct * W.fu) / 100)
    const attPts = Math.round((attPct * W.att) / 100)
    const taskPts = taskPct == null ? 0 : Math.round((taskPct * W.task) / 100)
    return {
      ...r,
      name: nm[r.email] || r.email,
      fuPct,
      attPct,
      taskPct,
      fuPts,
      attPts,
      taskPts,
      tasks: doneBy[r.email] || 0,
      score: max ? Math.round((100 * (fuPts + attPts + taskPts)) / max) : 0,
      bare: !!bare,
    }
  }
  const out = Object.values(by).map((r) => build(r, false))
  ;(staff || []).forEach((p) => {
    const e = String(p.email || '').toLowerCase()
    if (!e || by[e]) return
    out.push(build({ email: e, members: 0, contacted: 0, pres: 0, total: 0 }, true))
  })
  out.sort((a, b) => Number(a.bare) - Number(b.bare) || b.score - a.score || b.fuPct - a.fuPct || String(a.name).localeCompare(String(b.name), 'ar'))
  return { rows: out, taskOn, taskTotal, weights: W, max, days }
}
