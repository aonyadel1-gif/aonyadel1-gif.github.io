import { supabase, isConfigured } from './supabase.js'

// سؤال اليوم: نفس تدفق الموقع الحالي (daily_today / daily_open / daily_answer / my_dq_stats).
// الوقت والتصحيح على السيرفر، والمتصفح بيعرض بس.

export const DQ_CAT = {
  religious: ['دينية مسيحية', '✝️'],
  general: ['ثقافية ومعلومات عامة', '📚'],
  science: ['علمية', '🔬'],
  history: ['تاريخية', '🏛️'],
  geography: ['جغرافية', '🌍'],
  math: ['رياضية', '➗'],
  art: ['فنية', '🎨'],
  tech: ['تكنولوجيا وبرمجة', '💻'],
  puzzle: ['ألغاز وذكاء', '🧩'],
  speed: ['أسئلة سرعة', '⚡'],
}

// الاسم والرقم بتتسجل مرة واحدة على الجهاز (للزائر اللي مش مربوط بعضوية)
export function dqWho() {
  try {
    return JSON.parse(localStorage.getItem('ava_dq') || 'null')
  } catch {
    return null
  }
}
export function dqSave(w) {
  try {
    localStorage.setItem('ava_dq', JSON.stringify(w))
  } catch {
    /* التخزين مش متاح */
  }
}
export function dqForget() {
  try {
    localStorage.removeItem('ava_dq')
  } catch {
    /* التخزين مش متاح */
  }
}
export function dqDigits(s) {
  return String(s || '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/\D/g, '')
}

// الدالة بترجع status = not_member / locked بدل ما ترمي خطأ (علشان المحاولة الغلط تتسجل في قاعدة البيانات)
function dqCheck(data) {
  const st = data && typeof data === 'object' ? data.status : null
  if (st === 'not_member' || st === 'locked') throw new Error(st)
  return data
}

export async function dqToday() {
  const { data, error } = await supabase.rpc('daily_today')
  if (error) throw error
  return data // {id, category, kind} أو null لو السؤال لسه ماتنزلش
}

export async function dqOpen(q, who) {
  const { data, error } = await supabase.rpc('daily_open', { p_q: q.id, p_name: who.name, p_phone: who.phone })
  if (error) throw error
  return dqCheck(data)
}

export async function dqAnswer(q, who, choice) {
  const { data, error } = await supabase.rpc('daily_answer', {
    p_q: q.id,
    p_name: who.name,
    p_phone: who.phone,
    p_choice: choice,
  })
  if (error) throw error
  return dqCheck(data)
}

export async function dqStats(who) {
  const { data, error } = await supabase.rpc('my_dq_stats', { p_name: who.name, p_phone: who.phone })
  if (error) throw error
  return dqCheck(data) // {total, rank, players}
}

export function dqErrText(e) {
  const em = String((e && (e.message || e.details)) || '')
  if (/not_member/.test(em)) return 'not_member'
  if (/locked/.test(em)) return 'locked'
  if (/account_required/.test(em)) return 'account'
  if (/expired/.test(em)) return 'expired'
  if (/already/.test(em)) return 'already'
  return 'error'
}

export { isConfigured }
