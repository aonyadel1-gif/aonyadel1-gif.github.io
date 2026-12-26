// الخلوة والرحلات: التعريف بيركب على «النماذج» الموجودة أصلاً (forms)، والأماكن
// بتتحفظ في إعدادات الموقع (trip_cfg). التسجيل نفسه بيمشي على نفس مسار النموذج
// اللي شغال من زمان، فمفيش أي جدول جديد ولا مسار كتابة جديد.
import { supabase } from './supabase.js'

export const TRIP_KEY = 'trip_cfg'
export const TRIP_COUNT_KEY = 'trip_cache'

// عدد المسجلين اللي الأمين حسبه آخر مرة (الأعضاء مش عندهم صلاحية يقرأوا الردود)
export function readCounts(S) {
  try {
    const v = typeof S?.[TRIP_COUNT_KEY] === 'string' ? JSON.parse(S[TRIP_COUNT_KEY] || '{}') : S?.[TRIP_COUNT_KEY]
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

export function readTrips(S) {
  try {
    const v = typeof S?.[TRIP_KEY] === 'string' ? JSON.parse(S[TRIP_KEY] || '{}') : S?.[TRIP_KEY]
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

export const tripMeta = (cfg, id) => cfg[id] || null

// النماذج المفتوحة والظاهرة للأعضاء
export async function loadForms() {
  const { data, error } = await supabase.from('forms').select('id,title,description,fields,show_on_site,active').eq('active', true)
  if (error) throw error
  return (data || []).filter((f) => f.show_on_site === true)
}

// عدد اللي سجلوا في نموذج (ممكن يرفض للأعضاء حسب الصلاحيات، فبنرجّع null)
export async function countSignups(formId) {
  try {
    const { count, error } = await supabase.from('form_responses').select('id', { count: 'exact', head: true }).eq('form_id', formId)
    if (error) return null
    return typeof count === 'number' ? count : null
  } catch {
    return null
  }
}
