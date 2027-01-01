import ScreenGuard from './components/ScreenGuard.jsx'
import Profile from './screens/Profile.jsx'
import { About, First, Contact, Gallery } from './screens/Sections.jsx'
import { Events, Archive, Search, Quiz } from './screens/Main.jsx'
import { ensureGuard, reGuard } from './lib/backnav.js'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from './lib/store.jsx'
import { GO_TABS, GO_PAGES } from './lib/dests.js'
import Dock from './components/Dock.jsx'
import InstallBar from './components/InstallBar.jsx'
import { Icon, Logo, Skeleton, Toast, BackBtn, useOnline } from './components/ui.jsx'
import { OfflineScreen, OfflineBar } from './components/Offline.jsx'
import { Welcome, SignIn } from './screens/Auth.jsx'
import { startMemberSession } from './lib/data.js'
import { seedNotifications, refreshUnread } from './lib/notif.js'
import { startPresence, stopPresence } from './lib/presence.js'
import Home from './screens/Home.jsx'
import { PrivacyPage, TermsPage } from './screens/Legal.jsx'
import Gate from './screens/Gate.jsx'

// الشاشات التانية بتتحمل لما الشخص يفتحها، عشان التطبيق يفتح أسرع على النت الضعيف
const Library = lazy(() => import('./screens/Library.jsx').then((m) => ({ default: m.Library })))
const Attendance = lazy(() => import('./screens/Attendance.jsx'))
const Join = lazy(() => import('./screens/Join.jsx'))
const Training = lazy(() => import('./screens/Training.jsx'))
const Account = lazy(() => import('./screens/Account.jsx').then((m) => ({ default: m.Account })))
const Settings = lazy(() => import('./screens/Account.jsx').then((m) => ({ default: m.Settings })))
const Prayers = lazy(() => import('./screens/Account.jsx').then((m) => ({ default: m.Prayers })))
const Birthdays = lazy(() => import('./screens/Account.jsx').then((m) => ({ default: m.Birthdays })))
const Poll = lazy(() => import('./screens/Play.jsx').then((m) => ({ default: m.Poll })))
const Competitions = lazy(() => import('./screens/Play.jsx').then((m) => ({ default: m.Competitions })))
const Exam = lazy(() => import('./screens/Play.jsx').then((m) => ({ default: m.Exam })))
const Forms = lazy(() => import('./screens/Forms.jsx').then((m) => ({ default: m.Forms })))
const Assistant = lazy(() => import('./screens/Assistant.jsx'))
const Notifications = lazy(() => import('./screens/Notifications.jsx'))
const Posters = lazy(() => import('./screens/Posters.jsx'))
const AdminGate = lazy(() => import('./screens/Admin.jsx').then((m) => ({ default: m.AdminGate })))
const AdminPanel = lazy(() => import('./screens/Admin.jsx').then((m) => ({ default: m.AdminPanel })))

function ScreenFallback() {
  return (
    <div className="scroll" style={{ paddingTop: 24 }}>
      <Skeleton rows={3} />
    </div>
  )
}


