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

// بينادي النسخة الآمنة الأول (بتاخد العضو من الجلسة). وبيرجع للنسخة القديمة بالاسم
// والرقم في حالتين، عشان سؤال اليوم مايقفش على حد أبداً:
//  1) الدالة لسه مش موجودة على الداتابيز (PGRST202 / schema cache).
//  2) الدالة موجودة بس الجلسة مش مربوطة بعضو، فبترمي not_member.
// أول ما الجلسة تبقى مربوطة، الطريق الآمن بيشتغل لوحده من غير أي تدخل.
const DQ_FALLBACK = /PGRST202|does not exist|not find the function|schema cache|not_member/i
async function dqCall(secureName, secureArgs, legacyName, legacyArgs) {
  const r = await supabase.rpc(secureName, secureArgs)
  if (!r.error) return r
  const msg = `${r.error.message || ''} ${r.error.code || ''} ${r.error.details || ''} ${r.error.hint || ''}`
  if (DQ_FALLBACK.test(msg)) {
    return supabase.rpc(legacyName, legacyArgs)
  }
  return r
}

export async function dqToday() {
  const { data, error } = await supabase.rpc('daily_today')
  if (error) throw error
  return data // {id, category, kind} أو null لو السؤال لسه ماتنزلش
}

export async function dqOpen(q, who) {
  // النسخة الآمنة: العضو بيتعرف من الجلسة نفسها مش من اسم ورقم في المتصفح.
  const { data, error } = await dqCall('daily_open_me', { p_q: q.id }, 'daily_open', { p_q: q.id, p_name: who.name, p_phone: who.phone })
  if (error) throw error
  return dqCheck(data)
}

export async function dqAnswer(q, who, choice) {
  const { data, error } = await dqCall(
    'daily_answer_me',
    { p_q: q.id, p_choice: choice },
    'daily_answer',
    { p_q: q.id, p_name: who.name, p_phone: who.phone, p_choice: choice },
  )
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
