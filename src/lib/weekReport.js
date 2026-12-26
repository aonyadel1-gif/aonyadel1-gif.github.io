// نص التقرير الأسبوعي الجاهز للواتساب: الحضور، الافتقاد، اللي محتاجين، وأعياد الميلاد.
// كله بيتحسب على الجهاز من بيانات موجودة — مفيش أي API مدفوع ولا تغيير في الجداول.
import { cairoToday } from './attendance.js'

const DAY = 864e5

// عيد الميلاد الجاي وكام يوم باقي
export function daysToBirthday(birth) {
  if (!birth) return null
  const p = String(birth).split('-')
  const mo = +p[1]
  const d = +p[2]
  if (!mo || !d) return null
  const t = new Date()
  const td = new Date(t.getFullYear(), t.getMonth(), t.getDate())
  let n = new Date(t.getFullYear(), mo - 1, d)
  if (n < td) n = new Date(t.getFullYear() + 1, mo - 1, d)
  return { d, mo, days: Math.round((n - td) / DAY) }
}

const arDate = (iso) => {
  const s = String(iso || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  return new Date(s + 'T12:00:00').toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' })
}

export function weekReportText({ members = [], notes = [], st = {}, ad = null, now = Date.now(), family = 'أسرة آڤا مينا' }) {
  const week = 7 * DAY
  const since = now - week
  const today = cairoToday()

  // ١) الحضور: آخر اجتماع متتبع
  const tracked = (ad?.events || [])
    .filter((e) => ad.cfg?.[e.id] && String(e.event_date || '') <= today)
    .sort((a, b) => String(b.event_date).localeCompare(String(a.event_date)))
  const last = tracked[0]
  let attLine = 'مفيش اجتماع متسجل لسه'
  if (last) {
    const rows = (ad.att || []).filter((a) => a.event_id === last.id)
    // عضو واحد بيتحسب مرة واحدة (ممكن يكون فيه أكتر من صف لنفس العضو)
    const seen = {}
    rows.forEach((r) => { seen[r.member_id] = r.status })
    const ids = Object.keys(seen)
    const present = ids.filter((id) => seen[id] === 'present').length
    const excused = ids.filter((id) => seen[id] === 'excused').length
    const base = Math.max(1, members.length - excused)
    attLine = `${last.title} — ${arDate(last.event_date)}: حضر ${present} من ${members.length} (${Math.round((100 * present) / base)}%)`
  }

  // ٢) الافتقاد
  const lastNote = {}
  ;(notes || []).forEach((n) => {
    const t = new Date(n.created_at).getTime()
    if (!Number.isFinite(t)) return
    if (!lastNote[n.member_id] || t > lastNote[n.member_id]) lastNote[n.member_id] = t
  })
  const assigned = members.filter((m) => st[m.id]?.assigned_email)
  const contacted = assigned.filter((m) => lastNote[m.id] && lastNote[m.id] >= since)
  const need = assigned
    .filter((m) => !lastNote[m.id] || lastNote[m.id] < since)
    .sort((a, b) => (lastNote[a.id] || 0) - (lastNote[b.id] || 0))
  const fuPct = assigned.length ? Math.round((100 * contacted.length) / assigned.length) : 0

  // ٣) أعياد الميلاد الأسبوع الجاي
  const bdays = members
    .map((m) => ({ m, b: daysToBirthday(m.birth_date) }))
    .filter((x) => x.b && x.b.days <= 7)
    .sort((a, b) => a.b.days - b.b.days)

  const lines = []
  lines.push(`📋 تقرير أسبوع ${family}`)
  lines.push(`من ${arDate(new Date(since).toISOString())} لـ ${arDate(new Date(now).toISOString())}`)
  lines.push('')
  lines.push(`✅ الحضور: ${attLine}`)
  lines.push(`🤝 الافتقاد: اتكلمنا مع ${contacted.length} من ${assigned.length} مخدوم (${fuPct}%)`)
  if (need.length) {
    const names = need.slice(0, 8).map((m) => String(m.full_name || '').split(' ').slice(0, 2).join(' '))
    lines.push(`⚠️ محتاجين افتقاد (${need.length}): ${names.join('، ')}${need.length > 8 ? ` و${need.length - 8} كمان` : ''}`)
  } else if (assigned.length) {
    lines.push('⚠️ كل المخدومين اتكلمنا معاهم الأسبوع ده ✓')
  }
  if (bdays.length) {
    const b = bdays.slice(0, 6).map(({ m, b }) => `${String(m.full_name || '').split(' ')[0]}${b.days === 0 ? ' (النهاردة 🎉)' : ` (بعد ${b.days} يوم)`}`)
    lines.push(`🎂 أعياد ميلاد قريبة: ${b.join('، ')}${bdays.length > 6 ? ` و${bdays.length - 6} كمان` : ''}`)
  }
  return lines.join('\n')
}

export const waShareLink = (text) => 'https://wa.me/?text=' + encodeURIComponent(text)
