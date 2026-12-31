import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { useStore } from '../lib/store.jsx'
import { useMe, memberEnter, savedMember, rememberMember, forgetMember, holdEnter, enterHeld } from '../lib/member.js'
import { Logo, BackBtn, Icon } from '../components/ui.jsx'
import { ensureGuard, reGuard } from '../lib/backnav.js'
import { groupsForYear, openGroup } from '../lib/groups.js'
import { Editor, missingRequired } from './Profile.jsx'
import { supabase } from '../lib/supabase.js'
import { PHONE_RE } from '../components/MemberInputs.jsx'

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

// سبب رفض تسجيل الخدام كما رجع من السيرفر: كود + رسالة، وكلام قصير للمستخدم
function whyServant(er) {
  const code = String((er && (er.code || er.status || er.statusCode)) || '')
  const m = String((er && (er.message || er.error_description || er.details || er.hint)) || er || '')
  const all = `${code} ${m}`.trim()
  // رسالة عربية جاهزة من قاعدة البيانات (تريجر أو دالة) — تتعرض زي ما هي
  if (/[\u0600-\u06FF]/.test(m)) return { msg: m, raw: all }
  if (/already registered|user already|email_exists|duplicate key|23505/i.test(all)) return { msg: 'البريد أو الرقم مسجل بالفعل. جرّب «دخول الخدام» بنفس البريد، أو كلم أمين الأسرة.', raw: all }
  if (/weak|password should be|at least 6|pwned|compromis/i.test(all)) return { msg: 'كلمة السر ضعيفة: استخدم 8 أحرف أو أرقام على الأقل، ومش كلمة مستخدمة قبل كده.', raw: all }
  if (/rate|too many|over_email|for security purposes/i.test(all)) return { msg: 'محاولات كثيرة في وقت قصير. استنى دقيقة وحاول تاني.', raw: all }
  if (/network|fetch|timeout/i.test(all)) return { msg: 'النت فصل والطلب مش اتأكد. جرّب تاني لما النت يرجع.', raw: all }
  if (/row-level|policy|permission|42501/i.test(all)) return { msg: 'السيرفر رفض العملية (صلاحيات). كلم أمين الأسرة.', raw: all }
  return { msg: 'السيرفر رفض التسجيل. السبب مكتوب تحت.', raw: all || 'unknown' }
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

// الجهاز بيفضل فاكر العضو اللي سجل أو دخل عليه: بنحفظ الاسم والرقم بعد أي دخول ناجح،
// وبنحاول ندخّله لوحدنا أول ما التطبيق يفتح. السبب إن جلسة العضو مجهولة وعلى تخزين
// المتصفح، فأي تنظيف للجهاز كان بيرجّعه بره التطبيق ويطلب منه يكتب الاسم والرقم من الأول.
const firstNameOf = (n) => String(n || '').trim().split(/\s+/)[0] || ''

// شاشة «مستني موافقة» واحدة للحالتين: عضو لسه الأمين ما قبلوش، وجهاز جديد مستني موافقة.
// الاتنين مش خروج من التطبيق، وكل واحدة فيهم ليها زرار تحديث بيحاول تاني بنفس البيانات المحفوظة.
function EntryHold({ title, note, msg, busy, onRefresh, onSwitch }) {
  return (
    <Shell>
      <div className="card" style={{ padding: 20, textAlign: 'center' }}>
        <p className="h3" style={{ margin: '0 0 8px' }}>{title}</p>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.9 }}>{note}</p>
      </div>
      {msg && <p className="hint" style={{ margin: '12px 0 0' }} role="alert">{msg}</p>}
      <GroupLinks />
      <button className="btn btn-p" type="button" style={{ marginTop: 16, width: '100%' }} disabled={busy} onClick={onRefresh}>
        {busy ? '…' : 'تحديث الحالة'}
      </button>
      {/* موبايل العيلة بيتشترك: لازم يبقى فيه طريق يدخل بيه عضو تاني من نفس الجهاز */}
      <button className="btn btn-ghost" type="button" style={{ marginTop: 8, width: '100%' }} onClick={onSwitch}>
        دخول بعضوية تانية على نفس الجهاز
      </button>
    </Shell>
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
  const [f, setF] = useState({ name: '', phone: '', email: (() => { try { return localStorage.getItem('ava_servant_email') || '' } catch { return '' } })(), password: '', password2: '', code: initialCode })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [raw, setRaw] = useState('')
  const [done, setDone] = useState(false) // false | 'review' | 'activate'
  const EMAIL_KEY = 'ava_servant_email'
  const savedEmail = (() => { try { return localStorage.getItem(EMAIL_KEY) || '' } catch { return '' } })()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  // بنحفظ البريد على الجهاز عشان «دخول الخدام» يلاقيه متعبّى لوحده، ومدير كلمات المرور يعرض الحفظ
  const remember = (email) => { try { localStorage.setItem(EMAIL_KEY, (email || '').trim()) } catch { /* ignore */ } }

  async function login(e) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
      if (error) { setMsg(/not confirmed/i.test(error.message || '') ? 'حسابك موجود بس محتاج تفعيل من أمين الأسرة.' : /invalid/i.test(error.message || '') ? 'كلمة السر أو البريد غير صحيح. لو نسيت كلمة السر اطلب من الأمين يعيّنلك كلمة جديدة.' : 'تعذر الدخول، حاول مرة أخرى'); return }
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
    setRaw('')
    try {
      // الطلب أولاً (مع كود الخدام، والتحقق في السيرفر)، ثم إنشاء الحساب
      const { data: r, error: re } = await supabase.rpc('servant_request', { p_name: f.name.trim(), p_phone: f.phone, p_email: f.email.trim(), p_code: f.code.trim() })
      if (re) throw re
      if (r === 'bad_code') return setMsg('كود الخدام غير صحيح')
      if (r === 'locked') return setMsg('محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.')
      if (r === 'closed') return setMsg('التسجيل للخدام غير مفتوح الآن. تواصل مع الأمين.')
      if (r === 'already_staff') return setMsg('هذا البريد أمين بالفعل. استخدم دخول الخدام.')
      if (r !== 'ok' && r !== 'exists') {
        console.error('[servant-request] unexpected', r)
        setRaw('rpc: ' + String(r || ''))
        return setMsg('السيرفر رفض الطلب. السبب مكتوب تحت.')
      }
      const { error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.password })
      if (error) {
        const m = error.message || ''
        console.error('[servant-signup]', error.code || error.status || '', m)
        if (/registered|exists/i.test(m)) {
          setRaw(`${error.code || ''} ${m}`.trim())
          return setMsg('هذا البريد مسجل من قبل. استخدم «دخول الخدام» بنفس البريد وكلمة السر.')
        }
        // السيرفر بيعمل الحساب الأول وبعدين بيبعت إيميل التأكيد. لو الإيميل فشل، الحساب موجود بس محتاج تفعيل
        if (/confirmation email|error sending|smtp/i.test(m)) { remember(f.email); return setDone('activate') }
        throw error
      }
      await supabase.auth.signOut()
      remember(f.email)
      setDone('review')
    } catch (er) {
      const w = whyServant(er)
      console.error('[servant-register]', er?.code || er?.status || '', er?.message || er)
      setRaw(w.raw)
      setMsg(w.msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell onBack={onBack}>
      {done ? (
        <div className="card" style={{ padding: 20, textAlign: 'center' }}>
          <p className="h3" style={{ margin: '0 0 8px' }}>{done === 'activate' ? 'طلبك وصل، بس الحساب لسه ما اتعملش' : 'تم إرسال طلبك'}</p>
          {done === 'activate' ? (
            <p className="small muted" style={{ margin: 0, lineHeight: 1.9 }}>
              سجّلنا طلبك باسمك ورقمك ووصل لأمين الأسرة، لكن إنشاء الحساب ما كمّلش لأن السيرفر مش قادر يبعت إيميل التأكيد دلوقتي. جرّب «إرسال الطلب» تاني بعد شوية، ولو المشكلة كمّلت كلم أمين الأسرة. البريد اللي هتستخدمه:{' '}
              <b dir="ltr" style={{ unicodeBidi: 'isolate', display: 'inline-block', wordBreak: 'break-all' }}>{savedEmail || f.email.trim()}</b>
            </p>
          ) : (
            <p className="small muted" style={{ margin: 0, lineHeight: 1.9 }}>
              طلبك وصل وبانتظار موافقة أمين الأسرة. مش هتفتح لك أي صلاحيات قبل الموافقة. بنحفظ بريدك{' '}
              <b dir="ltr" style={{ unicodeBidi: 'isolate', display: 'inline-block', wordBreak: 'break-all' }}>{savedEmail || f.email.trim()}</b> على الجهاز، فأول ما تدخل هتلاقيه متعبّى وتكتب كلمة السر بس.
            </p>
          )}
          <GroupLinks />
          <button className="btn btn-p" type="button" style={{ marginTop: 14, width: '100%' }} onClick={() => { setDone(false); setTab('login'); setMsg(''); setF((v) => ({ ...v, password: '', password2: '', code: '' })) }}>دخول الخدام</button>
          <button className="btn btn-ghost" type="button" style={{ marginTop: 8, width: '100%' }} onClick={onBack}>رجوع</button>
        </div>
      ) : (
        <form className="stack gap12" onSubmit={tab === 'login' ? login : register} noValidate>
          <div className="row gap8">
            <button type="button" className={`btn btn-sm ${tab === 'login' ? 'btn-p' : 'btn-d'}`} onClick={() => { setTab('login'); setMsg('') }}>دخول الخدام</button>
            <button type="button" className={`btn btn-sm ${tab === 'reg' ? 'btn-p' : 'btn-d'}`} onClick={() => { setTab('reg'); setMsg('') }}>تسجيل خادم جديد</button>
          </div>
          {tab === 'reg' && (
            <>
              <input className="input" id="sv-name" name="name" autoComplete="name" value={f.name} onChange={set('name')} placeholder="الاسم بالكامل" aria-label="الاسم بالكامل" />
              <input className="input" id="sv-phone" name="phone" type="tel" inputMode="numeric" maxLength={11} dir="ltr" autoComplete="tel-national" value={f.phone} onChange={set('phone')} placeholder="01XXXXXXXXX" aria-label="رقم الموبايل" />
              <input className="input" id="sv-code" name="servant-code" type="password" dir="ltr" autoComplete="off" value={f.code} onChange={set('code')} placeholder="كود الخدام (يعطيه لك الأمين)" aria-label="كود الخدام" />
            </>
          )}
          <input className="input" id="sv-email" name="email" type="email" inputMode="email" dir="ltr" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={f.email} onChange={set('email')} placeholder="البريد الإلكتروني" aria-label="البريد الإلكتروني" />
          <input className="input" id="sv-password" name="password" type="password" dir="ltr" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} placeholder="كلمة السر" aria-label="كلمة السر" />
          {tab === 'reg' && <input className="input" id="sv-password2" name="password-confirm" type="password" dir="ltr" autoComplete="new-password" value={f.password2 || ''} onChange={set('password2')} placeholder="أعد كتابة كلمة السر" aria-label="أعد كتابة كلمة السر" />}
          {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
          {raw && <p className="hint muted" dir="ltr" style={{ margin: '6px 0 0', fontSize: 11, opacity: 0.8, wordBreak: 'break-word', textAlign: 'left' }}>{raw}</p>}
          <button className="btn btn-p" type="submit" disabled={busy}>{tab === 'login' ? 'دخول' : 'إرسال الطلب'}</button>
          <button className="btn btn-ghost" type="button" onClick={onBack}>رجوع</button>
        </form>
      )}
    </Shell>
  )
}

