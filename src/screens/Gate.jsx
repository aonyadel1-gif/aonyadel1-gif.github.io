import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { useStore } from '../lib/store.jsx'
import { useMe, memberEnter } from '../lib/member.js'
import { Logo, BackBtn, Icon } from '../components/ui.jsx'
import { ensureGuard, reGuard } from '../lib/backnav.js'
import { groupsForYear, openGroup } from '../lib/groups.js'
import { Editor, missingRequired } from './Profile.jsx'
import { supabase } from '../lib/supabase.js'
import { PHONE_RE } from '../components/MemberInputs.jsx'
import { startMemberSession } from '../lib/data.js'

const Join = lazy(() => import('./Join.jsx'))

const ENTER_MSG = {
  other_device: 'الحساب مرتبط بجهاز تاني. أرسلنا طلباً لأمين الأسرة ليسمح بهذا الجهاز. بعد موافقته اضغط دخول مرة أخرى.',
  not_found: 'لم نعثر على عضو بهذا الاسم والرقم. تأكد من كتابتهما كما سجلتهما، أو تواصل مع أمين الأسرة.',
  locked: 'محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.',
  already_linked: 'هذا الجهاز مرتبط بعضوية أخرى. تواصل مع أمين الأسرة.',
  bad_phone: 'اكتب رقم الموبايل كاملاً (11 رقماً)',
  bad_name: 'اكتب اسمك بالكامل',
  no_session: 'أغلق التطبيق وافتحه من جديد',
}

function Shell({ children, onBack }) {
  return (
    <div className="shell">
      <div className="scroll" style={{ padding: '18px 22px 36px' }}>
        <div className="row" style={{ marginBottom: 6 }}>
          <BackBtn label="رجوع" onClick={onBack || (() => window.history.back())} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <Logo size={96} float ring />
        </div>
        {children}
      </div>
    </div>
  )
}

// أزرار جروبات الواتساب: العام + جروب الدفعة (أو الكل لو الدفعة مش معروفة)
export function GroupLinks({ year }) {
  return (
    <div className="stack gap12" style={{ marginTop: 16 }}>
      {groupsForYear(year).map((g) => (
        <a key={g.url} className="btn btn-d" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }} href={g.url} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.preventDefault(); openGroup(g.url) }}>{g.label}</a>
      ))}
    </div>
  )
}

export function ReviewCard({ name, year, onRefresh, onSignOut, accepted }) {
  return (
    <Shell>
      <div className="card" style={{ padding: 20, textAlign: 'center' }}>
        <p className="h3" style={{ margin: '0 0 8px' }}>{accepted ? 'طلب دخولك قيد المراجعة' : 'طلبك قيد المراجعة'}</p>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.9 }}>
          استلمنا بياناتك يا {name}. فور قبول أمين الأسرة عضويتك ستتمكن من دخول التطبيق. وإلى ذلك الحين انضم إلى الجروب العام وجروب دفعتك:
        </p>
      </div>
      <GroupLinks year={year} />
      <button className="btn btn-p" type="button" style={{ marginTop: 16, width: '100%' }} onClick={onRefresh}>تحديث الحالة</button>
    </Shell>
  )
}

