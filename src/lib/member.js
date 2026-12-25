import { useEffect, useState } from 'react'
import { supabase, isConfigured } from './supabase.js'
import { useStore } from './store.jsx'

const BUCKET = 'member-photos'
let ensured = null // آخر حساب أمين اتأكدنا من ربطه ببياناته

// الجنس في الداتابيز بالعربي (ولد / بنت)، والفورم بيستخدم female / male
export const GENDER_TO_DB = { female: 'بنت', male: 'ولد' }
export const GENDER_FROM_DB = { بنت: 'female', ولد: 'male' }

export function newMemberId() {
  return crypto.randomUUID()
}

// صف العضو المربوط بالحساب الحالي (الدالة my_member بترجع صفه هو بس)
export async function fetchMe() {
  if (!isConfigured || !supabase) return null
  const { data, error } = await supabase.rpc('my_member')
  if (error) throw error
  const me = data?.[0] || null
  if (!me) return null
  const ok = await supabase.rpc('my_entry_ok')
  if (ok.error) throw ok.error
  const full = { ...me, entry_ok: ok.data === true }
  saveMeCache(full)
  return full
}

// بياناتي أنا بس على جهازي: عشان صفحتي تفتح من غير نت
const MKEY = 'ava.me.v1'
let curUid = null
function saveMeCache(me) {
  try { if (curUid) localStorage.setItem(MKEY, JSON.stringify({ uid: curUid, me, ts: Date.now() })) } catch { /* ignore */ }
}
export function readMeCache(uid) {
  try { const c = JSON.parse(localStorage.getItem(MKEY) || 'null'); return c && c.uid === uid ? c : null } catch { return null }
}
export function clearMeCache() { try { localStorage.removeItem(MKEY) } catch { /* ignore */ } }

async function signedPhoto(path) {
  if (!path || !supabase) return null
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
  return error ? null : data.signedUrl
}

// صورتي محفوظة على جهازي: عشان صورتي تظهر في الرئيسية من غير نت
const PHOTO_CACHE = 'ava-photo-v1'
const photoKey = (path) => location.origin + '/__ava_photo/' + encodeURIComponent(path)
async function savePhoto(path, url) {
  try {
    const c = await caches.open(PHOTO_CACHE)
    const r = await fetch(url)
    if (r.ok) await c.put(photoKey(path), r)
  } catch { /* مش مشكلة: هنكمل من غير كاش */ }
}
async function photoFromCache(path) {
  if (!path) return null
  try {
    const c = await caches.open(PHOTO_CACHE)
    const r = await c.match(photoKey(path))
    if (!r) return null
    return URL.createObjectURL(await r.blob())
  } catch { return null }
}
// الصورة اللي تتفرج: من النت لو فيه، ومن الكاش لو مفيش
async function photoFor(me) {
  const path = me?.photo_path
  if (!path) return null
  if (typeof navigator !== 'undefined' && !navigator.onLine) return photoFromCache(path)
  const url = await signedPhoto(path)
  if (url) { savePhoto(path, url); return url }
  return photoFromCache(path)
}

// هوك بيجيب بيانات العضو وصورته. reload بيعيد التحميل بعد أي تعديل.
export function useMe() {
  const { session, isAdmin } = useStore()
  const [state, setState] = useState({ loading: true, me: null, photo: null, error: null })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    curUid = session?.user?.id || null
    fetchMe()
      .then(async (me0) => {
        // الأمين/الخادم: نربط حسابه ببيانات عضويته (نفس الإيميل) مرة لكل جلسة، أو نكوّن له صفحة لو مفيش
        let me = me0
        const uid = session?.user?.id
        if (isAdmin && uid && supabase && ensured !== uid) {
          ensured = uid
          try {
            const r = await supabase.rpc('staff_ensure_profile')
            if (r.data && r.data !== me0?.id) me = await fetchMe()
          } catch {
            /* نكمل بالبيانات الحالية */
          }
        }
        return { me, photo: await photoFor(me) }
      })
      .then(({ me, photo }) => {
        if (alive) setState({ loading: false, me, photo, error: null })
      })
      .catch(async (error) => {
        if (!alive) return
        // مفيش نت: نستخدم آخر بيانات اتحفظت لنفس الحساب + صورته من الكاش
        const c = curUid && readMeCache(curUid)
        if (c && c.me) {
          const photo = await photoFromCache(c.me.photo_path)
          if (alive) setState({ loading: false, me: c.me, photo, error: null, offline: true })
        } else setState({ loading: false, me: null, photo: null, error })
      })
    return () => {
      alive = false
    }
  }, [session, tick, isAdmin])

  return { ...state, reload: () => setTick((n) => n + 1) }
}