export default function Gate({ children }) {
  const { isAdmin, signOut, t, session } = useStore()
  const { loading, me, error, reload } = useMe()
  // محاولة الدخول التلقائي بالبيانات المحفوظة على الجهاز: مرة واحدة في كل فتحة
  const autoTried = useRef(false)
  const [autoBusy, setAutoBusy] = useState(false)
  const [deviceAsk, setDeviceAsk] = useState(false)
  // الجهاز اللي عليه بيانات محفوظة: شاشة الانتظار هي الافتراضي، مش شاشة الدخول
  const [pendingName, setPendingName] = useState(() => firstNameOf((savedMember() || {}).name))
  // دخول/تسجيل الخدام مخفي عن الأعضاء: يُفتح فقط من رابط خاص (#servant) يعطيه الأمين للخدام
  const [mode, setMode] = useState(() => (typeof window !== 'undefined' && /^#\/?servant/i.test(window.location.hash) ? 'servant' : 'link')) // link | register | servant
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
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
  // بوابة تسجيل الخدام: بتظهر في شاشة الدخول بس لما الأمين يفتحها من لوحته
  useEffect(() => {
    let alive = true
    if (!supabase) return undefined
    supabase.rpc('servant_gate_state').then(({ data }) => { if (alive) setGate(data || null) }).catch(() => {})
    return () => { alive = false }
  }, [])
  passing.current = false

  // دخول تلقائي: الجهاز ده سجل أو دخل قبل كده، فمش هنطلب من العضو يكتب اسمه ورقمه تاني.
  // بيعمل محاولة واحدة بس في الفتحة، وبيهدى شوية لو المحاولة اتقفلت من السيرفر.
  useEffect(() => {
    if (loading || me || error || autoTried.current) return
    if (mode === 'servant' || mode === 'register') return
    if (session?.user?.email) return // حساب أمين/خادم بالإيميل، مش عضو
    const who = savedMember()
    if (!who) return
    // محاولة سابقة لسه في الهدنة: منكررهاش، بس بنفضل نوري شاشة الانتظار الصح
    const hold = enterHeld()
    if (hold) {
      if (hold.why === 'device') setDeviceAsk(true)
      return
    }
    autoTried.current = true
    setAutoBusy(true)
    memberEnter(who.phone, who.name)
      .then((r) => {
        if (r === 'ok') { setPendingName(''); setDeviceAsk(false); reload(); return }
        if (r === 'other_device') { holdEnter(6 * 60 * 60 * 1000, 'device'); setDeviceAsk(true); return }
        if (r === 'locked') { holdEnter(15 * 60 * 1000, 'locked'); setMsg(ENTER_MSG.locked); return }
        if (r === 'not_found' || r === 'bad_name' || r === 'bad_phone') { forgetMember(); return }
        // لسه مستني موافقة الأمين: نوريه شاشة المراجعة بدل شاشة الدخول،
        // ومنحاولش تاني مع كل فتحة (السيرفر بيحسب المحاولات) — الزرار بيحاول على طول
        holdEnter(10 * 60 * 1000, 'pending')
        setPendingName(firstNameOf(who.name))
      })
      .catch(() => {})
      .finally(() => setAutoBusy(false))
  }, [loading, me, error, mode, session]) // eslint-disable-line react-hooks/exhaustive-deps

  // عضو تاني على نفس الجهاز: بننسى المحفوظ ونرجّعه لشاشة الدخول
  const switchMember = () => {
    forgetMember()
    autoTried.current = true
    setPendingName('')
    setDeviceAsk(false)
    setMsg('')
    setMode('link')
  }

  // عضو تاني على جهاز فيه عضوية مربوطة: خروج كامل وبعدها شاشة الدخول
  const switchSigned = async () => {
    try { await signOut() } catch { /* ignore */ }
    switchMember()
  }

  // «تحديث الحالة» في شاشة الانتظار: بيعيد المحاولة بنفس البيانات المحفوظة
  const retryEnter = async () => {
    const who = savedMember()
    if (!who) { reload(); return }
    setAutoBusy(true)
    setMsg('')
    try {
      const r = await memberEnter(who.phone, who.name)
      if (r === 'ok') { setPendingName(''); setDeviceAsk(false); reload() }
      else if (r === 'other_device') { setPendingName(''); setDeviceAsk(true) }
      else if (r === 'not_found' || r === 'bad_name' || r === 'bad_phone') {
        forgetMember(); setPendingName(''); setDeviceAsk(false); setMsg(ENTER_MSG.not_found)
      } else if (r === 'locked') { holdEnter(15 * 60 * 1000, 'locked'); setMsg(ENTER_MSG.locked) }
      else setMsg('لسه مستني موافقة أمين الأسرة. جرّب تاني بعد شوية.')
    } catch {
      setMsg('تعذر الاتصال. تأكد من الإنترنت وحاول مرة أخرى')
    } finally {
      setAutoBusy(false)
    }
  }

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
    // مش خروج: الجهاز ده لسه محتاج موافقة الأمين
    return (
      <EntryHold
        title="الجهاز ده محتاج موافقة أمين الأسرة"
        note={`حسابك يا ${String(me.full_name || '').split(' ')[0]} مسجل عندنا، بس الدخول من الجهاز ده محتاج موافقة أمين الأسرة (بيحصل لما العضو يدخل من جهاز جديد). أول ما يوافق اضغط «تحديث الحالة» وهتدخل عادي.`}
        busy={autoBusy}
        onRefresh={reload}
        onSwitch={switchSigned}
      />
    )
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

  // لسه بنحاول ندخّله بالبيانات المحفوظة: نستنى شوية بدل ما نوريه شاشة الدخول وتختفي
  if (autoBusy) return <Shell><p className="muted" style={{ textAlign: 'center' }}>…</p></Shell>

  if (deviceAsk && mode === 'link') {
    return (
      <EntryHold
        title="الجهاز ده محتاج موافقة أمين الأسرة"
        note={`حسابك يا ${firstNameOf((savedMember() || {}).name)} مسجل عندنا، بس الدخول من الجهاز ده محتاج موافقة أمين الأسرة (بيحصل لما العضو يدخل من جهاز جديد). أول ما يوافق اضغط «تحديث الحالة» وهتدخل عادي.`}
        msg={msg}
        busy={autoBusy}
        onRefresh={retryEnter}
        onSwitch={switchMember}
      />
    )
  }

  if (pendingName && mode === 'link') {
    return (
      <EntryHold
        title="طلبك قيد المراجعة"
        note={`استلمنا بياناتك يا ${pendingName}. فور قبول أمين الأسرة عضويتك هتدخل التطبيق على طول من غير ما تكتب حاجة تاني.`}
        msg={msg}
        busy={autoBusy}
        onRefresh={retryEnter}
        onSwitch={switchMember}
      />
    )
  }

  if (mode === 'servant') return <ServantAuth onBack={() => { setMode('link'); setSCode('') }} initialCode={sCode} startTab="reg" />

  if (mode === 'register') {
    return (
      <div className="shell">
        {msg && <p className="hint" style={{ margin: 0, padding: '14px 22px 0', textAlign: 'center' }} role="status">{msg}</p>}
        <Suspense fallback={null}>
          <Join
            onBack={() => setMode('link')}
            onNotify={(t) => setMsg(t)}
            onRegistered={async (r) => {
              // الجهاز يفضل فاكر العضو بعد التسجيل، حتى لو السيرفر لسه بيراجع الطلب
              rememberMember(r.name, r.phone)
              autoTried.current = false
              try { await memberEnter(r.phone, r.name) } catch { /* يدخل بالاسم والرقم يدوياً */ }
              reload()
            }}
            onDone={() => { setMsg(savedMember() ? '' : 'تم التسجيل. اكتب اسمك ورقمك لندخلك.'); setMode('link') }}
          />
        </Suspense>
      </div>
    )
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

  return (
    <Shell>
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

      {gate && new Date(gate).getTime() > Date.now() && (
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
