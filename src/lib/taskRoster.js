// قايمة الخدام اللي بتتعد في كل حاجة ليها علاقة بالتاسكات:
// شاشة «تاسكات الخدام» + كشف الـPDF + شاشة «تفريغ التاسكات» + النسخ.
// القاعدة: staff (اللي بيدخلوا اللوحة) ناقص الأمناء، ناقص أمينة الأسرة، ناقص أي صف من غير اسم.
// السبب: جدول staff فيه الأمناء كمان (عشان يفتحوا اللوحة)، والتاسكات للخدام بس.
import { membersByEmail } from './memberData.js'
import { supabase } from './supabase.js'

export const NOT_SERVANTS = ['marinasafwat006@gmail.com']

// amins ممكن تيجي [{email}] أو [email]
export function aminsOf(data) {
  const arr = Array.isArray(data) ? data : (data && data.amins) || []
  return arr.map((a) => String((a && a.email) || a || '').trim().toLowerCase()).filter(Boolean)
}

// أمناء الأسرة من السيرفر — لو الدالة رفضت أو حصل خطأ بنرجع فاضية (مارينا مستثناة على كل حال)
export async function loadAmins() {
  try {
    if (!supabase) return []
    const r = await supabase.rpc('admin_people')
    if (r.error) return []
    return aminsOf(r.data)
  } catch { return [] }
}

/**
 * staff: [{ email }] أو ['email']
 * members: [{ email, full_name, created_at }]
 * amins / admins: إيميلات بتتشال من القايمة
 * submitted: إيميلات ليها تسليم واحد على الأقل (اختياري) — عشان خادم ليه تسليم ميتشالش أبدًا
 *
 * صف من غير اسم في «الأعضاء» بيتشال، إلا لو ليه تسليم فعلًا: ساعتها بيفضل بعلامة «بدون اسم»
 * عشان مايختفيش خادم من الكشف ومن الأرقام.
 */
export function buildTaskRoster({ staff = [], members = [], amins = [], admins = [], submitted = [] } = {}) {
  const byEmail = membersByEmail(members)
  const skip = new Set([...NOT_SERVANTS, ...admins, ...amins].map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))
  const hasSubs = new Set([...(submitted || [])].map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))
  const seen = new Set()
  const out = []
  for (const s of staff) {
    const email = String((s && s.email) || s || '').trim().toLowerCase()
    if (!email || seen.has(email) || skip.has(email)) continue
    const name = String(byEmail.get(email)?.full_name || '').replace(/\s+/g, ' ').trim()
    if (!name && !hasSubs.has(email)) continue // صف من غير اسم ومفيش تسليم: مش بيتعدّ ولا بيتعرض
    seen.add(email)
    out.push({ email, name })
  }
  // اللي من غير اسم ييجي في الآخر عشان مايتلخبطش مع الأسماء
  return out.sort((a, b) => (a.name ? 0 : 1) - (b.name ? 0 : 1) || a.name.localeCompare(b.name, 'ar'))
}
