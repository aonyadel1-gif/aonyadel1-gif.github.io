// Service worker: بيخلّي التطبيق يفتح ويشتغل على النت الضعيف أو من غير نت.
// بيانات Supabase ما بتتخزنش هنا (عشان بيانات الأعضاء والدخول ما تتعرضش من كاش قديم).

const VERSION = 'ava-v32'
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

// إشعارات آية اليوم وسؤال اليوم
self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    d = { body: e.data ? e.data.text() : '' }
  }
  const opts = {
    body: d.body || '',
    icon: '/logo-192.png',
    badge: '/badge-96.png',
    dir: 'rtl',
    lang: 'ar',
    // كل إشعار ليه tag خاص بيه، عشان الجديد ما يستبدلش اللي قبله في شريط الإشعارات
    tag: d.tag && d.tag !== 'daily' ? d.tag : 'ava-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    renotify: true,
    data: { url: d.url || '/index.html' },
  }
  if (d.image) opts.image = d.image
  e.waitUntil(
    Promise.all([
      (async () => {
        const title = await personalize(d.title || 'أسرة آڤا مينا', d.tag || 'daily')
        opts.body = await personalize(opts.body, d.tag || 'daily')
        await self.registration.showNotification(title, opts)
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
self.addEventListener('notificationclick', (e) => {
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
