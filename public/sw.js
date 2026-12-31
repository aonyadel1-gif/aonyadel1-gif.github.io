// Service worker: بيخلّي التطبيق يفتح ويشتغل على النت الضعيف أو من غير نت.
// بيانات Supabase ما بتتخزنش هنا (عشان بيانات الأعضاء والدخول ما تتعرضش من كاش قديم).

const VERSION = 'ava-v43'
const SHELL = ['/index.html', '/offline.html', '/logo.webp', '/logo-192.png', '/badge-96.png', '/manifest.webmanifest']

// كل ملفات /assets (الشاشات الكسولة كمان) عشان التطبيق يفتح بدون نت. لو فشل ده ما بيوقفش التثبيت.
async function precacheAssets(cache) {
  try {
    const res = await fetch('/assets-list.json', { cache: 'no-cache' })
    if (!res.ok) return
    let list = await res.json()
    // منزّلش حاجات الأدمن وملفات PDF في الخلفية لكل الأعضاء (بتاخد ميجابايتات على الداتا)
    list = list.filter((u) => !/\/assets\/(Admin-|pdf\.worker|pdf\.min)/.test(u))
    for (let i = 0; i < list.length; i += 4) {
      await Promise.all(list.slice(i, i + 4).map((u) => cache.add(u).catch(() => {})))
    }
  } catch { /* ignore */ }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL).then(() => precacheAssets(cache)))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      // الصفحة المفتوحة بنفسها بتتحمّل تاني (بعد ما تتأكد إنه مش بيختار ملف)، مفيش إجبار من هنا
      .then(() => self.clients.claim()),
  )
})

function isSupabase(url) {
  return url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.supabase.in')
}

function timeout(promise, ms) {
  return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))])
}

// ملفات الـ build (أسماؤها فيها hash): بنرجعها من الكاش على طول
async function cacheFirst(req) {
  const hit = await caches.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) (await caches.open(VERSION)).put(req, res.clone())
  return res
}

// الخطوط والملفات الثابتة: بنرجع اللي في الكاش فوراً، ونحدّثه من النت في الخلفية
async function staleWhileRevalidate(req) {
  const cache = await caches.open(VERSION)
  const hit = await cache.match(req)
  const network = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone())
      return res
    })
    .catch(() => hit)
  return hit || network
}

// فتح الصفحة: النت الأول بمهلة، ولو اتأخر أو مفيش نت نفتح النسخة المحفوظة
async function networkFirst(req, ms) {
  const cache = await caches.open(VERSION)
  try {
    const res = await timeout(fetch(req, { cache: 'no-cache' }), ms)
    if (res.ok) cache.put(req, res.clone())
    return res
  } catch {
    // مفيش نت: نفتح النسخة المحفوظة من التطبيق، ولو مفيش، صفحة "مفيش نت" المحفوظة
    const hit = (await cache.match(req)) || (await cache.match('/index.html'))
    if (hit) return hit
    const offline = (await cache.match('/offline.html')) || (await caches.match('/offline.html'))
    if (offline) return offline
    return new Response('', { status: 504, statusText: 'offline' })
  }
}

// اسم العضو: التطبيق بيحفظ الاسم الأول في كاش صغير لما العضو يفتح التطبيق،
// والإشعار جاي من السيرفر، فهنا بنحوّله لاسم صاحبه: «يا عوني، آية النهاردة…».
// لو الأمين قفل «اسم العضو في الإشعار» من اللوحة، بنسيب النص زي ما هو.
async function who() {
  try {
    const c = await caches.open('ava-who')
    const r = await c.match('/whoami')
    if (r) return (await r.json()) || {}
  } catch { /* مش مشكلة */ }
  return {}
}

// {name} في أي قالب، وكمان اسم العضو في أول إشعار اليوم لو النص مش بيبدأ بـ«يا»
async function personalize(t, tag) {
  const s = t || ''
  if (!s) return s
  const w = await who()
  if (w.on === false) return s
  const nm = String(w.name || '').trim()
  if (!nm) return s.split('{name}').join('')
  if (s.indexOf('{name}') >= 0) return s.split('{name}').join(nm)
  if (tag === 'daily' && s.indexOf('يا ') !== 0) return 'يا ' + nm + '، ' + s
  return s
}

