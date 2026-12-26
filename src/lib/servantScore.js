// أدوات شهرية لحضور الأسرة (بتتستخدم في تقرير الشهر كصورة).
import { memberRows, cairoToday } from './attendance.js'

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
