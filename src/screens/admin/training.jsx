import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Item, Btn, Loading, ask, rmImg } from './kit.jsx'
import { TrainingForm, TrainingTrack, whenAr } from './trainingx.jsx'

const MSG = {
  bad_pass: 'كلمة السر غير صحيحة',
  locked: 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مرة أخرى.',
  closed: 'لم تُحدد كلمة سر التدريب بعد. حدّدها من الأسفل.',
  forbidden: 'هذا القسم للأمناء فقط',
  bad_title: 'اكتب عنواناً',
  bad_link: 'الرابط لازم يبدأ بـ http أو https',
  bad_body: 'النص طويل جداً',
  not_found: 'العنصر غير موجود',
}

// محرر التدريب: للأمناء فقط، وكل تعديل يحتاج كلمة سر التدريب (السيرفر بيتحقق منها مع كل حفظ/حذف).
export function TrainingTab() {
  const [pw, setPw] = useState('') // الكلمة المكتوبة
  const [pass, setPass] = useState(null) // الكلمة بعد التحقق، في الذاكرة فقط
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [has, setHas] = useState(null)
  const [newPw, setNewPw] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [dlg, setDlg] = useState(null)
  const [track, setTrack] = useState(null)
  const [servants, setServants] = useState([])

  useEffect(() => { supabase.rpc('training_pass_status').then((r) => setHas(r.data === true)) }, [])

  const load = useCallback(async () => {
    setLoading(true)
    const r = await supabase.from('training_items').select('*').order('sort').order('created_at')
    setRows(r.data || [])
    setLoading(false)
    if (pass) { const sv = await supabase.rpc('training_servants', { p_pass: pass }); if (sv.data?.r === 'ok') setServants(sv.data.rows || []) }
  }, [pass])
  useEffect(() => { if (pass) load() }, [pass, load])

  async function unlock(e) {
    e.preventDefault()
    if (!pw) return
    setBusy(true)
    setMsg('')
    const { data, error } = await supabase.rpc('training_pw_check', { p_pass: pw })
    setBusy(false)
    if (error) return setMsg('تعذر الاتصال')
    if (data !== 'ok') return setMsg(MSG[data] || 'تعذر الفتح')
    setPass(pw)
    setPw('')
  }

  async function setPassword(e) {
    e.preventDefault()
    if (newPw.trim().length < 6) return window.alert('الكلمة 6 أحرف على الأقل')
    if (!(await ask('حفظ كلمة سر التدريب الجديدة؟ الكلمة القديمة ستتوقف.'))) return
    const { data, error } = await supabase.rpc('training_set_pass', { p_pass: newPw.trim() })
    if (error || data !== 'ok') return window.alert('تعذر الحفظ: ' + (error ? error.message : data))
    setNewPw('')
    setHas(true)
    setPass(null)
    window.alert('تم حفظ كلمة سر التدريب. اكتبها لتفتح المحرر.')
  }

  async function del(r) {
    if (!(await ask(`حذف "${r.title}"؟`))) return
    const { data, error } = await supabase.rpc('training_delete', { p_pass: pass, p_id: r.id })
    if (error || data !== 'ok') {
      if (data === 'bad_pass' || data === 'locked') setPass(null)
      return window.alert(MSG[data] || (error && error.message) || 'تعذر الحذف')
    }
    await rmImg(r.image)
    load()
  }

  return (
    <div className="stack gap12">
      {pass === null ? (
        <form onSubmit={unlock} className="card stack gap8" style={{ padding: 14 }}>
          <b>محرر التدريب مقفول</b>
          <p className="small muted" style={{ margin: 0 }}>اكتب كلمة سر التدريب لتعدّل المحتوى. 5 محاولات خاطئة تقفل 15 دقيقة.</p>
          <input className="input" type="password" dir="ltr" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="كلمة سر التدريب" aria-label="كلمة سر التدريب" />
          {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
          <button className="btn btn-p btn-sm" type="submit" disabled={busy}>فتح المحرر</button>
        </form>
      ) : (
        <>
          <Btn kind="p" onClick={() => setDlg({})}>＋ إضافة محتوى تدريب</Btn>
          <Loading loading={loading} />
          {!loading && !rows.length && <p className="small muted">لا يوجد محتوى بعد.</p>}
          {rows.map((r) => (
            <Item key={r.id} thumb={r.image} title={r.title} sub={[(r.body || '').slice(0, 60), r.opens_at ? 'يفتح ' + whenAr(r.opens_at) : '', r.due_at ? 'آخر معاد ' + whenAr(r.due_at) : '', r.assignment ? 'فيه أسايمنت' : '', r.assigned_emails?.length ? r.assigned_emails.length + ' خادم' : 'كل الخدام'].filter(Boolean).join(' · ')} actions={<><Btn onClick={() => setTrack(r)}>متابعة</Btn><Btn onClick={() => setDlg(r)}>تعديل</Btn><Btn onClick={() => del(r)}>حذف</Btn></>} />
          ))}
          {dlg && <TrainingForm item={dlg.id ? dlg : null} pass={pass} servants={servants} onSaved={load} onClose={() => setDlg(null)} onBadPass={() => setPass(null)} />}
          {track && <TrainingTrack item={track} pass={pass} onClose={() => setTrack(null)} onBadPass={() => setPass(null)} />}
        </>
      )}
      <form onSubmit={setPassword} className="card stack gap8" style={{ padding: 14 }}>
        <b>تغيير كلمة سر التدريب {has === null ? '' : has ? '(محفوظة)' : '(لم تُحدد)'}</b>
        <p className="small muted" style={{ margin: 0 }}>للأمناء فقط. تُحفظ مشفرة ولا يمكن عرضها لاحقاً.</p>
        <div className="row gap8">
          <input className="input" type="password" dir="ltr" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="الكلمة الجديدة" />
          <button className="btn btn-p btn-sm" style={{ flex: 'none' }}>حفظ</button>
        </div>
      </form>
    </div>
  )
}
