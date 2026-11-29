import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Modal, Tag, ask } from './kit.jsx'

const MSG = {
  bad_pass: 'كلمة السر غير صحيحة',
  locked: 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مرة أخرى.',
  closed: 'لم تُحدد كلمة سر الغرامات بعد.',
  forbidden: 'هذا القسم للأمناء فقط',
  bad_amount: 'المبلغ غير صحيح',
  bad_reason: 'اكتب سبب الغرامة',
  no_servant: 'الخادم غير موجود',
  not_found: 'الغرامة غير موجودة',
  too_short: 'كلمة السر 6 أحرف على الأقل',
}
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
const money = (n) => Number(n || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 }) + ' ج'
const dAr = (v) => new Date(v + 'T12:00:00').toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium' })

function FineForm({ fine, servants, pass, onDone, onClose, bad }) {
  const [email, setEmail] = useState(fine?.email || servants[0]?.email || '')
  const [amount, setAmount] = useState(fine ? String(fine.amount) : '')
  const [reason, setReason] = useState(fine?.reason || '')
  const [date, setDate] = useState(fine?.fine_date || today())
  const [paid, setPaid] = useState(Boolean(fine?.paid))
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setMsg('')
    const n = parseFloat(amount)
    if (!(n > 0)) return setMsg('اكتب مبلغ صحيح')
    if (!reason.trim()) return setMsg('اكتب سبب الغرامة')
    setBusy(true)
    const r = fine
      ? await supabase.rpc('fines_update', { p_pass: pass, p_id: fine.id, p_amount: n, p_reason: reason, p_date: date, p_paid: paid })
      : await supabase.rpc('fines_add', { p_pass: pass, p_email: email, p_amount: n, p_reason: reason, p_date: date })
    setBusy(false)
    if (r.error || r.data !== 'ok') { if (r.data === 'bad_pass' || r.data === 'locked') bad(); return setMsg(MSG[r.data] || 'تعذر الحفظ') }
    await onDone(); onClose()
  }
  return (
    <Modal title={fine ? 'تعديل غرامة' : 'إضافة غرامة'} onClose={onClose}>
      <div className="stack gap8">
        {!fine && (
          <select className="input" value={email} onChange={(e) => setEmail(e.target.value)}>
            {servants.map((s) => <option key={s.email} value={s.email}>{s.name}</option>)}
          </select>
        )}
        <input className="input" type="number" inputMode="decimal" min="1" placeholder="المبلغ بالجنيه" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <textarea className="input" rows={3} dir="auto" style={{ height: 'auto', padding: 12 }} placeholder="السبب" value={reason} onChange={(e) => setReason(e.target.value)} />
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        {fine && <label className="row gap8" style={{ alignItems: 'center' }}><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /><span className="small">اتدفعت</span></label>}
        {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
        <Btn kind="p" onClick={save}>{busy ? '...' : 'حفظ'}</Btn>
      </div>
    </Modal>
  )
}