async function uploadTo(path, file, upsert) {
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type || 'image/jpeg',
    upsert,
  })
  if (error) throw error
  return path
}

async function uploadPhoto(id, file, upsert) {
  return uploadTo(`${id}/photo.jpg`, file, upsert)
}

// التسجيل الأول: سياسة التخزين بتسمح للزائر (اللي لسه مش عضو) يرفع على forms/<uuid>.<ext> بس،
// مش على مجلد العضو، لأن العضو لسه ماتعملش. بعد ما الأمين يقبل، الصورة بتتقري بمكانها ده.
function formPhotoPath(id, file) {
  const t = String((file && file.type) || '')
  const ext = t.includes('png') ? 'png' : t.includes('webp') ? 'webp' : 'jpg'
  return `forms/${id}.${ext}`
}

// فحص قبل التسجيل: هل فيه عضو مسجل بالاسم ده مع نفس الرقم أو نفس تاريخ الميلاد؟
// دالة قراءة بس في قاعدة البيانات (member_exists)، مش بتكتب أي حاجة
export async function memberExists(phone, name, birth) {
  if (!isConfigured || !supabase) return false
  const { data, error } = await supabase.rpc('member_exists', {
    p_phone: phone,
    p_name: name,
    p_birth: birth || null,
  })
  if (error) throw error
  return data === true
}

// التسجيل: الصورة الأول، وبعدين صف العضو. نفس الترتيب اللي في الموقع الحالي.
export async function registerMember(row, photoFile) {
  if (!isConfigured || !supabase) return { demo: true }
  // الصورة اختيارية: لو العضو مارفعش صورة، بنسجّله من غيرها والتطبيق بيوريه أول حرف من اسمه
  const photo_path = photoFile ? await uploadTo(formPhotoPath(row.id, photoFile), photoFile, false) : null
  const { error } = await supabase.from('members').insert({ ...row, photo_path })
  if (error) throw error
  return { demo: false }
}

// تعديل بيانات العضو نفسه (الصلاحية في قاعدة البيانات بتمنع أي حاجة تانية)
export async function saveMember(id, patch) {
  if (!isConfigured || !supabase) return { demo: true }
  const { error } = await supabase.from('members').update(patch).eq('id', id)
  if (error) throw error
  return { demo: false }
}

export async function uploadMemberPhoto(id, file) {
  const path = await uploadPhoto(id, file, true)
  await saveMember(id, { photo_path: path })
  return path
}

// ربط الحساب بالعضوية بالرقم (نفس الدالة اللي الموقع الحالي بيستخدمها)
export async function linkMyMember(phone) {
  if (!isConfigured || !supabase) return { demo: true }
  const { error } = await supabase.rpc('link_my_member', { p_phone: phone })
  if (error) throw error
  return { demo: false }
}

// الربط بالاسم + الموبايل (الاتنين لازم يطابقوا العضوية)
export async function linkMyMemberChecked(phone, name) {
  if (!isConfigured || !supabase) return { demo: true }
  const { error } = await supabase.rpc('link_my_member_checked', { p_phone: phone, p_name: name })
  if (error) throw error
  return { demo: false }
}

// الدخول بالاسم + الموبايل بس (بجلسة مجهولة على الجهاز). الدالة بترجع كلمة حالة: ok / not_found / locked ...
export async function memberEnter(phone, name, password) {
  if (!isConfigured || !supabase) return 'ok'
  // المسار الجديد: اسم + رقم + كلمة سر (أول مرة بتتحفظ، وبعدها بتتحقق)
  if (password) {
    const { data, error } = await supabase.rpc('member_enter_pw', { p_phone: phone, p_name: name, p_password: password })
    // لو الدالة لسه مش موجودة على السيرفر، منكمل بالمسار القديم بدل ما الدخول يقف
    if (!error) return String(data || '')
    if (!/PGRST202|could not find|does not exist|schema cache/i.test(error.message || '')) throw error
  }
  const { data, error } = await supabase.rpc('member_enter', { p_phone: phone, p_name: name })
  if (error) throw error
  return String(data || '')
}
