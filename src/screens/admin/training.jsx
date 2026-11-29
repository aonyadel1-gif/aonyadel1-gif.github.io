import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { CrudTab, ask } from './kit.jsx'

// محتوى التدريب + كلمة سره. للأمناء فقط (السيرفر يرفض غيرهم).
export function TrainingTab() {
  const [pw, setPw] = useState('')
  const [has, setHas] = useState(null)
  useEffect(() => { supabase.rpc('training_pass_status').then((r) => setHas(r.data === true)) }, [])
  async function save(e) {
    e.preventDefault()
    if (pw.trim().length < 6) return window.alert('الكلمة 6 أحرف على الأقل')
    if (!(await ask('حفظ كلمة سر التدريب الجديدة؟ الكلمة القديمة ستتوقف.'))) return
    const { data, error } = await supabase.rpc('training_set_pass', { p_pass: pw.trim() })
    if (error || data !== 'ok') return window.alert('تعذر الحفظ: ' + (error ? error.message : data))
    setPw('')
    setHas(true)
    window.alert('تم حفظ كلمة سر التدريب')
  }
  return (
    <div className="stack gap12">
      <form onSubmit={save} className="card stack gap8" style={{ padding: 14 }}>
        <b>كلمة سر صفحة التدريب {has === null ? '' : has ? '(محفوظة)' : '(لم تُحدد، الصفحة مقفولة)'}</b>
        <p className="small muted" style={{ margin: 0 }}>الخدام يكتبونها ليفتحوا الصفحة. تُحفظ مشفرة في السيرفر ولا يمكن عرضها لاحقاً. 5 محاولات خاطئة تقفل 15 دقيقة.</p>
        <div className="row gap8">
          <input className="input" type="password" dir="ltr" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="الكلمة الجديدة" />
          <button className="btn btn-p btn-sm" style={{ flex: 'none' }}>حفظ</button>
        </div>
      </form>
      <CrudTab
        table="training_items"
        order="created_at"
        asc
        addLabel="إضافة محتوى تدريب"
        emptyText="لا يوجد محتوى بعد."
        imageField="image"
        fields={[
          { name: 'title', label: 'العنوان', required: true },
          { name: 'body', label: 'النص', type: 'textarea' },
          { name: 'link', label: 'رابط (اختياري)' },
          { name: 'image', label: 'صورة (اختياري)', type: 'image', folder: 'training' },
        ]}
        title={(r) => r.title}
        sub={(r) => (r.body || '').slice(0, 80)}
        toRow={(v) => ({ title: v.title.trim(), body: (v.body || '').trim(), link: (v.link || '').trim() || null })}
      />
    </div>
  )
}