// غرامات الخدام: للأمين بس، بكلمة سر مستقلة (بتتحدد أول مرة من جوه التبويب)
export function FinesTab() {
  const [has, setHas] = useState(null)
  const [pw, setPw] = useState('')
  const [pass, setPass] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [data, setData] = useState(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null) // email مفتوح
  const [dlg, setDlg] = useState(null)
  const [np, setNp] = useState('')
  const [op, setOp] = useState('')

  useEffect(() => { supabase.rpc('fines_status').then((r) => setHas(r.data === true)) }, [])
  const lock = (r) => { if (r === 'bad_pass' || r === 'locked') setPass(null) }
  const load = useCallback(async (p) => {
    const { data: d } = await supabase.rpc('fines_list', { p_pass: p })
    if (d?.r !== 'ok') { lock(d?.r); return d?.r || 'error' }
    setData(d)
    return 'ok'
  }, [])
  const unlock = async (e) => {
    e.preventDefault()
    if (!pw) return
    setBusy(true); setMsg('')
    const r = await load(pw)
    setBusy(false)
    if (r !== 'ok') return setMsg(MSG[r] || 'تعذر الفتح')
    setPass(pw); setPw('')
  }
  const firstSet = async (e) => {
    e.preventDefault()
    if (np.trim().length < 6) return setMsg('كلمة السر 6 أحرف على الأقل')
    const { data: r } = await supabase.rpc('fines_set_pass', { p_old: '', p_new: np.trim() })
    if (r !== 'ok') return setMsg(MSG[r] || 'تعذر الحفظ')
    setHas(true); setNp(''); setMsg('تم حفظ كلمة سر الغرامات. اكتبها لتفتح الصفحة.')
  }
  const changePass = async (e) => {
    e.preventDefault()
    if (!(await ask('تغيير كلمة سر الغرامات؟'))) return
    const { data: r } = await supabase.rpc('fines_set_pass', { p_old: pass, p_new: np.trim() })
    if (r !== 'ok') { lock(r); return window.alert(MSG[r] || 'تعذر الحفظ') }
    setNp(''); setPass(null); window.alert('تم تغيير كلمة السر. اكتب الجديدة لتفتح الصفحة.')
  }
  const act = async (fn, args, okMsg) => {
    const { data: r, error } = await supabase.rpc(fn, { p_pass: pass, ...args })
    if (error || r !== 'ok') { lock(r); return window.alert(MSG[r] || 'تعذر التنفيذ') }
    await load(pass)
    if (okMsg) window.alert(okMsg)
  }

  const per = useMemo(() => {
    const rows = data?.rows || []
    return (data?.servants || []).map((s) => {
      const mine = rows.filter((f) => f.email === s.email)
      return { ...s, mine, total: mine.reduce((a, f) => a + Number(f.amount), 0), due: mine.filter((f) => !f.paid).reduce((a, f) => a + Number(f.amount), 0) }
    }).filter((s) => !q.trim() || (s.name || '').includes(q.trim()))
  }, [data, q])
  const monthKey = today().slice(0, 7)
  const month = (data?.rows || []).filter((f) => (f.fine_date || '').startsWith(monthKey)).reduce((a, f) => a + Number(f.amount), 0)
  const dueAll = (data?.rows || []).filter((f) => !f.paid).reduce((a, f) => a + Number(f.amount), 0)

  if (has === null) return <p className="small muted">بيحمّل...</p>
  if (!has) {
    return (
      <form onSubmit={firstSet} className="card stack gap8" style={{ padding: 14 }}>
        <b>حدد كلمة سر الغرامات</b>
        <p className="small muted" style={{ margin: 0 }}>كلمة سر مستقلة عن التدريب وطلبات الخدام. تُحفظ مشفرة ولا تُعرض بعد كده.</p>
        <input className="input" type="password" dir="ltr" autoComplete="new-password" value={np} onChange={(e) => setNp(e.target.value)} placeholder="كلمة السر (6 أحرف على الأقل)" />
        {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
        <button className="btn btn-p btn-sm" type="submit">حفظ</button>
      </form>
    )
  }
  if (pass === null) {
    return (
      <form onSubmit={unlock} className="card stack gap8" style={{ padding: 14 }}>
        <b>غرامات الخدام مقفولة</b>
        <p className="small muted" style={{ margin: 0 }}>اكتب كلمة سر الغرامات. 5 محاولات خاطئة تقفل 15 دقيقة.</p>
        <input className="input" type="password" dir="ltr" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="كلمة سر الغرامات" aria-label="كلمة سر الغرامات" />
        {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
        <button className="btn btn-p btn-sm" type="submit" disabled={busy}>فتح</button>
      </form>
    )
  }
  return (
    <div className="stack gap12">
      <div className="card" style={{ padding: 12 }}>
        <div className="row between"><span className="small">إجمالي المتبقي على الكل</span><b>{money(dueAll)}</b></div>
        <div className="row between"><span className="small">غرامات الشهر ده</span><b>{money(month)}</b></div>
      </div>
      <Btn kind="p" onClick={() => setDlg({})}>＋ إضافة غرامة</Btn>
      <input className="input" type="search" placeholder="دور على خادم" value={q} onChange={(e) => setQ(e.target.value)} />
      {!per.length && <p className="small muted">مفيش خدام مقبولين.</p>}
      {per.map((s) => (
        <div key={s.email} className="card stack gap8" style={{ padding: 12 }}>
          <button type="button" className="row between" style={{ background: 'none', border: 0, width: '100%', textAlign: 'start' }} onClick={() => setOpen(open === s.email ? null : s.email)}>
            <b>{s.name}</b>
            <span className="small">{s.due > 0 ? <Tag tone="bad">متبقي {money(s.due)}</Tag> : <Tag tone="ok">{s.total > 0 ? 'مسدد' : 'مفيش غرامات'}</Tag>}</span>
          </button>
          {open === s.email && (
            <div className="stack gap8">
              <span className="small muted">إجمالي الغرامات: {money(s.total)}</span>
              {!s.mine.length && <span className="small muted">مفيش غرامات.</span>}
              {s.mine.map((f) => (
                <div key={f.id} className="card stack gap8" style={{ padding: 10 }}>
                  <div className="row between"><b className="small">{money(f.amount)}</b><span className="small muted">{dAr(f.fine_date)}</span></div>
                  <span className="small" style={{ whiteSpace: 'pre-wrap' }}>{f.reason}</span>
                  <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                    <Tag tone={f.paid ? 'ok' : 'bad'}>{f.paid ? 'مدفوعة' : 'لسه'}</Tag>
                    {f.sent_at && <Tag>اتبعتت للخادم</Tag>}
                    <Btn onClick={() => act('fines_update', { p_id: f.id, p_amount: f.amount, p_reason: f.reason, p_date: f.fine_date, p_paid: !f.paid })}>{f.paid ? 'رجّعها لسه' : 'اتدفعت'}</Btn>
                    <Btn onClick={() => act('fines_send', { p_id: f.id }, f.sent_at ? 'اتبعتت تاني' : 'اتبعتت للخادم، بيشوفها في الرئيسية عنده')}>{f.sent_at ? 'ابعت تاني' : 'ابعت للخادم'}</Btn>
                    <Btn onClick={() => setDlg(f)}>تعديل</Btn>
                    <Btn onClick={async () => { if (await ask('حذف الغرامة دي؟')) act('fines_delete', { p_id: f.id }) }}>حذف</Btn>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      {dlg && <FineForm fine={dlg.id ? dlg : null} servants={data?.servants || []} pass={pass} onDone={() => load(pass)} onClose={() => setDlg(null)} bad={() => setPass(null)} />}
      <form onSubmit={changePass} className="card stack gap8" style={{ padding: 14 }}>
        <b>تغيير كلمة سر الغرامات</b>
        <div className="row gap8">
          <input className="input" type="password" dir="ltr" autoComplete="new-password" value={np} onChange={(e) => setNp(e.target.value)} placeholder="الكلمة الجديدة" />
          <button className="btn btn-p btn-sm" style={{ flex: 'none' }} disabled={np.trim().length < 6}>حفظ</button>
        </div>
      </form>
    </div>
  )
}
