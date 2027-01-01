import { supabase, isConfigured } from './supabase.js'
import { withTimeout } from './net.js'
import { diag } from './diag.js'

// إشعارات آية اليوم وسؤال اليوم (Web Push). المفتاح العام لازم يطابق VAPID_PUBLIC_KEY في Supabase
const PUSH_PUB = 'BBQYsBo1KOwmPk7pqlEukqHqTPk3erk1R8hBbyBswD9udN5XJscQy1u0UnJgWKmo7i6E0D4_PLgDloyXgqjfNFY'

function b64ToU8(s) {
  const p = '='.repeat((4 - (s.length % 4)) % 4)
  const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'))
  const u = new Uint8Array(b.length)
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i)
  return u
}

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && /^https?:$/.test(location.protocol)

// بيئة الإشعارات على الجهاز اللي فاتح التطبيق دلوقتي.
// السبب: الكلام اللي كان بيتقال للعضو لما التفعيل يفشل كان مكتوب للآيفون بس،
// وكان بيطلع لأصحاب أندرويد برضه، فبقى لازم نعرف الجهاز والمتصفح قبل ما نتكلم.
export function pushEnv() {
  let ua = ''
  let platform = ''
  let touch = 0
  try {
    ua = navigator.userAgent || ''
    platform = navigator.platform || ''
    touch = navigator.maxTouchPoints || 0
  } catch { /* مش مشكلة */ }
  const ios = /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && touch > 1)
  const android = /Android/i.test(ua)
  // متصفح جوه تطبيق تاني (واتساب/فيسبوك/انستجرام): الإشعارات مش بتشتغل منه
  const inapp = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|Twitter|GSA\//i.test(ua)
  let standalone = false
  try {
    standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true
  } catch { standalone = false }
  const secure = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  return { ios, android, inapp, standalone, secure, supported: pushSupported() }
}

// فشل التفعيل بنوعه، عشان الشاشة تقول السبب الحقيقي بدل كلام عام
function pushFail(code, cause) {
  const e = new Error(code)
  e.code = code
  if (cause) e.cause = cause
  return e
}

// كود الفشل → مفتاح الكلام اللي يتقال للعضو (النصوص في i18n)
export function pushErrKey(err) {
  const code = String((err && err.code) || '')
  const env = pushEnv()
  if (code === 'denied') return 'pushErrDenied'
  if (code === 'ios-install') return 'pushErrIos'
  if (code === 'insecure') return 'pushErrInsecure'
  if (code === 'no-sw') return 'pushErrNoSw'
  if (code === 'subscribe') return 'pushErrSubscribe'
  if (code === 'save') return 'pushErrSave'
  if (code === 'unsupported') return env.inapp ? 'pushErrInapp' : 'pushErrUnsupported'
  if (env.ios && !env.standalone) return 'pushErrIos'
  if (env.inapp) return 'pushErrInapp'
  return 'pushErr'
}

// اشتراك قديم بمفتاح مختلف مش هيوصله إشعار أبداً، فنعتبره غير مفعّل ونعيد الاشتراك
function sameKey(sub) {
  const k = sub && sub.options && sub.options.applicationServerKey
  // بعض المتصفحات (سفاري على الآيفون) مش بترجّع المفتاح في خصائص الاشتراك.
  // زمان كان ده بيتقرأ «مفتاح مختلف» فالاشتراك يتمسح ويتعمل من جديد كل فتحة،
  // وده كان بيوقّع اشتراك العضو من غير ما يعرف. دلوقتي بنعتبره سليم.
  if (!k) return true
  const a = new Uint8Array(k)
  const b = b64ToU8(PUSH_PUB)
  return a.length === b.length && a.every((x, i) => x === b[i])
}

// حفظ اشتراك الجهاز في السيرفر (مصدر واحد بدل ما يتكرر في كل مكان)
async function saveSub(sub) {
  if (!isConfigured || !sub) return
  let j = null
  try { j = sub.toJSON ? sub.toJSON() : sub } catch { j = sub }
  if (!j || !j.endpoint) return
  const p256dh = (j.keys && j.keys.p256dh) || ''
  const auth = (j.keys && j.keys.auth) || ''
  let { error } = await supabase.rpc('save_push_subscription', { p_endpoint: j.endpoint, p_p256dh: p256dh, p_auth: auth })
  if (error) {
    ;({ error } = await supabase
      .from('push_subscriptions')
      .upsert({ endpoint: j.endpoint, p256dh, auth }, { onConflict: 'endpoint', ignoreDuplicates: true }))
  }
  // من غير كده كان العضو يشوف «اتفعّلت ✓» والسيرفر مفيهوش صف ليه، فيبقى مش مستلم حاجة
  if (error) {
    diag('push_fail', { code: 'save', name: String(error.code || ''), msg: String(error.message || '').slice(0, 80) })
    throw pushFail('save', error)
  }
}

