import { useState, lazy, Suspense } from 'react'
import { useStore } from '../lib/store.jsx'
import { useMe, memberEnter } from '../lib/member.js'
import { Logo } from '../components/ui.jsx'
import { FAMILY_GROUPS } from '../lib/groups.js'
import { Editor, missingRequired } from './Profile.jsx'
import { PHONE_RE } from '../components/MemberInputs.jsx'

const Join = lazy(() => import('./Join.jsx'))

const ENTER_MSG = {
  not_found: 'لم نعثر على عضو بهذا الاسم والرقم. تأكد من كتابتهما كما سجلتهما، أو تواصل مع أمين الأسرة.',
  locked: 'محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.',
  already_linked: 'هذا الجهاز مرتبط بعضوية أخرى. اضغط خروج ثم حاول مرة أخرى.',
  bad_phone: 'اكتب رقم الموبايل كاملاً (11 رقماً)',
  bad_name: 'اكتب اسمك بالكامل',
  no_session: 'اضغط خروج ثم ابدأ من جديد',
}

function Shell({ children }) {
  return (
    <div className="shell">
      <div className="scroll" style={{ padding: '28px 22px 36px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <Logo size={96} float ring />
        </div>
        {children}
      </div>
    </div>
  )
}

// بوابة العضو: الحساب لازم يكون مربوط بعضوية، والعضوية لازم تتقبل قبل دخول التطبيق
// الفرقة من صف العضو (members.year: الأولى / الثانية / الثالثة / الرابعة)
function yearIndex(y) {
  const v = String(y || '').replace(/[أإآ]/g, 'ا')
  return ['الاولي', 'الثانيه', 'الثالثه', 'الرابعه'].findIndex((k) => v.replace(/ى/g, 'ي').replace(/ة/g, 'ه').includes(k))
}

export function ReviewCard({ name, year, onRefresh, onSignOut }) {
  const i = yearIndex(year)
  const groups = i < 0 ? [FAMILY_GROUPS[0]] : [FAMILY_GROUPS[0], FAMILY_GROUPS[i + 1]]
  return (
    <Shell>
      <div className="card" style={{ padding: 20, textAlign: 'center' }}>
        <p className="h3" style={{ margin: '0 0 8px' }}>طلبك قيد المراجعة</p>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.9 }}>
          استلمنا بياناتك يا {name}. فور قبول أمين الأسرة عضويتك ستتمكن من دخول التطبيق. وإلى ذلك الحين انضم إلى جروب الأسرة وجروب فرقتك (إن كانت فرقتك مسجلة):
        </p>
      </div>
      <div className="stack gap12" style={{ marginTop: 16 }}>
        {groups.map((g) => (
          <a key={g.url} className="btn btn-d" style={{ textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }} href={g.url} target="_blank" rel="noopener noreferrer">{g.label}</a>
        ))}
        <button className="btn btn-p" type="button" onClick={onRefresh}>تحديث الحالة</button>
        <button className="btn btn-ghost" type="button" onClick={onSignOut}>خروج</button>
      </div>
    </Shell>
  )
}

export default function Gate({ children }) {
  const { isAdmin, signOut, t } = useStore()
  const { loading, me, error, reload } = useMe()
  const [mode, setMode] = useState('link') // link | register
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  if (isAdmin) return children
  if (loading) return <Shell><p className="muted" style={{ textAlign: 'center' }}>…</p></Shell>
  if (error) {
    return (
      <Shell>
        <p className="muted" style={{ textAlign: 'center' }} role="alert">تعذر التحقق من حسابك. تأكد من الإنترنت وحاول مرة أخرى.</p>
        <div className="stack gap12" style={{ marginTop: 16 }}>
          <button className="btn btn-p" type="button" onClick={reload}>حاول مرة أخرى</button>
          <button className="btn btn-ghost" type="button" onClick={signOut}>خروج</button>
        </div>
      </Shell>
    )
  }
  if (me && me.status === 'accepted') {
    const miss = missingRequired(me, !!me.photo_path)
    if (miss.length === 0) return children
    return (
      <div className="shell">
        <div className="scroll" style={{ padding: '20px 18px 36px' }}>
          <div className="card" style={{ padding: 16, marginBottom: 14 }}>
            <p className="h3" style={{ margin: '0 0 6px' }}>{t('أكمل بياناتك لتدخل التطبيق')}</p>
            <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>{miss.map((k) => t(k)).join('، ')}</p>
          </div>
          <Editor key={me.id} me={me} photo={null} reload={reload} onNotify={() => {}} strict />
          <button className="btn btn-ghost" type="button" style={{ marginTop: 12 }} onClick={signOut}>خروج</button>
        </div>
      </div>
    )
  }

  if (me) {
    return <ReviewCard name={String(me.full_name || '').split(' ')[0]} year={me.year} onRefresh={reload} onSignOut={signOut} />
  }

  if (mode === 'register') {
    return (
      <div className="shell">
        <Suspense fallback={null}>
          <Join onNotify={(t) => setMsg(t)} onRegistered={async (r) => { try { await memberEnter(r.phone, r.name) } catch { /* يدخل بالاسم والرقم يدوياً */ } reload() }} onDone={() => { setMsg('تم التسجيل. اكتب اسمك ورقمك لندخلك.'); setMode('link') }} />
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
      else setMsg(ENTER_MSG[r] || 'تعذر الدخول، حاول مرة أخرى')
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
        <button className="btn btn-ghost" type="button" onClick={signOut}>خروج</button>
      </form>
    </Shell>
  )
}
