import { supabase } from './supabase.js'
import { makeZip } from './zip.js'

// بيانات عضو واحد من الداتا بيز (دالة آمنة للأمين بس)
export async function memberExport(id) {
  const { data, error } = await supabase.rpc('staff_export_member', { p_id: id })
  if (error) throw error
  return data
}

// حذف نهائي (دالة آمنة للأمين بس) — بترجع عدد الصفوف المحذوفة وملفاتStorage
export async function memberDelete(id) {
  const { data, error } = await supabase.rpc('staff_delete_member', { p_id: id })
  if (error) throw error
  return data
}

export async function graduateMany(ids, year) {
  if (!ids.length) return
  const { error } = await supabase.from('members').update({ graduated_year: year }).in('id', ids)
  if (error) throw error
}

export async function ungraduateOne(id) {
  const { error } = await supabase.from('members').update({ graduated_year: null }).eq('id', id)
  if (error) throw error
}

async function fetchFile(bucket, path) {
  const s = await supabase.storage.from(bucket).createSignedUrl(path, 300)
  if (s.error || !s.data?.signedUrl) return null
  try {
    const r = await fetch(s.data.signedUrl)
    if (!r.ok) return null
    return new Uint8Array(await r.arrayBuffer())
  } catch {
    return null
  }
}

const enc = new TextEncoder()

export function safeName(s) {
  return (
    String(s || '')
      .replace(/[\\/:*?"<>|\n\r\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60) || 'عضو'
  )
}

const cairoDate = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })

function readme(d) {
  const m = d.member || {}
  const t = d.tables || {}
  const n = Object.entries(t).reduce((a, [, v]) => a + (Array.isArray(v) ? v.length : 0), 0)
  return [
    'نسخة بيانات عضو — أسرة آڤا مينا',
    '',
    `الاسم: ${m.full_name || ''}`,
    `الهاتف: ${m.phone || ''}`,
    m.email ? `الإيميل: ${m.email}` : '',
    m.year ? `الفرقة: ${m.year}` : '',
    m.department ? `القسم: ${m.department}` : '',
    m.graduated_year ? `سنة التخرج: ${m.graduated_year}` : '',
    `وقت النسخة: ${d.exported_at || ''}`,
    '',
    `الملف data.json فيه كل بياناته: بياناته الأساسية و${n} سجل مرتبط بيه (حضور، ملاحظات، اختبارات، قصص، تسليمات، إلخ).`,
    'مجلد "ملفات" فيه صوره وبوستراته وأي ملفات رفعها.',
    '',
    'النسخة دي خاصة — متشاركهاش على نت عام. احتفظ بيها على جهازك أو درايف خاص.',
  ]
    .filter(Boolean)
    .join('\n')
}

// يبني ملف ZIP فيه بيانات عضو أو أكتر + ملفاتهم
export async function buildMembersZip(members, onStep) {
  const entries = []
  const used = new Set()
  let i = 0
  for (const m of members) {
    i++
    onStep?.(`بجهّز بيانات ${m.full_name} (${i}/${members.length})`)
    const d = await memberExport(m.id)
    let base = safeName(d?.member?.full_name || m.full_name)
    if (used.has(base)) base = `${base} (${String(m.id).slice(0, 4)})`
    used.add(base)
    entries.push({ name: `${base}/data.json`, data: enc.encode(JSON.stringify(d, null, 1)) })
    entries.push({ name: `${base}/اقرأني.txt`, data: enc.encode(readme(d)) })
    let k = 0
    for (const f of d.files || []) {
      const bytes = await fetchFile(f.bucket, f.path)
      if (!bytes) continue
      k++
      const fn = String(f.path).split('/').pop() || `file-${k}`
      entries.push({ name: `${base}/ملفات/${f.bucket}/${fn}`, data: bytes })
    }
    onStep?.(`خلصت ${m.full_name} — ${k} ملف`)
  }
  onStep?.('بضغط الملف...')
  return makeZip(entries)
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

// علامة "اتعملت نسخة" للعضو — عشان الحذف يبقى مقفول لحد ما النسخة تتنزّل
const KEY = (id) => `ava:exp:${id}`
export function markExported(id) {
  try {
    sessionStorage.setItem(KEY(id), new Date().toISOString())
  } catch {
    /* ignore */
  }
}
export function isExported(id) {
  try {
    const v = sessionStorage.getItem(KEY(id))
    if (!v) return false
    return Date.now() - new Date(v).getTime() < 12 * 3600 * 1000
  } catch {
    return false
  }
}

export async function exportMembers(members, onStep) {
  const blob = await buildMembersZip(members, onStep)
  const name = members.length === 1 ? `بيانات-${safeName(members[0].full_name)}-${cairoDate()}.zip` : `بيانات-${members.length}-أعضاء-${cairoDate()}.zip`
  saveBlob(blob, name)
  members.forEach((m) => markExported(m.id))
  return name
}

// بيمسح ملفات العضو من التخزين بعد ما الصفوف تتشال
export async function removeMemberFiles(files) {
  const byBucket = {}
  for (const f of files || []) {
    if (!f?.bucket || !f?.path) continue
    ;(byBucket[f.bucket] = byBucket[f.bucket] || []).push(f.path)
  }
  let n = 0
  for (const [bucket, paths] of Object.entries(byBucket)) {
    for (let i = 0; i < paths.length; i += 100) {
      const chunk = paths.slice(i, i + 100)
      const { error } = await supabase.storage.from(bucket).remove(chunk)
      if (!error) n += chunk.length
    }
  }
  return n
}

export async function deleteMembers(members, onStep) {
  const out = []
  let i = 0
  for (const m of members) {
    i++
    onStep?.(`بمسح ${m.full_name} (${i}/${members.length})`)
    const r = await memberDelete(m.id)
    const files = await removeMemberFiles(r?.files)
    out.push({ id: m.id, name: m.full_name, deleted: r?.deleted || {}, files })
  }
  return out
}

// الإيميل الواحد ممكن يبقى على أكتر من صف في الأعضاء (تسجيل قديم وتسجيل جديد بنفس الإيميل).
// بناخد أقدم صف = أول تسجيل، عشان اسم الخادم ما يتلخبطش مع صف تاني خد نفس الإيميل.
export function membersByEmail(members = []) {
  const map = new Map()
  for (const m of members) {
    const e = String(m.email || '').trim().toLowerCase()
    if (!e) continue
    const prev = map.get(e)
    if (!prev) { map.set(e, m); continue }
    const a = Date.parse(prev.created_at || '') || Number.MAX_SAFE_INTEGER
    const b = Date.parse(m.created_at || '') || Number.MAX_SAFE_INTEGER
    if (b < a) map.set(e, m)
  }
  return map
}