// ترحيب أول مرة بعد الدخول (بيظهر مرة واحدة بس)
const ONB_STEPS = [
  { ico: '🙏', h: 'أهلاً بك في أسرة آڤا مينا', p: 'آية اليوم، وسؤال اليوم، والفعاليات والترانيم، كلها في مكان واحد.' },
  { ico: '🔔', h: 'خلي آية اليوم توصلك', p: 'يمكنك تفعيل الإشعارات من الإعدادات لتتذكر الآية والسؤال كل يوم، ويمكنك إلغاؤها في أي وقت.' },
  { ico: '👤', h: 'أكمل بياناتك', p: 'من "حسابي" يمكنك الاطلاع على بياناتك وتعديلها، ومتابعة الفعاليات والمجموعات.' },
]
// جولة الخدام (مختلفة عن الأعضاء)
const STAFF_STEPS = [
  { ico: '🕊️', h: 'أهلاً بك يا خادم أسرة آڤا مينا', p: 'دخلت بحساب الخدام، فبتشوف التطبيق ومعاه أدوات الخدمة اللي مش بتظهر للأعضاء.' },
  { ico: '🛠️', h: 'لوحة أمين الأسرة', p: 'من "المزيد" ثم "لوحة الأمين" تقدر تتابع الأعضاء وتراجع الطلبات الجديدة وطلبات الأجهزة وتسجل الافتقاد.' },
  { ico: '✅', h: 'مراجعة الطلبات', p: 'أي عضو جديد أو موبايل جديد بيظهر في "الأعضاء > الكل > طلبات المراجعة"، وانت اللي تقبل أو ترفض.' },
  { ico: '🔔', h: 'فعّل الإشعارات', p: 'من "حسابي" فعّل إشعارات آية اليوم وسؤال اليوم عشان توصلك كل يوم.' },
]
// الشاشات اللي بتتفتح من شيت «المزيد»: الشريط السفلي يعلّم تبويب «المزيد» مش «الرئيسية»
// كل الشاشات الفرعية (اللي بتتفتح فوق تبويب) الشريط السفلي يعلّم «المزيد» — ما عدا تبويبات الشريط نفسها
const MORE_TAB_SCREENS = ['about', 'account', 'adminGate', 'adminPanel', 'attendance', 'birthdays', 'comps', 'contact', 'events', 'exam', 'first', 'forms', 'gallery', 'notifications', 'poll', 'posters', 'prayers', 'privacy', 'profile', 'search', 'settings', 'terms', 'training']

function Onboarding({ onDone, staff }) {
  const { t } = useStore()
  const [i, setI] = useState(0)
  const STEPS = staff ? STAFF_STEPS : ONB_STEPS
  const st = STEPS[i]
  const last = i === STEPS.length - 1
  return (
    <div className="sheet-back" style={{ zIndex: 60, display: 'grid', placeItems: 'center' }} role="dialog" aria-modal="true" aria-label={t('الترحيب')}>
      <div className="card" style={{ maxWidth: 340, padding: 24, textAlign: 'center' }}>
        <div className="row" style={{ marginBottom: 6 }}>
          <BackBtn label={t('back')} onClick={() => (i === 0 ? onDone() : setI(i - 1))} />
        </div>
        <div style={{ fontSize: 44 }}>{st.ico}</div>
        <p className="h3" style={{ margin: '10px 0 4px' }}>{t(st.h)}</p>
        <p className="small muted" style={{ margin: 0 }}>{t(st.p)}</p>
        <div className="row gap8" style={{ justifyContent: 'center', margin: '14px 0' }}>
          {STEPS.map((_, k) => (
            <span key={k} style={{ width: 8, height: 8, borderRadius: '50%', background: k === i ? 'var(--gold)' : 'var(--gold-soft)' }} />
          ))}
        </div>
        <button type="button" className="btn btn-gold" style={{ width: '100%' }} onClick={() => (last ? onDone() : setI(i + 1))}>
          {last ? t('حسناً، لنبدأ') : t('التالي')}
        </button>
      </div>
    </div>
  )
}

