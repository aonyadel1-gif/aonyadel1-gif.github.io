// صندوق الإشعارات داخل التطبيق.
// كل إشعار بيتبعت بيتحفظ في member_notifications، ويفضل لحد ما العضو يفتحه.
// التجهيز نفسه بيحصل في السيرفر (دالة notif_seed) من نفس قوالب الإشعارات،
// فالنص اللي في الصندوق هو نفسه اللي بيوصل على الموبايل.
import { useEffect, useState } from 'react'
import { supabase, isConfigured } from './supabase.js'

const subs = new Set()
let count = 0

function emit(n) {
  count = Math.max(0, Number(n) || 0)
  subs.forEach((f) => {
    try { f(count) } catch { /* ignore */ }
  })
}

export const unreadNow = () => count

// العدد اللي على الجرس، بيتحدّث في كل شاشة بتستعمله
export function useUnread() {
  const [v, setV] = useState(count)
  useEffect(() => {
    subs.add(setV)
    setV(count)
    return () => { subs.delete(setV) }
  }, [])
  return v
}

// بيسأل السيرفر يجهّز إشعارات النهارده لو مش موجودة (مابيكررش حاجة)
export async function seedNotifications() {
  if (!isConfigured || !supabase) return 0
  try {
    const { data, error } = await supabase.rpc('notif_seed')
    if (error) return 0
    return Number(data) || 0
  } catch {
    return 0
  }
}

// هوية العضو صاحب الحساب: صندوق الإشعارات بيتفلتر بيها على طول.
// من غيرها كان الأمين (اللي بيقدر يقرا صفوف الكل) يشوف نسخة من كل رسالة لكل عضو،
// و«مسح الكل» كان ممكن يمسح إشعارات كل الأعضاء.
let myMemberId = null
let myMemberPromise = null
export async function memberId() {
  if (myMemberId) return myMemberId
  if (!isConfigured || !supabase) return null
  if (!myMemberPromise) {
    myMemberPromise = supabase.rpc('my_member').then((r) => {
      myMemberId = (r.data && r.data[0] && r.data[0].id) || null
      return myMemberId
    }, () => null)
  }
  return myMemberPromise
}
export function clearMemberId() {
  myMemberId = null
  myMemberPromise = null
}

export async function fetchNotifications(limit = 60) {
  if (!isConfigured || !supabase) return []
  const me = await memberId()
  if (!me) return []
  const { data, error } = await supabase
    .from('member_notifications')
    .select('id,kind,title,body,image_url,go,created_at,read_at')
    .eq('member_id', me)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data || []
}

export async function refreshUnread() {
  if (!isConfigured || !supabase) return 0
  const me = await memberId()
  if (!me) return 0
  const { count: c, error } = await supabase
    .from('member_notifications')
    .select('id', { count: 'exact', head: true })
    .eq('member_id', me)
    .is('read_at', null)
  if (error) return count
  emit(c || 0)
  return c || 0
}

export async function markRead(id) {
  if (!isConfigured || !supabase || !id) return
  const me = await memberId()
  if (!me) return
  const at = new Date().toISOString()
  const { error } = await supabase.from('member_notifications').update({ read_at: at }).eq('id', id).eq('member_id', me).is('read_at', null)
  if (!error) emit(count - 1)
}

export async function markAllRead() {
  if (!isConfigured || !supabase) return
  const me = await memberId()
  if (!me) return
  const { error } = await supabase
    .from('member_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('member_id', me)
    .is('read_at', null)
  if (!error) emit(0)
}

// مسح كل إشعاراتي أنا (مش إشعارات حد تاني)
export async function clearMine() {
  if (!isConfigured || !supabase) return
  const me = await memberId()
  if (!me) return // مفيش هوية = مفيش مسح، عشان ما نمسحش إشعارات حد تاني
  const { error } = await supabase.from('member_notifications').delete().eq('member_id', me).not('id', 'is', null)
  if (!error) emit(0)
}

// إرسال من الأمين: بيتحفظ في صندوق كل عضو اتبعتله، وكمان بيتبعت له على الموبايل
export async function saveManualNotifications({ memberIds = [], title, body, go = 'home' }) {
  if (!isConfigured || !supabase || !memberIds.length || !title) return 0
  const rows = memberIds.map((id) => ({
    member_id: id,
    kind: 'manual',
    ref_key: 'manual:' + crypto.randomUUID(),
    title,
    body: body || null,
    go,
    created_at: new Date().toISOString(),
  }))
  const { error } = await supabase.from('member_notifications').insert(rows)
  return error ? 0 : rows.length
}

// وقت مقروء بالعربي: النهارده/امبارح/تاريخ
export function notifTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const mins = Math.round((now.getTime() - d.getTime()) / 60000)
  if (mins < 1) return 'الآن'
  if (mins < 60) return `منذ ${mins} دقيقة`
  const day = (x) => x.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
  const time = d.toLocaleTimeString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' })
  const today = day(now)
  if (day(d) === today) return time
  const y = new Date(now.getTime() - 86400000)
  if (day(d) === day(y)) return `أمس ${time}`
  return d.toLocaleDateString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short' }) + ' · ' + time
}
