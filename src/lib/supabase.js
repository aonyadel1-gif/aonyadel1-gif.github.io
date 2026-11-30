import { createClient } from '@supabase/supabase-js'
import { fetchWithTimeout } from './net.js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// لو الإعدادات غير موجودة، التطبيق بيشتغل ببيانات تجريبية بدل ما يقع.
export const isConfigured = Boolean(url && key && !url.includes('YOUR-PROJECT'))

export const supabase = isConfigured
  ? createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      // كل طلب ليه مهلة، عشان النت الضعيف ميعلّقش الشاشة
      // الرفع (storage) بيحتاج وقت أطول بكتير من باقي الطلبات (صور الموبايل كبيرة والنت ضعيف)
      global: { fetch: (input, init) => fetchWithTimeout(input, init, /\/storage\/v1\/object\//.test(String(input?.url || input)) && /^(POST|PUT)$/i.test(init?.method || 'GET') ? 180000 : 15000) },
    })
  : null
