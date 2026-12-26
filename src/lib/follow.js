// أدوات الافتقاد: تعيين المخدومين للخدام، تقرير الأسبوع، والتذكيرات.
// كل الحساب بيحصل على الجهاز من بيانات موجودة أصلاً (follow_state / notes / servant_tasks)،
// فمفيش أي تغيير في قاعدة البيانات ولا في دوال السيرفر.
import { supabase } from './supabase.js'

export const DAY_MS = 864e5
export const WEEK_MS = 7 * DAY_MS

// تاريخ اليوم بتوقيت القاهرة (نفس الطريقة المستخدمة في باقي التطبيق)
export const cairoDay = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
export const addDays = (dayStr, n) => {
  const d = new Date(dayStr + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('en-CA')
}

// تطبيع الاسم للمقارنة (نفس منطق باقي اللوحة)
export const norm = (s) => String(s || '').trim().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ')

// حالة الافتقاد لكل عضو: { member_id: { assigned_email, status, next_at } }
export async function loadFollowState() {
  const { data, error } = await supabase.from('follow_state').select('*')
  if (error) throw error
  const o = {}
  ;(data || []).forEach((x) => {
    o[x.member_id] = x
  })
  return o
}

// قائمة الخدام (الأمناء + الخدام) بالاسم
export async function loadStaff() {
  const a = await supabase.from('staff').select('email')
  const b = await supabase.from('staff_requests').select('email,full_name')
  const nm = {}
  ;(b.data || []).forEach((x) => {
    nm[String(x.email || '').toLowerCase()] = x.full_name
  })
  return (a.data || [])
    .map((x) => ({ email: x.email, name: nm[String(x.email || '').toLowerCase()] || x.email }))
    .filter((x) => x.email)
    .sort((x, y) => String(x.name).localeCompare(String(y.name), 'ar'))
}

// تعيين مجموعة أعضاء لخادم واحد (فردي أو بالجملة) — upsert على member_id
// فبيغيّر الخادم المسؤول بس، ويسيب الحالة وميعاد المتابعة زي ما هما.
export async function assignTo(ids, email, by) {
  if (!ids || !ids.length) return null
  const at = new Date().toISOString()
  const rows = ids.map((id) => ({ member_id: id, assigned_email: email || null, updated_at: at, updated_by: by || null }))
  const { error } = await supabase.from('follow_state').upsert(rows, { onConflict: 'member_id' })
  return error ? error.message : null
}

// آخر مرة اتفتقد فيها كل عضو (من جدول الملاحظات)
export function lastNotes(notes) {
  const last = {}
  ;(notes || []).forEach((n) => {
    const t = new Date(n.created_at).getTime()
    if (!Number.isFinite(t)) return
    if (!last[n.member_id] || t > last[n.member_id]) last[n.member_id] = t
  })
  return last
}

// تقرير الأسبوع: لكل خادم، مين اتكلم معاه ومين لأ.
// الخادم بيتعرف من التعيين (assigned_email) لأن الملاحظات نفسها مش مسجّلة باسم كاتبها.
export function weeklyReport({ members = [], notes = [], st = {}, staff = [], days = 7, now = Date.now() }) {
  const since = now - days * DAY_MS
  const last = lastNotes(notes)
  const by = {}
  const unassigned = []
  members.forEach((m) => {
    const email = String(st[m.id]?.assigned_email || '').toLowerCase()
    if (!email) {
      unassigned.push(m)
      return
    }
    const row = by[email] || (by[email] = { email, name: '', members: [], contacted: [], missing: [] })
    row.members.push(m)
    const t = last[m.id]
    if (t && t >= since) row.contacted.push({ m, at: t })
    else row.missing.push({ m, at: t || 0 })
  })
  const nm = {}
  staff.forEach((p) => {
    nm[String(p.email || '').toLowerCase()] = p.name
  })
  return Object.values(by)
    .map((r) => ({ ...r, name: nm[r.email] || r.email, missing: r.missing.sort((a, b) => a.at - b.at) }))
    .sort((a, b) => b.missing.length - a.missing.length || a.name.localeCompare(b.name, 'ar'))
    .concat(unassigned.length ? [{ email: '', name: 'من غير خادم', members: unassigned, contacted: [], missing: unassigned.map((m) => ({ m, at: last[m.id] || 0 })), bare: true }] : [])
}

// تذكيرات الخادم: تاسكات معادها بكرة أو عدّت، وافتقاد ميعاده بكرة أو عدّى.
// بيرجع قائمة جاهزة للعرض، الأهم فوق.
export function myReminders({ st = {}, email = '', tasks = [], subs = [], members = [], now = Date.now() }) {
  const out = []
  const me = String(email || '').toLowerCase()
  const today = cairoDay(now)
  const tomorrow = addDays(today, 1)

  // 1) التاسكات
  const done = {}
  ;(subs || []).forEach((s) => {
    done[s.task_id] = true
  })
  ;(tasks || []).forEach((t) => {
    if (!t.deadline || done[t.id]) return
    const d = cairoDay(new Date(t.deadline).getTime())
    if (d === tomorrow) out.push({ k: 'task-soon', tab: 'tsk', title: t.title, text: 'تاسك معاده بكرة', tone: 'warn' })
    else if (d < today) out.push({ k: 'task-late', tab: 'tsk', title: t.title, text: 'تاسك معاده عدّى ومتسلّمش', tone: 'bad' })
  })

  // 2) الافتقاد
  const byId = {}
  members.forEach((m) => {
    byId[m.id] = m
  })
  Object.keys(st).forEach((id) => {
    const s = st[id]
    if (String(s.assigned_email || '').toLowerCase() !== me || !s.next_at) return
    const m = byId[id]
    if (!m) return
    if (s.next_at === tomorrow) out.push({ k: 'fu-soon', tab: 'fu', title: m.full_name, text: 'افتقاد ميعاده بكرة', tone: 'warn' })
    else if (s.next_at <= today) out.push({ k: 'fu-late', tab: 'fu', title: m.full_name, text: 'افتقاد ميعاده عدّى', tone: 'bad' })
  })

  const rank = { bad: 0, warn: 1 }
  return out.sort((a, b) => (rank[a.tone] ?? 2) - (rank[b.tone] ?? 2))
}