function ServantAuth({ onBack, initialCode = '', startTab = 'login' }) {
  const [tab, setTab] = useState(startTab)
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '', password2: '', code: initialCode })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  async function login(e) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
      if (error) { setMsg(/not confirmed/i.test(error.message || '') ? 'بريدك لسه ما اتأكدش. كلم الأمين.' : /invalid/i.test(error.message || '') ? 'كلمة السر أو البريد غير صحيح. لو نسيت كلمة السر اطلب من الأمين يعيّنلك كلمة جديدة.' : 'تعذر الدخول، حاول مرة أخرى'); return }
      const { data: isStaff } = await supabase.rpc('is_staff')
      if (isStaff === true) return
      // ليس أميناً (أو لم يقبله الأمين بعد): نخرجه ولا تُفتح له أي صلاحية
      await supabase.auth.signOut()
      setDone(true)
    } catch {
      setMsg('البريد أو كلمة السر غير صحيحة، أو لم تؤكد بريدك بعد')
    } finally {
      setBusy(false)
    }
  }

  async function register(e) {
    e.preventDefault()
    if (f.name.trim().length < 3) return setMsg('اكتب اسمك بالكامل')
    if (!PHONE_RE.test(f.phone)) return setMsg('اكتب رقم الموبايل كامل (11 رقم)')
    if (!EM.test(f.email.trim())) return setMsg('اكتب بريداً صحيحاً')
    if (f.code.trim().length < 6) return setMsg('اكتب كود الخدام')
    if (f.password.length < 8) return setMsg('كلمة السر 8 أحرف على الأقل')
    if (f.password !== f.password2) return setMsg('كلمتا السر غير متطابقتين')
    setBusy(true)
    setMsg('')
    try {
      // الطلب أولاً (مع كود الخدام، والتحقق في السيرفر)، ثم إنشاء الحساب
      const { data: r, error: re } = await supabase.rpc('servant_request', { p_name: f.name.trim(), p_phone: f.phone, p_email: f.email.trim(), p_code: f.code.trim() })
      if (re) throw re
      if (r === 'bad_code') return setMsg('كود الخدام غير صحيح')
      if (r === 'locked') return setMsg('محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.')
      if (r === 'closed') return setMsg('التسجيل للخدام غير مفتوح الآن. تواصل مع الأمين.')
      if (r === 'already_staff') return setMsg('هذا البريد أمين بالفعل. استخدم دخول الخدام.')
      if (r !== 'ok' && r !== 'exists') return setMsg('تعذر إرسال الطلب، راجع بياناتك وحاول مرة أخرى')
      const { error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.password })
      if (error && !/registered|exists/i.test(error.message || '')) throw error
      await supabase.auth.signOut()
      setDone(true)
    } catch (er) {
      setMsg(/registered|exists/i.test(er?.message || '') ? 'هذا البريد مسجل من قبل. استخدم تسجيل الدخول.' : 'تعذر التسجيل، حاول مرة أخرى')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell onBack={onBack}>
      {done ? (
        <div className="card" style={{ padding: 20, textAlign: 'center' }}>
          <p className="h3" style={{ margin: '0 0 8px' }}>طلبك قيد المراجعة</p>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.9 }}>طلبك بانتظار موافقة أمين الأسرة. أكّد بريدك من الرسالة التي وصلتك، ولن تُفتح لك أي صلاحيات قبل الموافقة. وإلى ذلك الحين انضم إلى الجروب العام وجروب دفعتك:</p>
          <GroupLinks />
          <button className="btn btn-p" type="button" style={{ marginTop: 14 }} onClick={onBack}>رجوع</button>
        </div>
      ) : (
        <form className="stack gap12" onSubmit={tab === 'login' ? login : register} noValidate>
          <div className="row gap8">
            <button type="button" className={`btn btn-sm ${tab === 'login' ? 'btn-p' : 'btn-d'}`} onClick={() => { setTab('login'); setMsg('') }}>دخول الخدام</button>
            <button type="button" className={`btn btn-sm ${tab === 'reg' ? 'btn-p' : 'btn-d'}`} onClick={() => { setTab('reg'); setMsg('') }}>تسجيل خادم جديد</button>
          </div>
          {tab === 'reg' && (
            <>
              <input className="input" value={f.name} onChange={set('name')} placeholder="الاسم بالكامل" aria-label="الاسم بالكامل" />
              <input className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.phone} onChange={set('phone')} placeholder="01XXXXXXXXX" aria-label="رقم الموبايل" />
              <input className="input" type="password" dir="ltr" autoComplete="off" value={f.code} onChange={set('code')} placeholder="كود الخدام (يعطيه لك الأمين)" aria-label="كود الخدام" />
            </>
          )}
          <input className="input" type="email" dir="ltr" autoComplete="username" value={f.email} onChange={set('email')} placeholder="البريد الإلكتروني" aria-label="البريد الإلكتروني" />
          <input className="input" type="password" dir="ltr" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} placeholder="كلمة السر" aria-label="كلمة السر" />
          {tab === 'reg' && <input className="input" type="password" dir="ltr" autoComplete="new-password" value={f.password2 || ''} onChange={set('password2')} placeholder="أعد كتابة كلمة السر" aria-label="أعد كتابة كلمة السر" />}
          {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
          <button className="btn btn-p" type="submit" disabled={busy}>{tab === 'login' ? 'دخول' : 'إرسال الطلب'}</button>
          <button className="btn btn-ghost" type="button" onClick={onBack}>رجوع</button>
        </form>
      )}
    </Shell>
  )
}

