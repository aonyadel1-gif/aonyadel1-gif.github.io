import { supabase, isConfigured } from './supabase.js'

// إشعارات آية اليوم وسؤال اليوم (Web Push) - نفس مفتاح وتخزين التطبيق القديم
const PUSH_PUB = 'BAWvii4WV0gSEFAEvsjAXQrtTBR4qVGhcNMOHqP-rpGfg2BnG_6ALRNhZkBCxvU5w178FyMTwL3tC1EoZ3_7nVs'

function b64ToU8(s) {
  const p = '='.repeat((4 - (s.length % 4)) % 4)
  const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'))
  const u = new Uint8Array(b.length)
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i)
  return u
}

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && /^https?:$/.test(location.protocol)

export async function pushState() {
  if (!pushSupported()) return 'unsupported'
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'on' : 'off'
}

export async function pushEnable() {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('denied')
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(PUSH_PUB) }))
  if (isConfigured) {
    const j = sub.toJSON()
    let { error } = await supabase.rpc('save_push_subscription', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth })
    if (error) {
      ;({ error } = await supabase
        .from('push_subscriptions')
        .upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint', ignoreDuplicates: true }))
    }
    if (error) throw error
  }
  return true
}

export async function pushDisable() {
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (sub) await sub.unsubscribe()
  return true
}