// الـservice worker لما كروم يغيّر الاشتراك بيحفظ الجديد في كاش، والتطبيق بيرفعه أول ما يفتح
const PENDING_SUB = '/pending-sub'
async function savePendingSub() {
  try {
    if (typeof caches === 'undefined') return false
    const c = await caches.open('ava-push')
    const r = await c.match(PENDING_SUB)
    if (!r) return false
    const j = await r.json().catch(() => null)
    await c.delete(PENDING_SUB)
    if (!j || !j.endpoint) return false
    await saveSub(j)
    return true
  } catch { return false }
}

let listening = false
function listenResub() {
  if (listening || typeof navigator === 'undefined' || !navigator.serviceWorker) return
  listening = true
  try {
    navigator.serviceWorker.addEventListener('message', (e) => {
      const d = e.data || {}
      if (d.type === 'ava-push-resub' && d.sub) saveSub(d.sub).catch(() => {})
    })
  } catch { /* ignore */ }
}

export async function pushState() {
  if (!pushSupported()) return 'unsupported'
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  return sub && sameKey(sub) && Notification.permission === 'granted' ? 'on' : 'off'
}

export async function pushEnable() {
  const env = pushEnv()
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    diag('push_fail', { code: 'unsupported' })
    throw pushFail('unsupported')
  }
  if (!env.secure) {
    diag('push_fail', { code: 'insecure' })
    throw pushFail('insecure')
  }
  // الآيفون في المتصفح: مفيش إشعارات غير بعد التثبيت على الشاشة الرئيسية
  if (env.ios && !env.standalone) {
    diag('push_fail', { code: 'ios-install' })
    throw pushFail('ios-install')
  }
  let perm = 'denied'
  try { perm = await Notification.requestPermission() } catch { perm = 'denied' }
  if (perm !== 'granted') {
    diag('push_fail', { code: 'denied' })
    throw pushFail('denied')
  }
  let reg = null
  try {
    reg = await withTimeout(navigator.serviceWorker.ready, 15000)
  } catch (e) {
    diag('push_fail', { code: 'no-sw' })
    throw pushFail('no-sw', e)
  }
  let sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub)) {
    await dropSub(sub.endpoint, 'oldkey')
    try { await sub.unsubscribe() } catch { /* ignore */ }
    sub = null
  }
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(PUSH_PUB) })
    } catch (e) {
      // سبب فشل التسجيل الحقيقي بيتسجل عشان الأمين يعرف الأعضاء بيقفوا فين
      diag('push_fail', { code: 'subscribe', name: String((e && e.name) || ''), msg: String((e && e.message) || '').slice(0, 80) })
      throw pushFail('subscribe', e)
    }
  }
  await saveSub(sub)
  return true
}

// تصحيح ذاتي: لو الإذن متاح بس الاشتراك ضايع أو معمول بمفتاح VAPID قديم، نجدده من غير ما نزعّج العضو.
// (المفتاح بيتغير أحياناً، والاشتراك القديم بيرجع 403 من خدمة الإشعارات ومش بيوصله حاجة)
// تفضيلات إشعار الموبايل على الجهاز: شكل الاهتزاز وإن الإشعار يفضل على الشاشة.
// بتتخزن في localStorage (عشان الواجهة تقراها) وفي كاش 'ava-push' (لأن الـservice worker مابيقراش localStorage).
// الصوت نفسه مش من الويب — أندرويد بيمنع تحديد نغمة من الويب، فالنغمة بتتظبط من إعدادات الموبايل.
export const VIB_OPTIONS = [
  ['none', 'بدون'],
  ['short', 'قصير'],
  ['medium', 'متوسط'],
  ['long', 'طويل'],
]
const PREF_LS = 'ava.notif.prefs.v1'
const PREF_CACHE = '/notif-prefs'
const PREF_DEF = { vib: 'short', stay: false }

export function getNotifPrefs() {
  try {
    const j = JSON.parse(localStorage.getItem(PREF_LS) || 'null')
    if (j && typeof j === 'object') return { ...PREF_DEF, ...j }
  } catch { /* ignore */ }
  return { ...PREF_DEF }
}

export async function saveNotifPrefs(patch) {
  const next = { ...getNotifPrefs(), ...(patch || {}) }
  try { localStorage.setItem(PREF_LS, JSON.stringify(next)) } catch { /* ignore */ }
  await syncNotifPrefs(next)
  return next
}