export default function Gate({ children }) {
  const { isAdmin, signOut, t } = useStore()
  const { loading, me, error, reload } = useMe()
  // دخول/تسجيل الخدام مخفي عن الأعضاء: يُفتح فقط من رابط خاص (#servant) يعطيه الأمين للخدام
  const [mode, setMode] = useState(() => (typeof window !== 'undefined' && /^#\/?servant/i.test(window.location.hash) ? 'servant' : 'link')) // link | register | servant
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [step, setStep] = useState('phone') // phone | name | manual
  const [gate, setGate] = useState(null) // بوابة تسجيل الخدام: التاريخ لو مفتوحة
  const [sCode, setSCode] = useState('')
  const modeRef = useRef(mode)
  modeRef.current = mode
  const passing = useRef(false)
  // الرجوع قبل الدخول: بيرجّع للشاشة اللي قبلها، ومبيقفلش التطبيق
  useEffect(() => {
    ensureGuard({ gm: true })
    const onPop = (e) => {
      const st = e.state
      if (passing.current || !st || !st.root) return
      if (modeRef.current !== 'link') setMode('link')
      reGuard({ gm: true })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  // بوابة تسجيل الخدام: بتظهر في شاشة التسجيل بس لما الأمين يفتحها من لوحته
  useEffect(() => {
    let alive = true
    if (!supabase) return undefined
    supabase.rpc('servant_gate_state').then(({ data }) => { if (alive) setGate(data || null) }).catch(() => {})
    return () => { alive = false }
  }, [])
  passing.current = false

  if (isAdmin) { passing.current = true; return children }
  if (loading) return <Shell><p className="muted" style={{ textAlign: 'center' }}>…</p></Shell>
  if (error) {
    return (
      <Shell>
        <p className="muted" style={{ textAlign: 'center' }} role="alert">تعذر التحقق من حسابك. تأكد من الإنترنت وحاول مرة أخرى.</p>
        <div className="stack gap12" style={{ marginTop: 16 }}>
          <button className="btn btn-p" type="button" onClick={reload}>حاول مرة أخرى</button>
        </div>
      </Shell>
    )
  }
  if (me && me.status === 'accepted' && !me.entry_ok) {
    return <ReviewCard accepted name={String(me.full_name || '').split(' ')[0]} year={me.year} onRefresh={reload} onSignOut={signOut} />
  }
  if (me && me.status === 'accepted') {
    const miss = missingRequired(me, !!me.photo_path)
    if (miss.length === 0) { passing.current = true; return children }
    return (
      <div className="shell">
        <div className="scroll" style={{ padding: '20px 18px 36px' }}>
          <div className="row" style={{ marginBottom: 8 }}>
            <BackBtn label="رجوع" onClick={() => window.history.back()} />
          </div>
          <div className="card" style={{ padding: 16, marginBottom: 14 }}>
            <p className="h3" style={{ margin: '0 0 6px' }}>{t('أكمل بياناتك لتدخل التطبيق')}</p>
            <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>{miss.map((k) => t(k)).join('، ')}</p>
          </div>
          <Editor key={me.id} me={me} photo={null} reload={reload} onNotify={() => {}} strict />
        </div>
      </div>
    )
  }

  if (me) {
    return <ReviewCard name={String(me.full_name || '').split(' ')[0]} year={me.year} onRefresh={reload} onSignOut={signOut} />
  }

  if (mode === 'servant') return <ServantAuth onBack={() => { setMode('link'); setSCode('') }} initialCode={sCode} startTab="reg" />

  if (mode === 'register') {
    return (
      <div className="shell">
        {msg && <p className="hint" style={{ margin: 0, padding: '14px 22px 0', textAlign: 'center' }} role="status">{msg}</p>}
        <Suspense fallback={null}>
          <Join onBack={() => setMode('link')} onNotify={(t) => setMsg(t)} onRegistered={async (r) => { try { await memberEnter(r.phone, r.name) } catch { /* يدخل بالاسم والرقم يدوياً */ } reload() }} onDone={() => { setMsg('تم التسجيل. اكتب اسمك ورقمك لندخلك.'); setMode('link') }} />
        </Suspense>
      </div>
    )
  }

  // الخطوة الأولى: الرقم يجيب الاسم المسجل لوحده (لو الرقم في الأسرة)
  async function checkPhone(e) {
    e.preventDefault()
    if (!PHONE_RE.test(phone)) return setMsg('اكتب رقم الموبايل كامل (11 رقم)')
    setBusy(true)
    setMsg('')
    try {
      await startMemberSession().catch(() => {}) // جلسة مجهولة على الجهاز قبل البحث
      const { data, error } = await supabase.rpc('member_name_by_phone', { p_phone: phone })
      if (error) throw error
      if (data === 'locked') return setMsg('محاولات كثيرة. استنى ربع ساعة وحاول تاني.')
      if (data) {
        setName(data)
        setStep('name')
      } else {
        setStep('manual')
        setMsg('الرقم ده مش مسجل عندنا. اكتب اسمك كمان، أو سجّل بياناتك من الأول.')
      }
    } catch {
      setMsg('تعذر الاتصال. تأكد من الإنترنت وحاول تاني')
    } finally {
      setBusy(false)
    }
  }

  async function link(e) {
    e.preventDefault()
    if (name.trim().length < 3) return setMsg('اكتب اسمك بالكامل')
    if (!PHONE_RE.test(phone)) return setMsg('اكتب رقم الموبايل كامل (11 رقم)')
    setBusy(true)
    setMsg('')
    try {
      const r = await memberEnter(phone, name)
      if (r === 'ok') reload()
      else if (r === 'not_found') {
        setMsg('بياناتك غير مسجلة عندنا. سجّل بياناتك كاملة من هنا وسيراجعها أمين الأسرة.')
        setMode('register')
      } else setMsg(ENTER_MSG[r] || 'تعذر الدخول، حاول مرة أخرى')
    } catch {
      setMsg('تعذر الاتصال. تأكد من الإنترنت وحاول مرة أخرى')
    } finally {
      setBusy(false)
    }
  }

  const gateOpen = !!(gate && new Date(gate).getTime() > Date.now())

  return (
    <Shell>
      {step === 'phone' && (
        <form className="stack gap16" onSubmit={checkPhone} noValidate>
          <div className="card" style={{ padding: 18 }}>
            <p className="h3" style={{ margin: '0 0 6px' }}>ادخل برقم الموبايل</p>
            <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
              اكتب رقم الموبايل اللي مسجل بيه في الأسرة، وهنجيب اسمك المسجل لوحده.
            </p>
          </div>
          <input className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" aria-label="رقم الموبايل" />
          {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
          <button className="btn btn-p" type="submit" disabled={busy}>التالي</button>
          <button className="btn btn-d" type="button" onClick={() => { setMsg(''); setStep('manual') }}>أكتب اسمي ورقمي بنفسي</button>
          <button className="btn btn-d" type="button" onClick={() => setMode('register')}>لم تسجل بعد؟ سجّل الآن</button>
        </form>
      )}

      {step === 'name' && (
        <form className="stack gap16" onSubmit={link} noValidate>
          <div className="card" style={{ padding: 18 }}>
            <p className="eyebrow" style={{ margin: 0 }}>الرقم ده مسجل عندنا باسم</p>
            <p className="h3" style={{ margin: '6px 0 0' }}>{name}</p>
            <p className="small muted" style={{ margin: '6px 0 0', lineHeight: 1.8 }}>
              كمّل دخولك. لو الاسم مش زي ما هو مكتوب، عدّله بنفسك.
            </p>
          </div>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم بالكامل" aria-label="الاسم بالكامل" autoComplete="name" />
          <input className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" aria-label="رقم الموبايل" />
          {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
          <button className="btn btn-p" type="submit" disabled={busy}>دخول</button>
          <button className="btn btn-d" type="button" onClick={() => { setName(''); setMsg(''); setStep('manual') }}>مش انت؟ اكتب اسمك بنفسك</button>
        </form>
      )}

      {step === 'manual' && (
        <form className="stack gap16" onSubmit={link} noValidate>
          <div className="card" style={{ padding: 18 }}>
            <p className="h3" style={{ margin: '0 0 6px' }}>هل أنت مسجّل في الأسرة؟</p>
            <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
              اكتب اسمك ورقم هاتفك كما سجلتهما لتدخل. إن لم تسجل بعد فاضغط على التسجيل.
            </p>
          </div>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم بالكامل" aria-label="الاسم بالكامل" autoComplete="name" />
          <input className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" aria-label="رقم الموبايل" />
          {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
          <button className="btn btn-p" type="submit" disabled={busy}>دخول</button>
          <button className="btn btn-d" type="button" onClick={() => setMode('register')}>لم تسجل بعد؟ سجّل الآن</button>
        </form>
      )}

      {gateOpen && step !== 'name' && (
        <div className="card stack gap12" style={{ padding: 16, marginTop: 14 }}>
          <div className="row gap8">
            <Icon name="shield" />
            <p className="eyebrow" style={{ margin: 0 }}>عندك كود خدام؟</p>
          </div>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
            الأمين فتح تسجيل الخدام. اكتب الكود اللي معاك وهنوديك لاستمارة الخدام.
          </p>
          <input className="input" dir="ltr" value={sCode} onChange={(e) => setSCode(e.target.value)} placeholder="كود الخدام" aria-label="كود الخدام" />
          <button className="btn btn-p" type="button" onClick={() => setMode('servant')}>كمّل كخادم</button>
        </div>
      )}
    </Shell>
  )
}
