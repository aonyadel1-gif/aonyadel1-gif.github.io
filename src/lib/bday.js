// عيد الميلاد اليومي
// ================
// ١) قايمة اللي عيد ميلادهم النهارده: بتتحسب من تاريخ الميلاد في جدول members، مفيش جدول جديد.
// ٢) الأمين يختار ويكتب الرسالة بنفسه: الرسالة بتتحفظ في صندوق إشعارات كل عضو (kind = bday)
//    وبتتبعت على الموبايل بنفس دالة الإشعارات (daily-push).
// ٣) السجل والتتبّع: صف الإشعار نفسه هو السجل — read_at هو وقت ما العضو شاف.
// ٤) التهاني والرد عليها دوالها في docs/sql/2027-01-01-birthday-daily.sql،
//    لأن العضو بيقدر يكتب على إشعاراته هو بس، فتعديل/مسح إشعارات حد تاني بيمر من السيرفر.
import { supabase, isConfigured } from './supabase.js'
import { sendPushBatched } from './push.js'
import { birthdayPushTitle, birthdayPushBody, firstName } from './wording.js'

export const PREP_KEY = 'bday_prep_time'
export const PREP_DEF = '08:00'

// يوم القاهرة (نفس اللي بيتحسب في السيرفر)
export const cairoDay = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
export const cairoHM = (d = new Date()) =>
  d.toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour12: false, hour: '2-digit', minute: '2-digit' })
export const stamp = (iso) =>
  iso ? new Date(iso).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''

// 08:00 → ٨:٠٠ ص
export const hm12 = (t) => {
  const [h, m] = String(t || PREP_DEF).split(':')
  const H = Number(h) || 0
  const s = `${H % 12 === 0 ? 12 : H % 12}:${String(Number(m) || 0).padStart(2, '0')} ${H < 12 ? 'ص' : 'م'}`
  return s.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])
}

// وقت تجهيز القايمة اليومي (من إعدادات الموقع، والافتراضي ٨ الصبح)
export const prepTime = (S) => {
  const v = String((S || {})[PREP_KEY] || '').trim()
  return /^\d{1,2}:\d{2}$/.test(v) ? v.padStart(5, '0') : PREP_DEF
}
// القايمة «جاهزة» بعد الميعاد
export const prepReady = (S) => cairoHM() >= prepTime(S)

// أرقام عربية للعرض
export const num = (x) => Number(x || 0).toLocaleString('ar-EG')

export const md = (birth) => String(birth || '').slice(5, 10) // MM-DD

// العمر اللي بيكمله النهارده
export function ageToday(birth) {
  const y = Number(String(birth || '').slice(0, 4))
  if (!y) return ''
  return new Date().getFullYear() - y
}

// {الاسم} أو {name} → الاسم الأول للعضو
export const fillName = (text, m) => String(text || '').replace(/\{(الاسم|name)\}/g, firstName(m))

export async function saveSetting(key, value) {
  if (!isConfigured || !supabase) return false
  const { error } = await supabase.from('site_settings').upsert([{ key, value: String(value) }], { onConflict: 'key' })
  return !error
}

// كل الأعضاء المقبولين (أسماء) — بنستخدمها في السجل والتهاني
export async function memberNames() {
  if (!isConfigured || !supabase) return {}
  const { data } = await supabase.from('members').select('id,full_name').limit(3000)
  return Object.fromEntries((data || []).map((m) => [m.id, m.full_name]))
}

// اللي عيد ميلادهم النهارده (للأمين)
export async function bdayPeople() {
  if (!isConfigured || !supabase) return []
  const { data, error } = await supabase
    .from('members')
    .select('id,full_name,gender,birth_date,status,year,phone')
    .eq('status', 'accepted')
    .order('full_name')
    .limit(3000)
  if (error) return []
  const today = cairoDay().slice(5)
  return (data || []).filter((m) => md(m.birth_date) === today)
}

// بوستر عضو واحد (للأمين): رابط موقّع من bucket birthday-private
export async function memberPoster(memberId) {
  if (!isConfigured || !supabase || !memberId) return ''
  const { data } = await supabase.from('birthday_posts').select('photo_path,hidden').eq('member_id', memberId).limit(1)
  const row = (data || [])[0]
  if (!row?.photo_path) return ''
  const s = await supabase.storage.from('birthday-private').createSignedUrl(row.photo_path, 600)
  return s?.data?.signedUrl || ''
}