// ---------------------------------------------------------------------------
// شكل الإشعار على الموبايل
//   أيقونة الأسرة (الشعار على الليموني) + لون الإشعار + صورة كبيرة + زرارين.
//   اللي بيتحكم فيه من هنا: الأيقونة، الصورة، النص، الأزرار، الاهتزاز.
//   اللي بيرسمه الموبايل نفسه ومش من إيدنا: شكل الكارت، لونه، الخط، وقت الوصول.
//   على الآيفون: الأيقونة والصورة والأزرار مش بتظهر — العنوان والنص بس (زي الأول).
// ---------------------------------------------------------------------------
const LIME = '#c9f24d'
const ICON = '/push-icon-192.png'   // الشعار على مربع ليموني
const BADGE = '/badge-96.png'       // الشكل الأبيض اللي بيظهر في شريط الحالة
const CARD = '/push-card.png'       // كارت الأسرة اللي بيظهر تحت النص لو مفيش صورة من اللوحة
const KIND_CARD = { daily: 1, verse: 1 }

// النص في الإشعار: أول فقرة بس، وبحد أقصى ١٢٠ حرف. النص الكامل بيفضل زي ما هو في صندوق الإشعارات جوه التطبيق.
function clip(t, max) {
  // أول سطر/فقرة بس: آية النهارده تفضل لوحدها، والسؤال والقصة بيفضلوا في صندوق الإشعارات جوه التطبيق
  const first = String(t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean)[0] || ''
  const s = first.replace(/\s+/g, ' ').trim()
  if (s.length <= max) return s
  const cut = s.slice(0, max)
  const sp = cut.lastIndexOf(' ')
  return (sp > max * 0.55 ? cut.slice(0, sp) : cut).replace(/[،,:؛.\-—]+$/, '') + '…'
}

// الأزرار: أندرويد بيرسمها ويعرض ٢ بالكتير. الآيفون مش بيعرضها، فمنسيبها لو الجهاز مش بيدعمها.
const READ_HEARD = { daily: 1, verse: 1 }
function pushActions(tag, canMarkRead) {
  try {
    // أندرويد: Notification.maxActions = 2. آيفون: مش موجود، وبيتجاهل الأزرار لو اتبعتت.
    const max = typeof Notification !== 'undefined' && typeof Notification.maxActions === 'number' ? Notification.maxActions : 2
    if (!max) return null
    // «سمعت» معناها تعليم الإشعار مقروء، فبتظهر مع أي إشعار ليه سطر في التطبيق
    const list = canMarkRead || READ_HEARD[tag]
      ? [{ action: 'read', title: 'اقرأ' }, { action: 'heard', title: 'سمعت' }]
      : [{ action: 'read', title: 'اقرأ' }]
    return list.slice(0, max)
  } catch {
    return null
  }
}

// «سمعت»: الإشعار بيتشال من الشريط من غير ما التطبيق يتفتح، والقراءة بتتسجل في طابور
// والتطبيق بيفضّي الطابور أول ما يتفتح (pushRead.js) — فمفيش أي كتابة على السيرفر من غير جلسة العضو.
const QUEUE_CACHE = 'ava-push'
async function queueHeard(id) {
  if (!id) return
  try {
    const c = await caches.open(QUEUE_CACHE)
    let list = []
    try {
      const r = await c.match('/read-queue')
      if (r) list = (await r.json()) || []
    } catch { /* أول مرة */ }
    if (!Array.isArray(list)) list = []
    if (!list.some((x) => x && x.id === id)) list.push({ id, at: Date.now() })
    if (list.length > 100) list = list.slice(-100)
    await c.put('/read-queue', new Response(JSON.stringify(list), { headers: { 'content-type': 'application/json' } }))
  } catch { /* الكاش مش متاح — مش مشكلة */ }
}

// تفضيلات الإشعار اللي العضو بيظبطها من التطبيق (اهتزاز + إن الإشعار يفضل على الشاشة).
// التطبيق بيكتبها في كاش 'ava-push' لأن الـservice worker مابيقراش localStorage.
const VIB = {
  none: [],
  short: [120, 90, 120],
  medium: [220, 120, 220, 120, 220],
  long: [320, 140, 320, 140, 320, 140, 320],
}
async function notifPrefs() {
  try {
    const c = await caches.open('ava-push')
    const r = await c.match('/notif-prefs')
    if (r) return (await r.json()) || {}
  } catch { /* الكاش مش متاح */ }
  return {}
}

