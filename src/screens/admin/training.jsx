import { useCallback, useEffect, useState } from 'react'
import { GateCard, useSrvPass } from './pagepw.jsx'
import { supabase } from '../../lib/supabase.js'
import { Item, Btn, Loading, ask, rmImg } from './kit.jsx'
import { TrainingForm, TrainingTrack, whenAr } from './trainingx.jsx'

const MSG = {
  bad_pass: 'كلمة السر غير صحيحة',
  locked: 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مرة أخرى.',
  closed: 'لم تُحدد كلمة سر للتدريب بعد. الأمين يحددها من لوحة الأمين > كلمات سر الصفحات.',
  forbidden: 'هذا القسم للأمناء فقط',
  bad_title: 'اكتب عنواناً',
  bad_link: 'الرابط لازم يبدأ بـ http أو https',
  bad_body: 'النص طويل جداً',
  not_found: 'العنصر غير موجود',
}

// محرر التدريب: للأمناء فقط، وكل تعديل يحتاج كلمة سر التدريب (السيرفر بيتحقق منها مع كل حفظ/حذف).
export function TrainingTab() {
  const [pw, setPw] = useState('') // الكلمة المكتوبة
  const [pass, setPass] = useSrvPass('trn') // الكلمة بعد التحقق، في الذاكرة فقط
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [dlg, setDlg] = useState(null)
  const [track, setTrack] = useState(null)
  const [servants, setServants] = useState([])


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
        <GateCard title="محرر التدريب مقفول" label="كلمة سر التدريب" pw={pw} setPw={setPw} msg={msg} busy={busy} onSubmit={unlock} btn="فتح المحرر" />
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
    </div>
  )
}
