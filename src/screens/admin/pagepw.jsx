import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Tag, ask } from './kit.jsx'

// الصفحات اللي السيرفر نفسه بيرفض بياناتها من غير كلمة السر. باقي الصفحات الكلمة بتقفل الشاشة بس.
export const SERVER_GATED = ['sv', 'tk', 'trn', 'fn']

// الكلمة في الذاكرة بس. لو الأمين/الخادم خرج من الصفحة ورجع خلال دقيقة مش بيتسأل تاني، وبعد دقيقة بره بتتقفل.
export const RELOCK_MS = 60 * 1000
const srvStore = () => (window.__avaSrv = window.__avaSrv || {})
export function useSrvPass(tab) {
  const [pass, setP] = useState(() => {
    const e = srvStore()[tab]
    if (!e) return null
    if (e.left && Date.now() - e.left > RELOCK_MS) { delete srvStore()[tab]; return null }
    return e.pass
  })
  const set = useCallback((v) => {
    if (v) srvStore()[tab] = { pass: v, left: 0 }
    else delete srvStore()[tab]
    setP(v)
  }, [tab])
  useEffect(() => {
    const e = srvStore()[tab]
    if (e) e.left = 0
    let hid = 0
    const vis = () => {
      if (document.visibilityState === 'hidden') hid = Date.now()
      else { if (hid && Date.now() - hid > RELOCK_MS) set(null); hid = 0 }
    }
    document.addEventListener('visibilitychange', vis)
    return () => { document.removeEventListener('visibilitychange', vis); const x = srvStore()[tab]; if (x) x.left = Date.now() }
  }, [tab, set])
  return [pass, set]
}

const MSG = {
  bad_pass: 'الكلمة الحالية غلط',
  locked: 'محاولات كتير. جرّب بعد 15 دقيقة',
  too_short: 'الكلمة الجديدة 6 أحرف على الأقل',
  forbidden: 'غير مسموح',
  closed: 'مفيش كلمة محفوظة',
}

function Row({ t, has, onChanged }) {
  const [open, setOpen] = useState(false)
  const [oldPw, setOld] = useState('')
  const [newPw, setNew] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const srv = SERVER_GATED.includes(t.id)

  async function save(e) {
    e.preventDefault()
    setBusy(true); setMsg('')
    const { data, error } = await supabase.rpc('page_pass_set', { p_tab: t.id, p_old: has ? oldPw : '', p_new: newPw.trim() })
    setBusy(false)
    if (error || data !== 'ok') return setMsg(MSG[data] || (error && error.message) || 'تعذر الحفظ')
    setOld(''); setNew(''); setMsg(has ? 'تم تغيير الكلمة ✓' : 'تم تعيين الكلمة ✓')
    onChanged()
  }
  async function clear() {
    if (!(await ask(`إلغاء كلمة سر "${t.label}"؟` + (srv ? ' الصفحة هتفضل مقفولة لحد ما تحدد كلمة جديدة.' : ' الصفحة هتتفتح من غير كلمة.')))) return
    const { data } = await supabase.rpc('page_pass_clear', { p_tab: t.id })
    if (data !== 'ok') return setMsg(MSG[data] || 'تعذر الإلغاء')
    setMsg('تم إلغاء الكلمة')
    onChanged()
  }

  return (
    <div className="card" style={{ padding: 12 }}>
      <button type="button" className="row between" style={{ width: '100%', background: 'none', border: 0, padding: 0, textAlign: 'start', cursor: 'pointer' }} onClick={() => setOpen(!open)} aria-expanded={open}>
        <span><span aria-hidden="true">{t.em}</span> <b>{t.label}</b></span>
        <Tag tone={has ? 'ok' : undefined}>{has ? '🔒 محمية' : srv ? 'مقفولة لحد تحديد كلمة' : 'من غير كلمة'}</Tag>
      </button>
      {open && (
        <form onSubmit={save} className="stack gap8" style={{ marginTop: 10 }}>
          <p className="small muted" style={{ margin: 0 }}>{srv ? 'الحماية من السيرفر نفسه.' : 'الكلمة بتقفل الشاشة قبل فتح الصفحة.'} الكلمة بتتحفظ مشفرة ومش بتتعرض تاني.</p>
          {has && <input className="input" type="password" dir="ltr" autoComplete="off" value={oldPw} onChange={(e) => setOld(e.target.value)} placeholder="الكلمة الحالية" aria-label="الكلمة الحالية" />}
          <input className="input" type="password" dir="ltr" autoComplete="new-password" value={newPw} onChange={(e) => setNew(e.target.value)} placeholder={has ? 'الكلمة الجديدة (6 أحرف على الأقل)' : 'كلمة السر (6 أحرف على الأقل)'} aria-label="الكلمة الجديدة" />
          {msg && <p className="hint" style={{ margin: 0 }} role="status">{msg}</p>}
          <div className="row gap8">
            <button className="btn btn-p btn-sm" type="submit" disabled={busy || newPw.trim().length < 6 || (has && !oldPw)}>{has ? 'تغيير الكلمة' : 'تعيين الكلمة'}</button>
            {has && <Btn onClick={clear}>إلغاء الكلمة</Btn>}
          </div>
        </form>
      )}
    </div>
  )
}

