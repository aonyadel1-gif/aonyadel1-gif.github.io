// ترتيب الشهر: الأمين/الخادم بيحسبه من الحضور والمسابقات، والناتج بيتحفظ في
// إعدادات الموقع (board_cache) عشان كل الأعضاء يقروا نفس الترتيب من غير ما
// يحتاجوا صلاحية على جدول الحضور. الأسماء بأول كلمتين بس زي التهاني.
import { supabase } from './supabase.js'

export const BOARD_KEY = 'board_cache'
export const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

export const monthKey = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }).slice(0, 7)
export const monthLabel = (k) => {
  const [y, m] = String(k || '').split('-')
  return `${MONTHS[Number(m) - 1] || ''} ${y || ''}`.trim()
}
const twoNames = (s) => String(s || '').trim().split(/\s+/).slice(0, 2).join(' ')
const norm = (s) => String(s || '').trim().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ')

export function readBoard(S) {
  try {
    const v = typeof S?.[BOARD_KEY] === 'string' ? JSON.parse(S[BOARD_KEY] || 'null') : S?.[BOARD_KEY]
    return v && Array.isArray(v.rows) ? v : null
  } catch {
    return null
  }
}

// members: صفوف الأعضاء · att: صفوف الحضور · quiz: صفوف نتائج المسابقات
export function computeBoard({ members = [], att = [], quiz = [], attPts = 10, quizMul = 1, top = 5, key = monthKey(), now = Date.now() } = {}) {
  const start = new Date(key + '-01T00:00:00')
  const from = start.getTime()
  const by = {}
  members.forEach((m) => {
    by[m.id] = { n: twoNames(m.full_name), p: 0, pres: 0, quiz: 0, k: norm(twoNames(m.full_name)) }
  })
  att.forEach((a) => {
    if (a.status !== 'present') return
    const t = new Date(a.at || 0).getTime()
    if (!Number.isFinite(t) || t < from) return
    const r = by[a.member_id]
    if (!r) return
    r.pres++
    r.p += Number(attPts) || 0
  })
  // المسابقات مسجّلة بالاسم مش بالمعرّف: بنربطها لو الاسم مطابق لعضو واحد بس
  const index = {}
  Object.values(by).forEach((r) => {
    index[r.k] = index[r.k] ? 'dup' : r
  })
  quiz.forEach((q) => {
    const t = q.created_at ? new Date(q.created_at).getTime() : NaN
    if (Number.isFinite(t) && t < from) return
    const k = norm(twoNames(q.name))
    const r = index[k]
    if (!r || r === 'dup') return
    r.quiz += Number(q.score) || 0
    r.p += (Number(q.score) || 0) * (Number(quizMul) || 0)
  })
  const rows = Object.values(by)
    .filter((r) => r.p > 0)
    .sort((a, b) => b.p - a.p || b.pres - a.pres || a.n.localeCompare(b.n, 'ar'))
    .slice(0, Math.max(1, Math.min(50, Number(top) || 5)))
    .map((r, i) => ({ i: i + 1, n: r.n, p: r.p, pres: r.pres, quiz: r.quiz }))
  return { month: key, at: new Date(now).toISOString(), rows }
}

export async function saveBoard(board) {
  const { data, error } = await supabase.from('site_settings').upsert([{ key: BOARD_KEY, value: JSON.stringify(board) }], { onConflict: 'key' }).select()
  if (error) throw error
  if (!data?.length) throw new Error('ماحصلش الحفظ: بريدك مش ضمن الأمناء')
  return board
}