// إشعارات آية اليوم وسؤال اليوم
self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    d = { body: e.data ? e.data.text() : '' }
  }
  const kind = d.tag || 'daily'
  const opts = {
    body: d.body || '',
    icon: ICON,
    badge: BADGE,
    color: LIME,
    silent: false, // مهم: من غيرها أندرويد ممكن يعرضها من غير صوت
    vibrate: [120, 90, 120], // نبضتين قصيرتين (أندرويد بس)
    timestamp: Date.now(),
    dir: 'rtl',
    lang: 'ar',
    // كل إشعار ليه tag خاص بيه، عشان الجديد ما يستبدلش اللي قبله في شريط الإشعارات
    tag: d.tag && d.tag !== 'daily' ? d.tag : 'ava-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    renotify: true,
    data: { url: d.url || '/index.html' },
  }
  opts.data = { url: opts.data.url, id: d.id || '', go: d.go || '', item: d.item || '' }
  if (d.image) opts.image = d.image
  else if (d.image_url) opts.image = d.image_url
  else if (KIND_CARD[kind]) opts.image = CARD
  const acts = pushActions(kind, !!d.id)
  if (acts) opts.actions = acts
  e.waitUntil(
    Promise.all([
      (async () => {
        // تفضيلات الجهاز: الاهتزاز اللي العضو اختاره، وهل الإشعار يفضل لحد ما يتصرف
        const pref = await notifPrefs()
        if (pref && VIB[pref.vib]) opts.vibrate = VIB[pref.vib]
        if (pref && pref.stay) opts.requireInteraction = true
        const title = await personalize(d.title || 'أسرة آڤا مينا', kind)
        opts.body = await personalize(opts.body, kind)
        await self.registration.showNotification(clip(title, 64), { ...opts, body: clip(opts.body, 120) })
      })(),
      // رقم/نقطة على أيقونة التطبيق (لو الجهاز بيدعمها)
      (async () => {
        try {
          if (self.navigator && self.navigator.setAppBadge) await self.navigator.setAppBadge(Math.max(1, d.badge || 1))
        } catch { /* مش مدعوم */ }
      })(),
    ]),
  )
})
// كروم بيغيّر الاشتراك من نفسه أحيانًا (تحديث المتصفح، إعادة تثبيت، مسح بيانات الموقع).
// من غير المعالج ده الاشتراك القديم بيموت في صمت والجديد ما بيتسجّلش، والإشعارات تقف للجهاز ده.
// بنعيد الاشتراك هنا، ونحفظ الجديد في كاش، والتطبيق بيرفعه للسيرفر أول ما يفتح.
const PUSH_PUB = 'BBQYsBo1KOwmPk7pqlEukqHqTPk3erk1R8hBbyBswD9udN5XJscQy1u0UnJgWKmo7i6E0D4_PLgDloyXgqjfNFY'
function b64ToU8(s) {
  const p = '='.repeat((4 - (s.length % 4)) % 4)
  const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'))
  const u = new Uint8Array(b.length)
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i)
  return u
}

self.addEventListener('pushsubscriptionchange', (e) => {
  e.waitUntil((async () => {
    try {
      const sub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64ToU8(PUSH_PUB),
      })
      const j = sub.toJSON()
      try {
        const c = await caches.open('ava-push')
        await c.put('/pending-sub', new Response(JSON.stringify(j), { headers: { 'content-type': 'application/json' } }))
      } catch { /* الكاش مش متاح */ }
      const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const cl of cs) { try { cl.postMessage({ type: 'ava-push-resub', sub: j }) } catch { /* ignore */ } }
    } catch { /* مش قادرين نعيد الاشتراك دلوقتي — التطبيق هيصلحه لما يفتح */ }
  })())
})

self.addEventListener('notificationclick', (e) => {
  // «سمعت»: يتشال من الشريط ويتعلم مقروء من غير ما يفتح التطبيق
  const heardId = (e.notification.data && e.notification.data.id) || ''
  if (e.action === 'heard') {
    e.notification.close()
    e.waitUntil(queueHeard(heardId))
    return
  }
  e.notification.close()
  const u = new URL((e.notification.data && e.notification.data.url) || '/index.html', self.registration.scope).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      const q = new URL(u).searchParams
      for (const c of cs) {
        if ('focus' in c) {
          try { c.postMessage({ type: 'ava-go', go: q.get('go') || '', item: q.get('item') || '' }) } catch { /* ignore */ }
          return c.focus()
        }
      }
      return self.clients.openWindow(u)
    }),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (isSupabase(url)) return
  if (req.headers.has('range')) return

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, 6000))
    return
  }

  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(req))
    return
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(req))
  }
})
