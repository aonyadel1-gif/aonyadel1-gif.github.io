// عميل Supabase مبني من الموديولات الصغيرة بدل الحزمة الكبيرة كلها.
// السبب: الحزمة الكاملة بتجرّ معاها الـ realtime (websocket) والتطبيق مش بيستخدمه خالص،
// فبنستغنى عنه وبنوفّر وزن في أول تحميل. نفس الشكل بالظبط: from / rpc / auth / storage / functions.
import { PostgrestClient } from '@supabase/postgrest-js'
import { GoTrueClient } from '@supabase/auth-js'
import { StorageClient } from '@supabase/storage-js'
import { FunctionsClient } from '@supabase/functions-js'
import { fetchWithTimeout } from './net.js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// لو الإعدادات غير موجودة، التطبيق بيشتغل ببيانات تجريبية بدل ما يقع.
export const isConfigured = Boolean(url && key && !url.includes('YOUR-PROJECT'))

// نفس مهلة الطلبات القديمة: الرفع وقت أطول بكتير من باقي الطلبات
const timedFetch = (input, init) => {
  const target = String(input?.url || input || '')
  const method = String(init?.method || 'GET').toUpperCase()
  const isUpload = /\/storage\/v1\/object\//.test(target) && (method === 'POST' || method === 'PUT')
  return fetchWithTimeout(input, init, isUpload ? 180000 : 15000)
}

// مفتاح الجلسة لازم يفضل نفسه بالحرف اللي كان في النسخة القديمة،
// وإلا كل الأعضاء المسجلين هيتطردوا برة ويلزمهم يدخلوا تاني.
const projectRef = url ? new URL(url).hostname.split('.')[0] : 'local'
const storageKey = `sb-${projectRef}-auth-token`

let clients = null
let token = null

function build(accessToken) {
  token = accessToken || null
  const headers = {
    apikey: key,
    Authorization: `Bearer ${token || key}`,
  }
  const postgrest = new PostgrestClient(`${url}/rest/v1`, { headers, fetch: timedFetch })
  const storageClient = new StorageClient(`${url}/storage/v1`, headers, timedFetch)
  const functionsClient = new FunctionsClient(`${url}/functions/v1`, { headers, fetch: timedFetch })
  clients = { postgrest, storageClient, functionsClient }
}

if (isConfigured) build(null)

const auth = isConfigured
  ? new GoTrueClient({
      url: `${url}/auth/v1`,
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      fetch: timedFetch,
      storageKey,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    })
  : null

if (auth) {
  // كل ما الجلسة تتغير (دخول، خروج، تجديد توكن) نبني العملاء بالتوكن الجديد
  auth.onAuthStateChange((_event, session) => {
    build(session?.access_token || null)
  })
  auth.getSession().then(({ data }) => {
    if (data?.session?.access_token) build(data.session.access_token)
  }, () => {})
}

export const supabase = isConfigured
  ? {
      supabaseUrl: url,
      supabaseKey: key,
      auth,
      from: (table) => clients.postgrest.from(table),
      rpc: (fn, args) => clients.postgrest.rpc(fn, args),
      storage: { from: (bucket) => clients.storageClient.from(bucket) },
      functions: { invoke: (name, opts) => clients.functionsClient.invoke(name, opts) },
    }
  : null
