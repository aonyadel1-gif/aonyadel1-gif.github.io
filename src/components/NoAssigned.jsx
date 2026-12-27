// سطر واحد للخادم اللي الأمين لسه معيّنلوش مخدومين: جداول members و notes و follow_state
// و attendance بقت محمية على السيرفر، فبترجع فاضية له، والقايمة الفاضية كانت بتبان كأن التطبيق باظ.
// بيظهر للخادم بس (is_staff) اللي مش أمين (is_amin) — الأمين والعضو العادي مفيش عندهم أي تغيير.
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useStore } from '../lib/store.jsx'

export const NO_ASSIGNED_TEXT = 'لسه مفيش مخدومين متعيّنين ليك — كلّم أمين الأسرة'

// نداء واحد لكل تحميل صفحة، وبيتكاش بين الشاشات
let aminOnce = null
export function useAmin() {
  const [amin, setAmin] = useState(aminOnce)
  useEffect(() => {
    if (aminOnce !== null) return
    let alive = true
    supabase.rpc('is_amin').then((r) => {
      aminOnce = r.data === true
      if (alive) setAmin(aminOnce)
    }, () => {})
    return () => { alive = false }
  }, [])
  return amin
}

// true بس لو الحساب خادم ومش أمين
export function useStaffOnly() {
  const { isAdmin } = useStore()
  const amin = useAmin()
  return !!isAdmin && amin === false
}

export function NoAssignedNote() {
  return <p className="small muted" style={{ margin: 0 }}>{NO_ASSIGNED_TEXT}</p>
}