export function PagePasswords({ tabs }) {
  const [set, setSet] = useState(null)
  const load = useCallback(async () => {
    const { data } = await supabase.rpc('page_pass_list')
    setSet(data?.r === 'ok' ? data.tabs || [] : [])
  }, [])
  useEffect(() => { load() }, [load])
  return (
    <div className="stack gap8">
      <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
        اضغط على أي صفحة لتعيين كلمة سر ليها أو تغييرها. 🔒 يعني فيها كلمة. الصفحات اللي من غير كلمة: التدريب والتاسكات وطلبات الخدام والغرامات بتفضل مقفولة لحد ما تحدد كلمة، وباقي الصفحات مفتوحة لأي حد معاه صلاحيتها.
      </p>
      {set === null && <p className="small muted">بيحمّل...</p>}
      {set && tabs.map((t) => <Row key={t.id} t={t} has={set.includes(t.id)} onChanged={load} />)}
    </div>
  )
}

export function GateCard({ title, hint, label, pw, setPw, msg, busy, onSubmit, btn = 'فتح' }) {
  // نفس شاشة كلمة السر القديمة (نفس الخصائص والسلوك)، بس بشكل كولاج:
  // ورقة بحد مرسوم، شريط لاصق، قفل مرسوم بإيد، وخانة الكلمة بشكل ختم.
  return (
    <div className="lockwrap">
      <form onSubmit={onSubmit} className="lockcard">
        <span className="locktape" aria-hidden="true" />
        <svg className="lockdoodle" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          <path d="M20 28v-6a12 12 0 0 1 24 0v6" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="14" y="28" width="36" height="26" rx="5" fill="none" stroke="currentColor" strokeWidth="3.2" />
          <circle cx="32" cy="39" r="2.6" fill="currentColor" />
          <path d="M32 42v6" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
        <p className="lockeb">لوحة الأمين</p>
        <h3 className="locktitle">{title}</h3>
        <svg className="lockwave" viewBox="0 0 220 8" aria-hidden="true" focusable="false">
          <path d="M2 5c30-4 58 4 88 1s62-5 128-2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        <p className="lockhint">{hint || 'اكتب كلمة السر لفتح الصفحة. 5 محاولات غلط تقفل 15 دقيقة.'}</p>
        <label className="lockfield">
          <span className="lockfield-lbl">{label || 'كلمة السر'}</span>
          <input
            type="password"
            dir="ltr"
            autoComplete="off"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="••••••"
            aria-label={label || 'كلمة السر'}
          />
        </label>
        {msg && <p className="lockerr" role="alert">{msg}</p>}
        <button type="submit" className="lockbtn" disabled={busy}>{busy ? '...' : btn}</button>
      </form>
    </div>
  )
}

// قفل الشاشة للصفحات اللي ليها كلمة سر ومش بتقفل من جواها
export function PageGate({ tab, children }) {
  const [st, setSt] = useState('check') // check | locked | open
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let alive = true
    const un = (window.__avaUnlocked || {})[tab]
    if (un && un.left && Date.now() - un.left > RELOCK_MS) { window.__avaUnlocked = { ...window.__avaUnlocked, [tab]: false } }
    if (SERVER_GATED.includes(tab) || (window.__avaUnlocked || {})[tab]) { setSt('open'); return undefined }
    setSt('check')
    supabase.rpc('page_pass_has', { p_tab: tab }).then((r) => { if (alive) setSt(r.data === true ? 'locked' : 'open') })
    return () => { alive = false }
  }, [tab])
  useEffect(() => {
    const u = window.__avaUnlocked
    if (u && u[tab] && u[tab].left) u[tab] = { left: 0 }
    let hid = 0
    const vis = () => {
      if (document.visibilityState === 'hidden') hid = Date.now()
      else { if (hid && Date.now() - hid > RELOCK_MS && (window.__avaUnlocked || {})[tab]) { window.__avaUnlocked = { ...window.__avaUnlocked, [tab]: false }; setSt('locked') } hid = 0 }
    }
    document.addEventListener('visibilitychange', vis)
    return () => { document.removeEventListener('visibilitychange', vis); const x = (window.__avaUnlocked || {})[tab]; if (x) window.__avaUnlocked = { ...window.__avaUnlocked, [tab]: { left: Date.now() } } }
  }, [tab])
  async function unlock(e) {
    e.preventDefault()
    if (!pw) return
    setBusy(true); setMsg('')
    const { data } = await supabase.rpc('page_pw_verify', { p_tab: tab, p_pass: pw })
    setBusy(false)
    if (data !== 'ok') return setMsg(data === 'bad_pass' ? 'كلمة السر غلط' : MSG[data] || 'تعذر الفتح')
    window.__avaUnlocked = { ...(window.__avaUnlocked || {}), [tab]: { left: 0 } }
    setPw(''); setSt('open')
  }
  if (st === 'check') return <p className="small muted">بيحمّل...</p>
  if (st === 'locked') {
    return (
      <GateCard title="الصفحة دي مقفولة" pw={pw} setPw={setPw} msg={msg} busy={busy} onSubmit={unlock} />
    )
  }
  return children
}