// كتابة التفضيلات في الكاش اللي الـservice worker بيقراه وقت وصول الإشعار
export async function syncNotifPrefs(prefs) {
  try {
    if (typeof caches === 'undefined') return false
    const c = await caches.open('ava-push')
    await c.put(PREF_CACHE, new Response(JSON.stringify(prefs || getNotifPrefs()), { headers: { 'Content-Type': 'application/json' } }))
    return true
  } catch { return false }
}

export async function pushHeal() {
  if (!pushSupported()) return false
  listenResub()
  try {
    // تفضيلات الإشعار تتحدّث في الكاش مع كل فتحة، عشان الـservice worker يلاقيها
    syncNotifPrefs().catch(() => false)
    if (Notification.permission !== 'granted') return false
    // اشتراك جدده الـservice worker وهو التطبيق مقفول: نرفعه للسيرفر
    await savePendingSub()
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    if (sub && sameKey(sub)) {
      // نفس المفتاح بس الـendpoint ممكن يكون اتغيّر — نحفظه في كل فتحة عشان الداتابيز تفضل مظبوطة
      await saveSub(sub)
      return false
    }
    if (sub) {
      await dropSub(sub.endpoint, 'stale')
      try { await sub.unsubscribe() } catch { /* ignore */ }
    }
    await pushEnable()
    return true
  } catch {
    return false
  }
}

// بنمسح صف الاشتراك من السيرفر كمان، مش بس من الجهاز، عشان عدّاد «مين مفعّل الإشعارات» يفضل مظبوط
async function dropSub(endpoint, why) {
  if (why) diag('push_off', { why })
  if (!isConfigured || !endpoint) return
  try {
    const r = await supabase.rpc('push_unsub', { p_endpoint: endpoint })
    if (!r.error) return
  } catch { /* ignore */ }
  try { await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint) } catch { /* ignore */ }
}

export async function pushDisable() {
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (sub) {
    const ep = sub.endpoint
    await dropSub(ep, 'user')
    await sub.unsubscribe()
  }
  return true
}

// اسم العضو الأول وحالة «اسم العضو في الإشعار» في كاش صغير بيقراه الـservice worker.
// الإشعار نفسه بيتبعت من السيرفر، والسويتش هو اللي بيحط الاسم: «يا عوني، آية النهاردة…»
// (الاسم في كاش عشان السويتش مايحتاجش نت ولا جلسة وقت ما الإشعار يوصل)
export async function saveWho(patch) {
  try {
    if (typeof caches === 'undefined' || !patch) return
    const c = await caches.open('ava-who')
    let cur = {}
    try {
      const r = await c.match('/whoami')
      if (r) cur = await r.json()
    } catch { /* أول مرة */ }
    const next = { ...cur, ...patch }
    await c.put('/whoami', new Response(JSON.stringify(next), { headers: { 'Content-Type': 'application/json' } }))
  } catch { /* مش مشكلة: الاسم في الإشعار مش أساسي */ }
}

// إرسال إشعار لمجموعة أعضاء على دفعات صغيرة.
// السبب: نداء واحد لعدد كبير بيعدّي مهلة الـ15 ثانية في التطبيق، فالطلب بيتقطع
// والشاشة تقول «ماتبعثش» والدالة تكون لسه بتشتغل. الدفعات بتخلّي كل نداء قصير،
// والشاشة تعرف بالظبط كام اتبعت وكام فشل.
// بيرجّع: { total, ok, sent, skipped, failed } — ok = عدد الأعضاء اللي عندهم جهاز واتبعتلهم،
// sent = عدد الأجهزة اللي السيرفر قال إنه بعتلها، skipped = أعضاء مالهمش اشتراك، failed = ids اللي فشلت.
export async function sendPushBatched(ids = [], { title, body, size = 20, onProgress, hasDevice } = {}) {
  const list = [...new Set((ids || []).filter(Boolean))]
  // عضو مالوش ولا اشتراك مش بيتبعتله حاجة أصلاً — بنستثنيه بدل ما نعدّه «اتبعتله»
  const has = typeof hasDevice === 'function' ? hasDevice : (x) => (hasDevice ? hasDevice.has(x) : true)
  const targets = list.filter(has)
  const skipped = list.length - targets.length
  const failed = []
  let ok = 0
  let sent = 0
  for (let i = 0; i < targets.length; i += size) {
    const chunk = targets.slice(i, i + size)
    try {
      const r = await supabase.functions.invoke('daily-push', { body: { mode: 'manual', member_ids: chunk, title, body } })
      if (r.error) failed.push(...chunk)
      else {
        ok += chunk.length
        sent += Number(r.data?.sent) || 0
      }
    } catch {
      failed.push(...chunk)
    }
    if (onProgress) onProgress({ done: Math.min(i + size, targets.length), total: targets.length, ok, sent, failed: failed.length })
  }
  return { total: list.length, ok, sent, skipped, failed }
}
