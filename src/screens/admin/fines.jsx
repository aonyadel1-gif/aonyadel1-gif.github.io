import { useCallback, useEffect, useMemo, useState } from 'react'
import { GateCard, useSrvPass } from './pagepw.jsx'
import { supabase } from '../../lib/supabase.js'
import { Btn, Modal, Tag, ask } from './kit.jsx'
import { saveManualNotifications } from '../../lib/notif.js'

const MSG = {
  bad_pass: 'كلمة السر غير صحيحة',
  locked: 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مرة أخرى.',
  closed: 'لم تُحدد كلمة سر للغرامات بعد. الأمين يحددها من لوحة الأمين > كلمات سر الصفحات.',
  forbidden: 'هذا القسم للأمناء فقط',
  bad_amount: 'المبلغ غير صحيح',
  bad_reason: 'اكتب سبب الغرامة',
  no_servant: 'الخادم غير موجود',
  not_found: 'الغرامة غير موجودة',
  too_short: 'كلمة السر 6 أحرف على الأقل',
  forbidden: 'القرار ده للأمين بس',
  closed: 'التوضيح ده اتقرر خلاص',
  no_auth: 'سجّل دخول الأول',
  not_sent: 'الغرامة لسه ما اتبعتتش للخادم',
  paid: 'الغرامة مدفوعة، مفيش توضيح عليها',
  already: 'عليه توضيح مفتوح بالفعل',
  not_yours: 'الغرامة دي مش بتاعتك',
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
  const [pass, setPass] = useSrvPass('fn')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [data, setData] = useState(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null) // email مفتوح
  const [dlg, setDlg] = useState(null)
  const [np, setNp] = useState('')
  const [op, setOp] = useState('')
  const [aps, setAps] = useState(null) // توضيحات الخدام (null = الدالة مش موجودة على السيرفر لسه)

  useEffect(() => { supabase.rpc('fines_status').then((r) => setHas(r.data === true)) }, [])
  const lock = (r) => { if (r === 'bad_pass' || r === 'locked') setPass(null) }
  const loadAps = useCallback(async () => {
    const { data, error } = await supabase.rpc('fine_appeals_list')
    setAps(error ? null : (Array.isArray(data) ? data : []))
  }, [])
  const load = useCallback(async (p) => {
    const { data: d } = await supabase.rpc('fines_list', { p_pass: p })
    if (d?.r !== 'ok') { lock(d?.r); return d?.r || 'error' }
    setData(d)
    loadAps()
    return 'ok'
  }, [loadAps])
  const unlock = async (e) => {
    e.preventDefault()
    if (!pw) return
    setBusy(true); setMsg('')
    const r = await load(pw)
    setBusy(false)
    if (r !== 'ok') return setMsg(MSG[r] || 'تعذر الفتح')
    setPass(pw); setPw('')
  }
  // قرار الأمين في توضيح: قبول = الغرامة تتشال، رفض = تفضل زي ما هي. الحالتين بيتسجلوا باسم الأمين ووقته.
  const decide = async (a, ok) => {
    const who = a.member_name || a.email || 'الخادم'
    if (!(await ask(ok ? `قبول توضيح ${who} وشيل الغرامة؟` : `رفض توضيح ${who} والغرامة تفضل زي ما هي؟`))) return
    const { data: r, error } = await supabase.rpc('fine_appeal_decide', { p_id: a.id, p_accept: ok })
    if (error || r !== 'ok') return window.alert(MSG[r] || 'تعذر التنفيذ')
    if (a.member_id) {
      saveManualNotifications({
        memberIds: [a.member_id],
        title: ok ? '✅ الأمين قبل توضيحك' : 'الأمين شاف توضيحك',
        body: ok
          ? `الغرامة (${money(a.fine_amount)} · ${a.fine_reason}) اتشالت.`
          : `الغرامة (${money(a.fine_amount)} · ${a.fine_reason}) فضلت زي ما هي.`,
        go: 'home',
      })
    }
    await load(pass)
  }

  // إرسال الغرامة للخادم: بعد ما السيرفر يسجلها، بنحطها كمان في صندوق إشعاراته
  const sendFine = async (f) => {
    const first = !f.sent_at
    const { data: r, error } = await supabase.rpc('fines_send', { p_pass: pass, p_id: f.id })
    if (error || r !== 'ok') { lock(r); return window.alert(MSG[r] || 'تعذر الإرسال') }
    const { data: mm } = await supabase.from('members').select('id').ilike('email', f.email).limit(1)
    const mid = mm?.[0]?.id
    if (mid) {
      await saveManualNotifications({
        memberIds: [mid],
        title: `💸 عليك غرامة: ${money(f.amount)}`,
        body: `${f.reason}\nلو في سبب يخليها تتشال، اكتب توضيحك من الرئيسية والأمين هيشوفه.`,
        go: 'home',
      })
    }
    await load(pass)
    window.alert(first ? 'اتبعتت للخادم، بيشوفها في الرئيسية وعنده إشعار في الصندوق' : 'اتبعتت تاني')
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
      <div className="gate-wrap"><div className="gate-card"><div className="gate-ico" aria-hidden="true">🔒</div><h3>الغرامات مقفولة</h3><p>حدد كلمة السر من لوحة الأمين &gt; كلمات سر الصفحات.</p></div></div>
    )
  }
  if (pass === null) {
    return (
      <GateCard title="غرامات الخدام مقفولة" label="كلمة سر الغرامات" pw={pw} setPw={setPw} msg={msg} busy={busy} onSubmit={unlock} btn="فتح" />
    )
  }
  return (
    <div className="stack gap12">
      {aps && aps.some((a) => a.status === 'open') && (
        <div className="card stack gap8" style={{ padding: 12, border: '1px solid var(--gold, #d4af5a)' }}>
          <div className="row between"><b className="small">✍️ توضيحات مستنية قرارك</b><Tag tone="bad">{aps.filter((a) => a.status === 'open').length}</Tag></div>
          {aps.filter((a) => a.status === 'open').map((a) => (
            <div key={a.id} className="card stack gap8" style={{ padding: 10 }}>
              <div className="row between"><b className="small">{a.member_name || a.email}</b><span className="small muted">{dAr(a.fine_date)}</span></div>
              <span className="small muted">الغرامة: {money(a.fine_amount)} · {a.fine_reason}</span>
              <span className="small" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>{a.note}</span>
              <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                <Btn kind="p" onClick={() => decide(a, true)}>اقبل وشيل الغرامة</Btn>
                <Btn onClick={() => decide(a, false)}>ارفض</Btn>
              </div>
            </div>
          ))}
        </div>
      )}
      {aps && aps.some((a) => a.status !== 'open') && (
        <details className="card" style={{ padding: 12 }}>
          <summary className="small">📋 سجل قرارات التوضيحات <span className="muted">({aps.filter((a) => a.status !== 'open').length})</span></summary>
          <div className="stack gap8" style={{ marginTop: 8 }}>
            {aps.filter((a) => a.status !== 'open').map((a) => (
              <div key={a.id} className="stack gap8" style={{ paddingBottom: 8, borderBottom: '1px solid var(--line, rgba(255,255,255,.08))' }}>
                <div className="row between">
                  <b className="small">{a.member_name || a.email}</b>
                  <Tag tone={a.status === 'accepted' ? 'ok' : 'bad'}>{a.status === 'accepted' ? 'مقبول — اتشالت' : 'مرفوض — فضلت'}</Tag>
                </div>
                <span className="small muted">الغرامة: {money(a.fine_amount)} · {a.fine_reason}</span>
                <span className="small" style={{ whiteSpace: 'pre-wrap' }}>{a.note}</span>
                <span className="small muted">القرار: {a.decided_by || 'أمين'} · {a.decided_at ? new Date(a.decided_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' }) : ''}</span>
              </div>
            ))}
          </div>
        </details>
      )}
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
                    <Btn onClick={() => sendFine(f)}>{f.sent_at ? 'ابعت تاني' : 'ابعت للخادم'}</Btn>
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
    </div>
  )
}
