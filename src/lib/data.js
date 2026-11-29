import { supabase, isConfigured } from './supabase.js'
import { withTimeout } from './net.js'

// بيانات تجريبية: بتظهر لما Supabase مش متوصل، أو لو الاستعلام فشل.
export const demo = {
  verse: {
    text: 'الرَّبُّ نُورِي وَخَلاَصِي، مِمَّنْ أَخَافُ؟',
    ref: 'مزمور 27: 1',
  },
  events: [
    { id: 'e1', title: 'سهرة الترانيم', when: 'الجمعة · ٧ م', where: 'قاعة الكنيسة الكبيرة', tone: '' },
    { id: 'e2', title: 'رحلة الأسرة', when: 'السبت · ١٠ ص', where: 'التجمع أمام الكنيسة', tone: 'ok' },
  ],
  daily: {
    question: 'مين كان أول نبي تكلم عنه سفر التكوين؟',
    options: ['نوح', 'إبراهيم', 'آدم', 'موسى'],
    correct: 2,
  },
  birthdays: [{ id: 'b1', name: 'مينا جورج', count: 3 }],
  prayers: [
    { id: 'p1', who: 'مينا · منذ ساعتين', body: 'ربنا يفتح باب شغل لأخويا.', status: 'تمت الصلاة' },
  ],
  library: [
    { id: 'l1', title: 'تأمل في مزمور ٢٣', meta: 'أبونا بيشوي · ١٨ دقيقة', kind: 'video' },
    { id: 'l2', title: 'قصة الإيمان', meta: '٤٥ دقيقة · صوت', kind: 'audio' },
  ],
  archive: [{ id: 'a1', title: 'مخيم الصيف ٢٠٢٥', meta: '٨٤ صورة' }],
}

// بتجيب من Supabase لو متوصل، ولو لأ بترجع البيانات التجريبية.
export async function load(fetcher, fallback) {
  if (!isConfigured || !supabase) return { data: fallback, live: false, error: null }
  try {
    const data = await withTimeout(fetcher(supabase), 12000)
    return { data, live: true, error: null }
  } catch (error) {
    // لو متوصل بالداتابيز منعرضش بيانات وهمية: الأحسن فاضي وصريح
    return { data: isConfigured ? [] : fallback, live: false, error }
  }
}

// أعمدة جدول prayers (من الهجرات): name, body, status (new | prayed)
export async function submitPrayer({ body, name, anonymous }) {
  if (!isConfigured || !supabase) return { ok: true, demo: true }
  const { error } = await supabase
    .from('prayers')
    .insert({ body: body.trim(), name: anonymous ? null : name || null, status: 'new' })
  if (error) throw error
  return { ok: true, demo: false }
}

// الاقتراحات: جدول suggestions (body فقط، بدون اسم)
export async function submitSuggestion({ body }) {
  if (!isConfigured || !supabase) return { ok: true, demo: true }
  const { error } = await supabase.from('suggestions').insert({ body: body.trim() })
  if (error) throw error
  return { ok: true, demo: false }
}

// تحويل صف جدول events (event_date, event_time, place) لشكل الكارت
import { parseTime } from '../components/Countdown.jsx'
function fmtT(t) {
  if (!t) return ''
  if (!/^\s*\d{2}:\d{2}\s*$/.test(t)) return t
  const p = parseTime(t)
  if (!p) return t
  const h12 = p.h % 12 || 12
  return `${h12.toLocaleString('ar-EG')}:${String(p.m).padStart(2, '0').replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])} ${p.h >= 12 ? 'م' : 'ص'}`
}
export function eventFromRow(r) {
  const day = new Date(r.event_date).toLocaleDateString('ar-EG', { weekday: 'long' })
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    when: [day, fmtT(r.event_time)].filter(Boolean).join(' · '),
    where: r.place || '',
    date: r.event_date,
    time: r.event_time || '',
    tone: r.kind === 'trip' ? 'ok' : '',
  }
}

export async function sendOtp(email) {
  if (!isConfigured || !supabase) return { ok: true, demo: true }
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + '/' } })
  if (error) throw error
  return { ok: true, demo: false }
}

export async function verifyOtp(email, token) {
  if (!isConfigured || !supabase) return { ok: true, demo: true }
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
  if (error) throw error
  return { ok: true, demo: false }
}

export async function adminPasswordLogin(email, password) {
  if (!isConfigured || !supabase) {
    // وضع تجريبي: أي كلمة سر بتفتح (للتجربة فقط)، ومش بيتحفظ حاجة
    return { ok: true, demo: true }
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  const { data: isStaff, error: rpcError } = await supabase.rpc('is_staff')
  if (rpcError || isStaff !== true) {
    await supabase.auth.signOut()
    throw new Error('not-staff')
  }
  return { ok: true, demo: false }
}

export function adminPanelUrl() {
  return import.meta.env.VITE_ADMIN_URL || ''
}

// بداية الدخول للأعضاء: جلسة مجهولة على الجهاز، وبعدها الاسم + الموبايل يربطوها بالعضوية
export async function startMemberSession() {
  if (!isConfigured || !supabase) return { ok: true, demo: true }
  const { data } = await supabase.auth.getSession()
  if (data.session) return { ok: true, demo: false }
  const { error } = await supabase.auth.signInAnonymously()
  if (error) throw error
  return { ok: true, demo: false }
}
