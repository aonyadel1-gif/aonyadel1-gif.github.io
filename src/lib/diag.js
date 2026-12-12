import { supabase } from './supabase.js'

// تشخيص الرفع: بنسجل كل خطوة محلياً (عشان لو الصفحة اتقفلت ما تضيعش) وبعدين نبعتها للسيرفر.
// قاعدة أساسية: مفيش أي بيانات شخصية في ava_diag. بنسجّل أكواد وخطوات ونوع الجهاز بس،
// وأي نص جاي من المستخدم أو من قاعدة البيانات بيتشال منه الاسم/الرقم/الإيميل/التاريخ.
const BUILD = 'v25'
const QK = 'ava_diagq'
const readQ = () => { try { return JSON.parse(localStorage.getItem(QK) || '[]') } catch { return [] } }
const writeQ = (q) => { try { localStorage.setItem(QK, JSON.stringify(q.slice(-40))) } catch { /* ignore */ } }

// تنظيف النصوص: إيميل، تفاصيل مفتاح التكرار في Postgres، أي تاريخ، أي حروف عربي، وأي رقم طويل
const RX = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>'],
  [/Key \([^)]*\)=\([^)]*\)/gi, 'Key(<redacted>)'],
  [/\b(DETAIL|HINT|CONTEXT):[\s\S]*/gi, ''],
  [/\d{4}-\d{2}-\d{2}/g, '<date>'],
  [/[\u0600-\u06FF][\u0600-\u06FF\s\u060C\u061B\u061F!.,:()\-]*/g, '<ar>'],
  [/\d{6,}/g, '<num>'],
]
const SENSITIVE = /name|phone|mail|birth|dob|addr|guard|confess/i

function cleanStr(v) {
  let s = String(v).slice(0, 200)
  for (const pair of RX) s = s.replace(pair[0], pair[1])
  return s.replace(/\s+/g, ' ').trim().slice(0, 120)
}

function clean(v, key) {
  if (v === null || v === undefined) return v
  if (typeof v === 'number' || typeof v === 'boolean') return v
  if (typeof v === 'string') return SENSITIVE.test(key || '') ? '<redacted>' : cleanStr(v)
  if (Array.isArray(v)) return v.slice(0, 5).map((x) => clean(x, key))
  if (typeof v === 'object') {
    const out = {}
    for (const k of Object.keys(v).slice(0, 12)) out[String(k).slice(0, 24)] = clean(v[k], k)
    return out
  }
  return cleanStr(v)
}

// نوع الجهاز/المتصفح بس — مش الـUA الكامل
export function uaClass() {
  try {
    const ua = navigator.userAgent || ''
    const ios = /iPhone|iPad|iPod/.test(ua)
    const and = /Android/.test(ua)
    const v = (ios && (ua.match(/OS (\d+[_.]\d+)/) || [])[1]) || (and && (ua.match(/Android (\d+)/) || [])[1]) || ''
    const inapp = /WhatsApp|FBAN|FBAV|Instagram|Line\/|Twitter/i.test(ua)
    const br = /CriOS/.test(ua) ? 'chrome' : /FxiOS/.test(ua) ? 'firefox' : /EdgiOS|Edg\//.test(ua) ? 'edge' : ios ? 'safari' : /Chrome\//.test(ua) ? 'chrome' : /Firefox\//.test(ua) ? 'firefox' : /Safari\//.test(ua) ? 'safari' : 'other'
    return (ios ? 'ios' : and ? 'android' : 'other') + '-' + String(v).replace('_', '.') + '-' + br + (inapp ? '-inapp' : '')
  } catch { return 'unknown' }
}

export function flushDiag() {
  try {
    const q = readQ()
    if (!q.length || !supabase) return
    writeQ([])
    supabase.from('ava_diag').insert(q).then((r) => { if (r && r.error) writeQ([...q, ...readQ()]) }, () => writeQ([...q, ...readQ()]))
  } catch { /* ignore */ }
}

export function diag(ev, info) {
  try {
    const q = readQ()
    q.push({ ev: String(ev).replace(/[^a-z0-9_]/gi, '').slice(0, 40), info: { b: BUILD, t: Date.now(), ua: uaClass(), sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller), vis: document.visibilityState, ...clean(info || {}) } })
    writeQ(q)
    flushDiag()
  } catch { /* ignore */ }
}

export function banner(msg) {
  try {
    let el = document.getElementById('ava-diag-banner')
    if (!el) {
      el = document.createElement('div')
      el.id = 'ava-diag-banner'
      el.setAttribute('role', 'alert')
      el.style.cssText = 'position:fixed;top:8px;left:8px;right:8px;z-index:99999;background:#7a1f1f;color:#fff;padding:12px 14px;border-radius:12px;font-size:14px;line-height:1.6;direction:rtl;box-shadow:0 4px 18px rgba(0,0,0,.35)'
      el.addEventListener('click', () => el.remove())
      document.body.appendChild(el)
    }
    el.textContent = msg + ' (اضغط للإغلاق)'
  } catch { /* ignore */ }
}