function AppInner() {
  const { t, S, session, isMember, isAdmin, ready, isConfigured, refreshSettings } = useStore()
  const online = useOnline()
  const [tab, setTab] = useState('home')
  const [stack, setStack] = useState([]) // شاشات فوق الشريط (زي إعدادات، لوحة الأمين...)
  const [authStep, setAuthStep] = useState('welcome')
  const [welcomed, setWelcomed] = useState(() => { try { return localStorage.getItem('ava_welcomed') === '1' } catch { return false } })
  const markWelcomed = () => { try { localStorage.setItem('ava_welcomed', '1') } catch { /* مفيش تخزين */ } setWelcomed(true) }
  const [starting, setStarting] = useState(false)
  const [startErr, setStartErr] = useState('')
  const [email, setEmail] = useState('')
  const [sheet, setSheet] = useState(false)
  const [toast, setToast] = useState(null)
  const onbKey = isAdmin ? 'ava_onb_staff' : 'ava_onb' // على مستوى الجهاز: الجولة تظهر مرة واحدة بس
  const [showOnb, setShowOnb] = useState(false)
  // الجولة تظهر لكل عضو عند أول دخول له على الجهاز
  useEffect(() => {
    if (!isMember || !session?.user?.id) return
    try {
      const seen = localStorage.getItem(onbKey) || Object.keys(localStorage).some((k) => (isAdmin ? k.startsWith('ava_onb_staff') : /^ava_onb_(?!staff)/.test(k)))
      setShowOnb(!seen)
    } catch {
      setShowOnb(false)
    }
  }, [isMember, isAdmin, session?.user?.id, onbKey])
  // أي حد دخل فعلاً ما يشوفش الترحيب تاني
  useEffect(() => {
    if (isMember && !welcomed) markWelcomed()
  }, [isMember]) // eslint-disable-line react-hooks/exhaustive-deps
  // الجهاز اللي شاف الترحيب قبل كده: نبدأ الجلسة تلقائي من غير ما نعرضه
  useEffect(() => {
    if (!ready || isMember || !welcomed || !isConfigured || starting || startErr) return
    setStarting(true)
    startMemberSession()
      .catch(() => setStartErr('تعذر البدء. تأكد من الإنترنت وحاول مرة أخرى.'))
      .finally(() => setStarting(false))
  }, [ready, isMember, welcomed]) // eslint-disable-line react-hooks/exhaustive-deps
  // لو الصفحة اتحمّلت تاني وهو بيختار ملف في تسليم التاسكات: نرجّعه لنفس الصفحة
  const resumed = useRef(false)
  useEffect(() => {
    if (resumed.current || !ready) return
    try {
      const r = JSON.parse(localStorage.getItem('ava_resume') || 'null')
      if (!(r && (r.tab || r.stack || r.mtab) && Date.now() - r.ts < 5 * 60 * 1000)) { resumed.current = true; localStorage.removeItem('ava_resume'); return }
      if ((r.stack && r.stack.length) || r.mtab) { resumed.current = true; go({ stack: r.stack || [], ...(r.mtab ? { tab: r.mtab } : {}) }, true) } else if (isAdmin) { resumed.current = true; go({ stack: ['adminPanel'] }, true) }
    } catch { resumed.current = true }
  }, [ready, isAdmin]) // eslint-disable-line react-hooks/exhaustive-deps
  const libraryVisible = S.hide_resources !== '1' // بيتحكم فيه الأمين من إعدادات الموقع

  // زرار الرجوع: كل شاشة بتتسجل في تاريخ المتصفح، فالرجوع بيقفل الشاشة بدل ما يطلّع من التطبيق
  const navRef = useRef({ tab: 'home', stack: [], sheet: false, authStep: 'welcome' })
  navRef.current = { tab, stack, sheet, authStep }
  window.__avaStack = stack
  window.__avaTab = tab
  const [fabHide, setFabHide] = useState(false)
  useEffect(() => {
    let tm
    const on = () => {
      setFabHide(true)
      clearTimeout(tm)
      tm = setTimeout(() => setFabHide(false), 700)
    }
    document.addEventListener('scroll', on, true)
    return () => {
      document.removeEventListener('scroll', on, true)
      clearTimeout(tm)
    }
  }, [])
  const apply = useCallback((n) => {
    setTab(n.tab)
    setStack(n.stack)
    setSheet(n.sheet)
    setAuthStep(n.authStep)
  }, [])
  const go = useCallback(
    (patch, replace = false) => {
      const next = { ...navRef.current, ...patch }
      apply(next)
      if (replace) window.history.replaceState(next, '')
      else window.history.pushState(next, '')
    },
    [apply],
  )
  // الرجوع من الرئيسية بيفضل في التطبيق (مفيش خروج بالرجوع)
  useEffect(() => {
    const home = { tab: 'home', stack: [], sheet: false, authStep: 'welcome' }
    ensureGuard(navRef.current)
    const onPop = (e) => {
      const st = e.state
      if (st && st.root) {
        // الرجوع من الرئيسية ما بيعملش حاجة ومبيقفلش التطبيق
        apply(home)
        reGuard(home)
        return
      }
      if (st && st.tab !== undefined) apply(st)
      else if (!st || !st.gm) apply(home)
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
    }
  }, [apply])

  const push = useCallback((name) => go({ stack: [...navRef.current.stack, name] }), [go])
  // العضو (مش الأمين): نبضة حضور، ورجوع لنفس الصفحة لو غاب أقل من دقيقة، وإلا يبدأ من الأول
  const isPlainMember = isMember && !isAdmin && ready
  const canNav = isMember && ready // أعضاء وأمناء
  useEffect(() => {
    if (!isPlainMember) return
    startPresence()
    return () => stopPresence()
  }, [isPlainMember])
  const navDone = useRef(false)
  // لقطة الصفحة الحالية: بتتكتب باستمرار (مش بس وقت الخروج) عشان لو النظام قتل التطبيق فجأة نلاقي آخر صفحة
  const writeSnap = useCallback(() => {
    if (!canNav) return
    try {
      const n = navRef.current
      const inAdmin = (n.stack || []).includes('adminPanel')
      let prevAdm = null
      try { prevAdm = (JSON.parse(localStorage.getItem('ava_nav') || 'null') || {}).adm || null } catch { /* ignore */ }
      localStorage.setItem('ava_nav', JSON.stringify({ tab: n.tab, stack: n.stack, sc: (document.querySelector('.scroll') || {}).scrollTop || 0, adm: inAdmin ? ((window.history.state || {}).adm || prevAdm || null) : null, ts: Date.now(), left: Date.now() }))
    } catch { /* ignore */ }
  }, [canNav])
  useEffect(() => {
    if (!canNav || navDone.current) return
    try {
      const r = JSON.parse(localStorage.getItem('ava_nav') || 'null')
      // صفحة أمين: نستنى لحد ما نتأكد إنه أمين (الدور بيتأكد في الخلفية)
      if (r && r.adm && !isAdmin) { if (!window.__avaNavWait) window.__avaNavWait = setTimeout(() => { navDone.current = true; try { localStorage.removeItem('ava_nav') } catch { /* ignore */ } }, 12000); return }
      navDone.current = true
      // آخر مرة كان في التطبيق = أحدث وقت اتكتبت فيه اللقطة (ts) أو وقت الخروج (left)
      const away = r ? Date.now() - Math.max(r.ts || 0, r.left || 0) : Infinity
      if (!(r && away < 60 * 1000)) { try { localStorage.removeItem('ava_nav') } catch { /* ignore */ } return }
      if (r.adm) localStorage.setItem('ava_resume', JSON.stringify({ tab: r.adm, stack: ['adminPanel'], ts: Date.now() }))
      if ((r.stack && r.stack.length) || (r.tab && r.tab !== 'home')) go({ tab: r.tab || 'home', stack: r.stack || [], sheet: false }, true)
      else if (r.adm) go({ stack: ['adminPanel'] }, true)
      if (r.sc > 0) for (const ms of [150, 500, 1100, 2000]) setTimeout(() => { const el = document.querySelector('.scroll'); if (el) el.scrollTop = r.sc }, ms)
    } catch { navDone.current = true }
  }, [canNav, isAdmin]) // eslint-disable-line react-hooks/exhaustive-deps
  // أي تنقل بيحدّث اللقطة (بعد ما الاستئناف يخلص عشان ما نكتبش فوق اللقطة القديمة)
  useEffect(() => {
    if (!canNav || !navDone.current) return
    writeSnap()
  }, [canNav, tab, stack, sheet, writeSnap])
  useEffect(() => {
    if (!canNav) return
    let hiddenAt = 0
    const busy = () => {
      try {
        if (window.__avaPick || (window.__avaHold && window.__avaHold > Date.now())) return true
        const pp = +localStorage.getItem('ava_pp')
        if (pp && Date.now() - pp < 15 * 60 * 1000) return true
        if (localStorage.getItem('ava_draft')) return true
      } catch { /* ignore */ }
      return false
    }
    const onVis = () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); writeSnap(); return }
      // رجع في أقل من دقيقة: اللقطة بتفضل مكانها (ومحدّثة أصلاً) عشان لو الصفحة اتحمّلت تاني نرجع لنفس المكان
      if (hiddenAt && Date.now() - hiddenAt > 60 * 1000 && !busy()) { hiddenAt = 0; window.location.reload(); return }
      hiddenAt = 0
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', writeSnap)
    // نبضة كل 20 ثانية وهو فاتح التطبيق: لو النظام قتل التطبيق من غير أي إشارة، آخر لقطة تبقى حديثة
    const beat = setInterval(() => { if (document.visibilityState === 'visible') writeSnap() }, 20000)
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', writeSnap); clearInterval(beat) }
  }, [canNav, writeSnap])
  // فتح إشعار على الحاجة اللي بيتكلم عنها (التطبيق مقفول أو مفتوح)
  const goReady = isMember && ready
  useEffect(() => {
    if (!goReady) return
    const run = () => {
      let g = null
      try { g = JSON.parse(sessionStorage.getItem('ava_go') || 'null'); sessionStorage.removeItem('ava_go') } catch { /* ignore */ }
      if (!g || !g.go || Date.now() - g.ts > 10 * 60 * 1000) return
      const base = { sheet: false }
      const TABS = GO_TABS
      const PAGES = GO_PAGES
      if (g.go === 'libsec') {
        try { sessionStorage.setItem('ava_go_sec', g.item || '') } catch { /* ignore */ }
        go({ ...base, tab: 'library', stack: [] })
        setTimeout(() => window.dispatchEvent(new Event('ava-go-sec')), 300)
      } else if (PAGES[g.go]) go({ ...base, tab: 'home', stack: [PAGES[g.go]] })
      else if (TABS.includes(g.go) && g.go !== 'home') go({ ...base, tab: g.go, stack: [] })
      else if (g.go === 'home') go({ ...base, tab: 'home', stack: [] })
      else if (g.go === 'lib') {
        if (g.item) { try { sessionStorage.setItem('ava_go_item', g.item) } catch { /* ignore */ } }
        go({ ...base, tab: 'library', stack: [] })
      } else {
        go({ ...base, tab: 'home', stack: [] })
        const id = g.go === 'greeting' ? 'n-greeting' : g.go === 'bday' ? 'n-bday' : g.go === 'story' ? 'n-story' : 'n-verse'
        let n = 0
        const iv = setInterval(() => { const el = document.getElementById(id); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); clearInterval(iv) } else if (++n > 20) clearInterval(iv) }, 250)
      }
    }
    run()
    window.addEventListener('ava-go', run)
    return () => window.removeEventListener('ava-go', run)
  }, [goReady]) // eslint-disable-line react-hooks/exhaustive-deps
  const back = useCallback(() => window.history.back(), [])
  const pickTab = useCallback(
    (id) => {
      const n = navRef.current
      if (id === n.tab && n.stack.length === 0 && !n.sheet) return
      go({ tab: id, stack: [], sheet: false }, n.sheet)
    },
    [go],
  )
  const notify = useCallback((text) => setToast(text), [])

  // زرار التحديث: تحديث ناعم في نفس الصفحة — من غير reload.
  // بنعمل reload بس لو فيه نسخة جديدة فعلًا على السيرفر (الباندل اتغيّر)، أو لو الـservice worker
  // لقى نسخة جديدة (ساعتها هو اللي بيعمل reload من main.jsx).
  const [refreshKey, setRefreshKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const softRefresh = useCallback(async () => {
    if (refreshing) return
    setRefreshing(true)
    // لو في الآخر احتجنا reload (نسخة جديدة فعلًا) نرجع لنفس الشاشة بعد التحميل
    try { localStorage.setItem('ava_resume', JSON.stringify({ stack: window.__avaStack || [], mtab: window.__avaTab && window.__avaTab !== 'home' ? window.__avaTab : null, tab: (window.history.state || {}).adm || null, ts: Date.now() })) } catch { /* ignore */ }
    try {
      const cur = [...document.querySelectorAll('script[type="module"]')].map((x) => x.src).find((x) => /\/assets\/index-/.test(x))
      const path = cur ? new URL(cur, location.href).pathname : ''
      if (path) {
        const res = await fetch('/index.html?ts=' + Date.now(), { cache: 'no-store' })
        const html = await res.text()
        const m = html.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/)
        if (m && m[0] !== path) { window.location.reload(); return }
      }
    } catch { /* من غير نت: نكمل تحديث ناعم بالمحتوى الموجود */ }
    try {
      const reg = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? await navigator.serviceWorker.getRegistration() : null
      if (reg && reg.update) reg.update()
    } catch { /* ignore */ }
    // نفس الصفحة ونفس مكان السكرول: بنفتكر أماكن التمرير، نعيد بناء الشاشة الحالية (بترجع تجيب المحتوى)،
    // ونرجّع التمرير مكانه
    const spots = [...document.querySelectorAll('.scroll')].map((el) => el.scrollTop)
    const pageY = window.scrollY
    try { refreshSettings && refreshSettings() } catch { /* ignore */ }
    setRefreshKey((k) => k + 1)
    const restore = () => {
      document.querySelectorAll('.scroll').forEach((el, i) => { if (spots[i]) el.scrollTop = spots[i] })
      if (pageY) window.scrollTo(0, pageY)
    }
    requestAnimationFrame(() => requestAnimationFrame(restore))
    setTimeout(() => { restore(); setRefreshing(false); notify(t('تم التحديث')) }, 300)
  }, [refreshing, refreshSettings, notify, t])

  // إشعارات النهارده: السيرفر بيجهّزها لو مش موجودة، وبعدها بنحدّث الرقم اللي على الجرس
  useEffect(() => {
    if (!isMember || !ready) return
    let dead = false
    ;(async () => {
      await seedNotifications()
      if (!dead) refreshUnread()
    })()
    return () => { dead = true }
  }, [isMember, ready])

  // بعد الدخول نحمّل باقي الشاشات في الخلفية، عشان تفتح فوراً لما الشخص يضغط
  useEffect(() => {
    if (!isMember) return
    const id = setTimeout(() => {
      import('./screens/Join.jsx')
      import('./screens/Account.jsx')
    }, 1500)
    return () => clearTimeout(id)
  }, [isMember])

  if (!ready) {
    // من غير نت: بدل ما نفضل على اللوجو، نقول للشخص بصراحة إن مفيش اتصال
    if (!online) return <OfflineScreen />
    return (
      <div className="shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Logo size={96} float ring />
      </div>
    )
  }

  // مش مسجل: ترحيب ودخول بس. شاشة الترحيب بتظهر مرة واحدة بس على الجهاز، وبعدها بنبدأ الجلسة لوحدنا
  if (!isMember) {
    if (welcomed && authStep === 'welcome' && !startErr) {
      if (!online) return <OfflineScreen />
      return (
        <div className="shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Logo size={96} float ring />
        </div>
      )
    }
    return (
      <div className="shell">
        <div style={{ width: '100%' }}>
          <InstallBar />
        </div>
        {authStep === 'welcome' && (
          <Welcome
            busy={starting}
            error={startErr}
            onStart={async () => {
              setStarting(true)
              setStartErr('')
              try {
                await startMemberSession()
                markWelcomed()
              } catch {
                setStartErr('تعذر البدء. تأكد من الإنترنت وحاول مرة أخرى.')
              } finally {
                setStarting(false)
              }
            }}
          />
        )}
        {authStep === 'signin' && (
          <SignIn
            email={email}
            setEmail={setEmail}
            onBack={() => window.history.back()}
            onNotify={notify}
          />
        )}
        {toast && <Toast text={toast} onDone={() => setToast(null)} />}
      </div>
    )
  }

  const current = stack.at(-1)
  let screen
  if (current === 'settings')
    screen = (
      <Settings
        onBack={back}
        onAdminEntry={() => push(isAdmin ? 'adminPanel' : 'adminGate')}
        onNotify={notify}
        onOpen={push}
        onWelcome={() => {
          try {
            localStorage.removeItem(onbKey)
          } catch {
            /* مفيش تخزين */
          }
          setShowOnb(true)
        }}
      />
    )
  else if (current === 'terms') screen = <TermsPage onBack={back} />
  else if (current === 'privacy') screen = <PrivacyPage onBack={back} />
  else if (current === 'search') screen = <Search onBack={back} />
  else if (current === 'assistant') screen = <Assistant onBack={back} onOpen={(n) => (n === 'quiz' ? pickTab('quiz') : push(n))} />
  else if (current === 'notifications')
    screen = (
      <Notifications
        onBack={back}
        onNotify={notify}
        onOpen={(dest) => {
          if (GO_PAGES[dest]) push(GO_PAGES[dest])
          else if (GO_TABS.includes(dest) && dest !== 'home') pickTab(dest)
          else go({ tab: 'home', stack: [], sheet: false })
        }}
      />
    )
  else if (current === 'events') screen = <Events onBack={back} />
  else if (current === 'attendance') screen = <Attendance onBack={back} />
  else if (current === 'prayers') screen = <Prayers onBack={back} onNotify={notify} />
  else if (current === 'birthdays') screen = <Birthdays onBack={back} />
  else if (current === 'library') screen = <Library onBack={back} />
  else if (current === 'posters') screen = <Posters onBack={back} onNotify={notify} />
  else if (current === 'about') screen = <About onBack={back} />
  else if (current === 'first') screen = <First onBack={back} onJoin={() => go({ tab: 'join', stack: [] })} />
  else if (current === 'contact') screen = <Contact onBack={back} onNotify={notify} />
  else if (current === 'gallery') screen = <Gallery onBack={back} />
  else if (current === 'poll') screen = <Poll onBack={back} />
  else if (current === 'comps') screen = <Competitions onBack={back} />
  else if (current === 'exam') screen = <Exam onBack={back} />
  else if (current === 'forms') screen = <Forms onBack={back} onNotify={notify} />
  else if (current === 'profile') screen = <Profile onBack={back} onNotify={notify} />
  else if (current === 'account') screen = <Account onBack={back} onSettings={() => push('settings')} onProfile={() => push('profile')} onAdmin={() => push('adminPanel')} onNotify={notify} />
  else if (current === 'adminGate') screen = <AdminGate onBack={back} onDone={() => go({ stack: ['adminPanel'] }, true)} />
  else if (current === 'training') screen = isAdmin ? <Training onBack={back} /> : null
  else if (current === 'adminPanel') screen = isAdmin ? <AdminPanel onBack={back} /> : null
  else {
    if (tab === 'home') screen = <Home onOpen={(n) => (n === 'quiz' ? pickTab('quiz') : push(n))} onNotify={notify} />
    else if (tab === 'quiz') screen = <Quiz onNotify={notify} onBack={back} />
    else if (tab === 'attendance') screen = <Attendance onBack={() => pickTab('home')} />
    else if (tab === 'join') screen = <Join onNotify={notify} onBack={back} onDone={() => pickTab('home')} />
    else if (tab === 'library') screen = <Library onBack={back} />
    else if (tab === 'archive') screen = <Archive onBack={back} />
  }


  return (
    <div className="shell">
      <InstallBar />
      {!online && !(tab === 'home' && !current) && <OfflineBar />}
      {!isConfigured && (
        <div className="small muted" style={{ textAlign: 'center', padding: '4px 0', background: 'var(--gold-soft)', color: 'var(--gold-text)' }}>
          {t('وضع تجريبي: لا توجد إعدادات Supabase بعد')}
        </div>
      )}
      <div key={`${tab}-${current || ''}-${refreshKey}`} className="reveal" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <Suspense fallback={<ScreenFallback />}>{screen}</Suspense>
      </div>

      <button type="button" className={`ava-refresh${tab === 'home' && !current && !sheet ? ' on-home' : ''}${refreshing ? ' busy' : ''}`} aria-label="تحديث" title="تحديث" disabled={refreshing} onClick={softRefresh}>⟳</button>

      <Dock
        active={current === 'assistant' ? null : MORE_TAB_SCREENS.includes(current) ? 'more' : tab}
        onTab={pickTab}
        onMore={() => go({ sheet: true })}
        onAssistant={() => push('assistant')}
        assistantOn={current === 'assistant'}
        libraryVisible={libraryVisible}
        staff={isAdmin}
      />

      {sheet && (
        <>
          <div className="sheet-back" onClick={() => window.history.back()} />
          <div className="sheet" role="dialog" aria-label={t('more')}>
            <div className="sheet-grip" />
            <div className="more-title">{t('more')}</div>
            <div className="more-grid">
            {isAdmin && (
              <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'training'] }, true)}>
                <span className="more-ic"><Icon name="sparkle" /></span>
                <span className="more-lb">التدريب</span>
              </button>
            )}
            {isAdmin && (
              <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'adminPanel'] }, true)}>
                <span className="more-ic"><Icon name="gear" /></span>
                <span className="more-lb">{t('لوحة الأمين')}</span>
              </button>
            )}
            <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'prayers'] }, true)}>
              <span className="more-ic"><Icon name="prayerbox" /></span>
                <span className="more-lb">{t('prayers')}</span>
            </button>
            <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'events'] }, true)}>
              <span className="more-ic"><Icon name="calendar" /></span>
                <span className="more-lb">{t('upcoming')}</span>
            </button>
            <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'attendance'] }, true)}>
              <span className="more-ic"><Icon name="users" /></span>
                <span className="more-lb">حضوري</span>
            </button>
            <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'birthdays'] }, true)}>
              <span className="more-ic"><Icon name="cake" /></span>
                <span className="more-lb">{t('birthdays')}</span>
            </button>
            <button type="button" className="more-tile" onClick={() => pickTab('archive')}>
              <span className="more-ic"><Icon name="archive" /></span>
                <span className="more-lb">{t('archive')}</span>
            </button>
            {S.hide_about !== '1' && (
              <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'about'] }, true)}>
                <span className="more-ic"><Icon name="users" /></span>
                <span className="more-lb">{t('about')}</span>
              </button>
            )}
            {S.hide_first !== '1' && (
              <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'first'] }, true)}>
                <span className="more-ic"><Icon name="question" /></span>
                <span className="more-lb">{t('first')}</span>
              </button>
            )}
            {S.hide_contact !== '1' && (
              <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'contact'] }, true)}>
                <span className="more-ic"><Icon name="bell" /></span>
                <span className="more-lb">{t('contact')}</span>
              </button>
            )}
            {S.hide_forms !== '1' && (
              <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'forms'] }, true)}>
                <span className="more-ic"><Icon name="copy" /></span>
                <span className="more-lb">{t('forms')}</span>
              </button>
            )}
            <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'poll'] }, true)}>
              <span className="more-ic"><Icon name="check" /></span>
                <span className="more-lb">{t('poll')}</span>
            </button>
            <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'comps'] }, true)}>
              <span className="more-ic"><Icon name="quiz" /></span>
                <span className="more-lb">{t('comps')}</span>
            </button>
            <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'search'] }, true)}>
              <span className="more-ic"><Icon name="search" /></span>
                <span className="more-lb">{t('search')}</span>
            </button>
            <button type="button" className="more-tile" onClick={() => go({ sheet: false, stack: [...navRef.current.stack, 'account'] }, true)}>
              <span className="more-ic"><Icon name="user" /></span>
                <span className="more-lb">{t('account')}</span>
            </button>
          </div>
          </div>
        </>
      )}

      {showOnb && (
        <Onboarding
          staff={isAdmin}
          onDone={() => {
            try {
              localStorage.setItem(onbKey, '1')
            } catch {
              /* تجاهل */
            }
            setShowOnb(false)
          }}
        />
      )}
      {toast && <Toast text={toast} onDone={() => setToast(null)} />}
    </div>
  )
}


export default function App() {
  const { isMember, ready } = useStore()
  if (!ready || !isMember) return <AppInner />
  return (
    <Gate>
      <ScreenGuard />
      <AppInner />
    </Gate>
  )
}
