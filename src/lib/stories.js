import { supabase } from './supabase.js'

// ستوري الأسرة: صورة أو فيديو (لحد دقيقة) أو كلام على خلفية غامقة، بتختفي لوحدها بعد 24 ساعة.
export const STORY_BUCKET = 'story-media'
export const STORY_BG = [
  ['#1b1035', 'بنجر'],
  ['#0e2233', 'كحلي'],
  ['#12241f', 'أخضر'],
  ['#2a0f1e', 'نبيتي'],
  ['#241a06', 'ذهبي'],
  ['#101014', 'أسود'],
]

export function storyUrl(path) {
  if (!path) return ''
  try {
    return supabase.storage.from(STORY_BUCKET).getPublicUrl(path).data.publicUrl || ''
  } catch {
    return ''
  }
}

export async function listStories() {
  const { data, error } = await supabase.rpc('story_list')
  if (error) throw error
  return data || []
}

export async function markSeen(id) {
  try {
    await supabase.rpc('story_seen', { p_id: id })
  } catch {
    /* مش مهم لو مافيش نت */
  }
}

export async function toggleHeart(id, on) {
  const { data, error } = await supabase.rpc('story_heart', { p_id: id, p_on: on })
  if (error) throw error
  return Number(data || 0)
}

export async function sendReply(id, body) {
  const { error } = await supabase.rpc('story_reply', { p_id: id, p_body: body })
  if (error) throw error
}

export async function adminStories() {
  const { data, error } = await supabase.rpc('story_admin')
  if (error) throw error
  return data || []
}

// عدّادات الستوريهات اللي أنا صاحبها بس (المشاهدات + القلوب)
export async function myStoryStats() {
  try {
    const { data } = await supabase.rpc('story_mine_stats')
    const map = {}
    ;(data || []).forEach((r) => {
      map[r.id] = { views: Number(r.views) || 0, hearts: Number(r.hearts) || 0 }
    })
    return map
  } catch {
    return {}
  }
}

// مين شاف ومين عمل قلب على ستوري أنا صاحبها (السيرفر بيرفض لو مش صاحبها)
export async function storyPeople(id) {
  const { data, error } = await supabase.rpc('story_people', { p_id: id })
  if (error) throw error
  const d = data || {}
  return { views: Number(d.views) || 0, hearts: Number(d.hearts) || 0, people: Array.isArray(d.people) ? d.people : [] }
}

export async function addStory({ kind, media, text, bg, caption }) {
  const { data, error } = await supabase.rpc('story_add', {
    p_kind: kind,
    p_media: media || null,
    p_text: text || null,
    p_bg: bg || null,
    p_caption: caption || null,
  })
  if (error) throw error
  return data
}

export async function delStory(id) {
  const { data, error } = await supabase.rpc('story_del', { p_id: id })
  if (error) throw error
  if (data) {
    try {
      await supabase.storage.from(STORY_BUCKET).remove([data])
    } catch {
      /* الملف ممكن يكون اتشال خلاص */
    }
  }
}

// بنمسح الستوريهات اللي عدى عليها 24 ساعة وبنشيل ملفاتها من المساحة
export async function purgeStories() {
  try {
    const { data } = await supabase.rpc('story_purge')
    const paths = (data || []).filter(Boolean)
    if (paths.length) await supabase.storage.from(STORY_BUCKET).remove(paths)
    return paths.length
  } catch {
    return 0
  }
}

export async function uploadStoryFile(blob, ext) {
  const path = `${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(STORY_BUCKET).upload(path, blob, {
    contentType: blob.type || 'application/octet-stream',
  })
  if (error) throw error
  return path
}

export function timeLeft(expiresAt) {
  const ms = new Date(expiresAt).getTime() - Date.now()
  if (ms <= 0) return 'خلصت'
  let h = Math.floor(ms / 3600000)
  let m = Math.round((ms % 3600000) / 60000)
  if (m === 60) { h += 1; m = 0 }
  if (h >= 1) return `باقي ${h} س ${m ? m + ' د' : ''}`.trim()
  return `باقي ${Math.max(1, m)} د`
}

export function sinceText(iso) {
  const t = new Date(iso).getTime()
  // لو التاريخ مش موجود أو مش صالح (صف قديم أو بيانات ناقصة) منطلعش «NaN»
  if (!Number.isFinite(t)) return 'من قليل'
  const ms = Math.max(0, Date.now() - t)
  const m = Math.floor(ms / 60000)
  if (m < 1) return 'الآن'
  if (m < 60) return `${m} د`
  const h = Math.floor(m / 60)
  if (h >= 24) return `${Math.floor(h / 24)} ي`
  return `${h} س`
}
