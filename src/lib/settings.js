import { supabase, isConfigured } from './supabase.js'
import { readCache, writeCache } from './net.js'

// إعدادات الموقع من لوحة الأدمن (site_settings): مفاتيح hide_* بتخفي أقسام،
// announce_text شريط إعلان، custom_sections أقسام مخصصة.
let cached = null

export async function loadSettings() {
  if (cached) return cached
  const saved = readCache('settings')
  cached = saved || {}
  if (!isConfigured || !supabase) return cached
  try {
    const { data, error } = await supabase.from('site_settings').select('key,value')
    if (!error && data) {
      const S = {}
      data.forEach((x) => {
        S[x.key] = x.value || ''
      })
      cached = S
      writeCache('settings', S)
    }
  } catch {
    /* نفضل على المحفوظ */
  }
  return cached
}

export function customSections(S) {
  try {
    const arr = Array.isArray(S.custom_sections) ? S.custom_sections : JSON.parse(S.custom_sections || '[]')
    return Array.isArray(arr) ? arr.filter((c) => c && c.visible !== false && c.title) : []
  } catch {
    return []
  }
}

// روابط ملفات التخزين العامة (site-media)
export function media(p) {
  if (!p) return ''
  const base = import.meta.env.VITE_SUPABASE_URL
  return `${base}/storage/v1/object/public/site-media/${String(p).split('/').map(encodeURIComponent).join('/')}`
}