// آخر الإشعارات اللي بتهمّ الشاشة دي: تهنئة الأمين، تهاني الأعضاء، ورسايل الإدارة
export async function feed(limit = 500) {
  if (!isConfigured || !supabase) return []
  const { data, error } = await supabase
    .from('member_notifications')
    .select('id,member_id,kind,ref_key,title,body,created_at,read_at')
    .in('kind', ['bday', 'bwish', 'bwreply', 'manual'])
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) return []
  return data || []
}

// إرسال تهنئة الأمين: صف لكل عضو (عشان التتبّع فردي) + إشعار على الموبايل لكل واحد باسمه
export async function sendBdays(members = [], text = '') {
  if (!isConfigured || !supabase || !members.length) return { ok: 0, pushed: 0, error: 'مفيش أعضاء مختارين' }
  const batch = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())).slice(0, 8)
  const rows = members.map((m) => ({
    member_id: m.id,
    kind: 'bday',
    ref_key: `bday:${batch}:${m.id}`,
    title: birthdayPushTitle(m),
    body: fillName(text, m) || birthdayPushBody(m),
    go: 'birthdays',
    created_at: new Date().toISOString(),
  }))
  const { error } = await supabase.from('member_notifications').insert(rows)
  if (error) return { ok: 0, pushed: 0, error: error.message }
  let pushed = 0
  for (const m of members) {
    try {
      const r = await sendPushBatched([m.id], { title: birthdayPushTitle(m), body: fillName(text, m) || birthdayPushBody(m) })
      pushed += r.ok || 0
    } catch {
      /* الصندوق جوه التطبيق كفاية */
    }
  }
  return { ok: rows.length, pushed, batch }
}

// تعديل أو مسح رسالة اتبعتت (بتمر من دوال السيرفر — الأمين بس)
export async function editNotifs(ids, title, body) {
  if (!isConfigured || !supabase || !ids?.length) return 0
  const { data, error } = await supabase.rpc('notif_admin_edit', { p_ids: ids, p_title: title, p_body: body })
  if (error) throw error
  return Number(data) || 0
}
export async function deleteNotifs(ids) {
  if (!isConfigured || !supabase || !ids?.length) return 0
  const { data, error } = await supabase.rpc('notif_admin_delete', { p_ids: ids })
  if (error) throw error
  return Number(data) || 0
}

// ---------- التهاني ----------

// التهاني اللي وصلت لصاحب العيد النهارده (هو بس)
export async function myReceived() {
  if (!isConfigured || !supabase) return []
  const { data, error } = await supabase.rpc('my_bday_wishes')
  if (error) return []
  return data || []
}

// التهاني اللي أنا كتبتها ورد صاحب العيد عليها
export async function mySent(days = 30) {
  if (!isConfigured || !supabase) return []
  const { data, error } = await supabase.rpc('my_bday_wishes_sent', { p_days: days })
  if (error) return []
  return data || []
}

// تهنئة جديدة (نفس دالة التطبيق الموجودة، فبتروح لنفس مكان التهاني تحت البوستر)
export async function addWish(toMember, body) {
  if (!isConfigured || !supabase) return 'no'
  const { data, error } = await supabase.rpc('birthday_wish_add', { p_member: toMember, p_body: body })
  if (error) throw error
  return data || 'no'
}

export async function replyWish(wishId, text) {
  if (!isConfigured || !supabase) return 'no'
  const { data, error } = await supabase.rpc('birthday_wish_reply', { p_wish: wishId, p_text: text })
  if (error) throw error
  return data || 'no'
}

// كل التهاني (للأمين)
export async function allWishes(limit = 300) {
  if (!isConfigured || !supabase) return []
  const { data, error } = await supabase
    .from('birthday_wishes')
    .select('id,poster_member_id,author_member_id,author_first,body,hidden,reply,replied_at,created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) return []
  return data || []
}

export async function editWish(id, body) {
  const { error } = await supabase.from('birthday_wishes').update({ body }).eq('id', id)
  if (error) throw error
}
export async function hideWish(id, hidden) {
  const { error } = await supabase.from('birthday_wishes').update({ hidden }).eq('id', id)
  if (error) throw error
}
export async function delWish(id) {
  const { error } = await supabase.from('birthday_wishes').delete().eq('id', id)
  if (error) throw error
}
