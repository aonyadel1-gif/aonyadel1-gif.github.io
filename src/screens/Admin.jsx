import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { adminPasswordLogin, adminPanelUrl } from '../lib/data.js'
import { Icon } from '../components/ui.jsx'
import { Head } from './Main.jsx'
import { supabase, isConfigured } from '../lib/supabase.js'
import { ADMIN_TABS } from './admin/index.jsx'
import { AdminsTab } from './admin/admins.jsx'
import { PermsTab } from './admin/perms.jsx'
import { PagePasswords, PageGate } from './admin/pagepw.jsx'
import { takePendingAdminTab } from '../lib/adminnav.js'

// نفس أقسام admin.html الحالية (22 قسم)
const SECTIONS = [
  ['📊', 'نظرة عامة'],
  ['🎂', 'أعياد الميلاد'],
  ['🖼️', 'بوسترات الأعياد'],
  ['🧩', 'أقسام مخصصة'],
  ['🎓', 'الفرق'],
  ['🏛️', 'الأقسام'],
  ['🤝', 'الافتقاد'],
  ['👥', 'كل الأعضاء'],
  ['💡', 'الاقتراحات'],
  ['🙏', 'طلبات الصلاة'],
  ['📅', 'الفعاليات'],
  ['🏆', 'المسابقات'],
  ['🗂️', 'الأرشيف'],
  ['🗳️', 'التصويت'],
  ['📸', 'الصور بالشهور'],
  ['🛡️', 'الأمناء'],
  ['🧠', 'سؤال اليوم'],
  ['🔗', 'روابط للمشاركة'],
  ['🎓', 'المتخرجين والسجل'],
  ['⚙️', 'التحكم في الموقع'],
  ['✏️', 'نصوص الموقع'],
  ['📝', 'النماذج'],
]

const MAX_TRIES = 5 // قفل مؤقت على الجهاز ده (حماية إضافية، الحماية الأساسية في Supabase)

// بوابة الدخول: إيميل + كلمة سر، وبعدها بنتأكد إنه أمين (is_staff)
export function AdminGate({ onBack, onDone }) {
  const { t, setRole } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tries, setTries] = useState(0)
  const locked = tries >= MAX_TRIES

  async function submit(e) {
    e.preventDefault()
    if (locked) return
    setBusy(true)
    setError('')
    try {
      const res = await adminPasswordLogin(email.trim(), password)
      // وضع تجريبي (من غير Supabase): بنفتح الدور يدوي عشان تشوف اللوحة
      if (res.demo) setRole('admin')
      setPassword('')
      onDone()
    } catch {
      setTries((n) => n + 1)
      setPassword('')
      setError(tries + 1 >= MAX_TRIES ? t('تم إيقاف الدخول مؤقتاً. جرّب بعد قليل.') : t('wrongLogin'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow={t('adminOnly')} title={t('adminGateTitle')} />
      <p className="muted reveal" style={{ margin: '0 0 20px' }}>{t('adminGateText')}</p>
      <form className="stack gap16" onSubmit={submit} noValidate>
        <div className="field reveal d1">
          <label className="label" htmlFor="ad-em">{t('emailLabel')}</label>
          <input id="ad-em" className="input" type="email" dir="ltr" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field reveal d2">
          <label className="label" htmlFor="ad-pw">{t('password')}</label>
          <input id="ad-pw" className="input" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0 }} role="alert">{error}</p>}
        <button className="btn btn-p" type="submit" disabled={busy || locked}>
          <Icon name="lock" size="sm" /> {t('enter')}
        </button>
      </form>
    </div>
  )
}


// بوستر عام لأعضاء مختارين: الأمين بيرفع صورة ويختار الأعضاء، وهيظهر لهم في الرئيسية.
export function PosterAdmin() {
  const { t } = useStore()
  const [members, setMembers] = useState([])
  const [picked, setPicked] = useState({})
  const [q, setQ] = useState('')
  const [caption, setCaption] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [rows, setRows] = useState([])

  async function load() {
    if (!isConfigured) return
    const { data: ms } = await supabase.from('members').select('id,full_name').order('full_name').limit(500)
    setMembers(ms || [])
    const { data: ps } = await supabase
      .from('member_posters')
      .select('id,caption,active,created_at,members(full_name)')
      .order('created_at', { ascending: false })
      .limit(30)
    setRows(ps || [])
  }
  useEffect(() => {
    load().catch(() => {})
  }, [])

  const chosen = Object.keys(picked).filter((k) => picked[k])
  const shown = members.filter((m) => !q.trim() || (m.full_name || '').includes(q.trim()))

  async function send() {
    if (!file || !chosen.length) {
      setMsg(t('posterPickErr'))
      return
    }
    setBusy(true)
    setMsg('')
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
      const path = 'posters/' + crypto.randomUUID() + '.' + ext
      const { error: ue } = await supabase.storage.from('member-posters').upload(path, file, { contentType: file.type || 'image/jpeg' })
      if (ue) throw ue
      const { error: ie } = await supabase.from('member_posters').insert(chosen.map((id) => ({ member_id: id, image_path: path, caption: caption.trim() })))
      if (ie) throw ie
      setMsg(t('posterSent'))
      setPicked({})
      setCaption('')
      setFile(null)
      await load()
    } catch {
      setMsg(t('loadError'))
    } finally {
      setBusy(false)
    }
  }

  async function remove(id) {
    await supabase.from('member_posters').delete().eq('id', id)
    load().catch(() => {})
  }

  return (
    <section className="card stack gap12" style={{ padding: 16, marginTop: 18 }}>
      <p className="eyebrow" style={{ margin: 0 }}>{t('memberPosterAdmin')}</p>
      <p className="small muted" style={{ margin: 0 }}>{t('memberPosterAdminText')}</p>
      <input
        type="file"
        accept="image/*"
        className="input"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
        aria-label={t('posterImage')}
      />
      <input
        className="input"
        type="text"
        placeholder={t('posterCaptionPh')}
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
      />
      <input
        className="input"
        type="search"
        placeholder={t('searchMembersPh')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="stack gap8" style={{ maxHeight: 220, overflowY: 'auto' }}>
        {shown.map((m) => (
          <label key={m.id} className="row gap8" style={{ alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={Boolean(picked[m.id])}
              onChange={(e) => setPicked((p) => ({ ...p, [m.id]: e.target.checked }))}
            />
            <span className="small">{m.full_name}</span>
          </label>
        ))}
      </div>
      <button type="button" className="btn btn-p btn-sm" disabled={busy || !file || !chosen.length} onClick={send}>
        {busy ? '...' : `${t('posterSend')} (${chosen.length})`}
      </button>
      {msg && <p className="small" style={{ margin: 0, color: msg === t('posterSent') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
      {!!rows.length && (
        <div className="stack gap8" style={{ marginTop: 6 }}>
          <p className="eyebrow" style={{ margin: 0 }}>{t('posterRecent')}</p>
          {rows.map((r) => (
            <div key={r.id} className="row between" style={{ alignItems: 'center' }}>
              <span className="small" style={{ flex: 1 }}>
                {r.members?.full_name || '—'} {r.caption ? `· ${r.caption.slice(0, 30)}` : ''} {r.active ? '' : '· ' + t('posterHidden')}
              </span>
              <button type="button" className="btn btn-d btn-sm" onClick={() => remove(r.id)}>
                {t('del')}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// لوحة الأمين: كل الأقسام native جوه التطبيق
const TABS = [
  ['over', '📊', 'نظرة عامة'], ['bd', '🎂', 'أعياد الميلاد'], ['bp', '🖼️', 'بوسترات الأعياد'], ['mp', '📌', 'بوسترات الأعضاء'],
  ['cs', '🧩', 'أقسام مخصصة'], ['yr', '🎓', 'الفرق'], ['dp', '🏛️', 'الأقسام'], ['fu', '🤝', 'الافتقاد'], ['att', '✅', 'الحضور والغياب'], ['cd', '⏳', 'العدادات التنازلية'], ['vs', '📖', 'الآيات'], ['lb', '📚', 'المكتبة'], ['stt', '📜', 'قصص الكتاب'], ['pnc', '🔔', 'الإشعارات'],
  ['all', '👥', 'كل الأعضاء'], ['bc', '📣', 'إرسال رسالة'], ['stry', '📸', 'ستوري'], ['sg', '💡', 'الاقتراحات'], ['pr', '🙏', 'طلبات الصلاة'], ['ev', '📅', 'الفعاليات'],
  ['qz', '🏆', 'إنشاء مسابقة'], ['qq', '📤', 'رفع الأسئلة'], ['cp', '💌', 'تهنئة الأعضاء'], ['bday', '🎂', 'عيد الميلاد'], ['bdc', '🎂', 'عيد الميلاد اليومي'], ['cert', '🏅', 'شهادات التقدير A4'], ['ar', '🗂️', 'الأرشيف'], ['pl', '🗳️', 'التصويت'], ['ph', '📸', 'الصور بالشهور'], ['gal', '🖼️', 'صور الأسرة'],
  ['fam', '👨‍👩‍👧‍👦', 'قائمة عن الأسرة (أبونا والأمناء والخدام)'], ['stf', '🛡️', 'الأمناء والصلاحيات'], ['sv', '🙋', 'طلبات الخدام'], ['dq', '🧠', 'سؤال اليوم'], ['lk', '🔗', 'روابط للمشاركة'], ['gr', '🎓', 'المتخرجين'],
  ['set', '⚙️', 'التحكم في الموقع'], ['txt', '✏️', 'نصوص الموقع'], ['frm', '📝', 'النماذج'], ['trn', '🎓', 'التدريب (للأمناء)'], ['tk', '📋', 'تاسكات الخدام'], ['fn', '💸', 'غرامات الخدام'], ['pm', '🔐', 'صلاحيات الخدام'], ['tsk', '📥', 'تسليم تاسكات'], ['pw', '🔑', 'كلمات سر الصفحات'],
  ['feat', '✨', 'مميزات الأسرة'], ['num', '📊', 'لوحة الأرقام'], ['top', '⭐', 'أشطر خادم'], ['map', '🗺️', 'خريطة الأسرة'],
]
// أقسام للأمناء فقط (السيرفر يرفض الخدام فيها أيضاً)
const AMIN_ONLY = ['bc', 'stry', 'stf', 'sv', 'trn', 'tk', 'pm', 'cd', 'vs', 'stt', 'pnc', 'feat', 'num', 'top', 'map']
// الخادم المقبول: صفحات ممكن الأمين يفتحها له (fn بتتطبق على السيرفر كمان). الباقي للأمين بس دايماً.
const PM_WARN = { stf: ' ⚠️ يقدر يضيف أمناء', pm: ' ⚠️ يقدر يدي نفسه أي صلاحية' }
const PM_TABS = TABS.filter((x) => x[0] !== 'pw').map((x) => ({ id: x[0], em: x[1], label: x[2] + (PM_WARN[x[0]] || ''), def: x[0] !== 'fn' && !AMIN_ONLY.includes(x[0]) }))
const PermsPage = () => <PermsTab tabs={PM_TABS} />
// صفحة الأمناء: بنمرر ليها قايمة الصفحات عشان تختار صلاحيات كل أمين
const AdminsPage = () => <AdminsTab tabs={TABS.filter((x) => x[0] !== 'stf' && x[0] !== 'pw').map((x) => [x[0], x[1], x[2]])} />
const PwPage = () => <PagePasswords tabs={TABS.filter((x) => x[0] !== 'pw').map((x) => ({ id: x[0], em: x[1], label: x[2] }))} />


let lastTab = null // آخر تبويب اتفتح في اللوحة: بيفضل محفوظ لو الشاشة اتبنت من جديد
export function AdminPanel({ onBack }) {
  const { t } = useStore()
  const [tab, setTab] = useState(() => {
    // لو جينا من كارت في الرئيسية (زي «افتقاد الأسبوع») بنفتح التبويب اللي طلبه على طول
    const want = takePendingAdminTab()
    if (want) return want
    // التبويب المفتوح بيتحفظ في تاريخ المتصفح وفي الذاكرة، فلو الشاشة اتبنت تاني (تجديد الجلسة مثلاً) يفضل زي ما هو
    try { const h = (window.history.state || {}).adm; if (h) return h } catch { /* ignore */ }
    if (lastTab) return lastTab
    try {
      const r = JSON.parse(localStorage.getItem('ava_resume') || 'null')
      if (r && r.tab && Date.now() - r.ts < 5 * 60 * 1000) return r.tab
    } catch { /* ignore */ }
    return null
  })
  useEffect(() => { // بعد الرجوع من اختيار ملف: نثبّت الصفحة ونمسح علامة الاستئناف بعد ما الشاشة تستقر (الشاشة ممكن تتبني مرتين)
    if (tab && (window.history.state || {}).adm !== tab) window.history.pushState({ ...(window.history.state || {}), adm: tab }, '')
    const tm = setTimeout(() => { try { localStorage.removeItem('ava_resume') } catch { /* ignore */ } }, 4000)
    return () => clearTimeout(tm)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const openTab = (id) => {
    window.history.pushState({ ...(window.history.state || {}), adm: id }, '')
    setTab(id)
  }
  useEffect(() => { // نحفظ التبويب المفتوح جوه لقطة الصفحة عشان لو التطبيق قفل ورجع نفتح نفس التبويب
    if (!tab) return
    try {
      const n = JSON.parse(localStorage.getItem('ava_nav') || 'null')
      if (n) localStorage.setItem('ava_nav', JSON.stringify({ ...n, adm: tab, ts: Date.now() }))
    } catch { /* ignore */ }
  }, [tab])
  const tabRef = useRef(tab)
  tabRef.current = tab
  lastTab = tab
  const lastBack = useRef(0)
  const [hint, setHint] = useState(false)
  useEffect(() => {
    const onPop = (e) => {
      const next = (e.state && e.state.adm) || null
      const curT = tabRef.current
      // زرار الرجوع في الموبايل وهو فاتح صفحة: أول مرة بتنبّه بس، ولازم مرتين خلال ثانيتين عشان يطلع
      if (curT && !next && !window.__avaBackBtn) {
        const now = Date.now()
        if (now - lastBack.current > 2000) {
          lastBack.current = now
          window.history.pushState({ ...(e.state || {}), adm: curT }, '')
          setHint(true)
          setTimeout(() => setHint(false), 2000)
          return
        }
      }
      window.__avaBackBtn = false
      setHint(false)
      setTab(next)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const [amin, setAmin] = useState(null)
  const [myA, setMyA] = useState(null)
  useEffect(() => { supabase.rpc('is_amin').then((r) => setAmin(r.data === true)) }, [])
  useEffect(() => { supabase.rpc('my_amin').then((r) => setMyA(r.data || null), () => {}) }, [])
  const [perm, setPerm] = useState(undefined)
  useEffect(() => { supabase.rpc('my_perms').then((r) => setPerm(r.data || null)) }, [])
  const shown = TABS
  // الأمين يدخل كل حاجة. الخادم: لو الأمين حدد له صفحات يدخل اللي اتحددت بس، ولو لسه ما حددش يدخل الصفحات العادية.
  // صفحة «عيد الميلاد» الموحّدة: أي حد كان مفتوح له تبويب من التلاتة القديمة بيفضل شايفها
  const LEGACY_TABS = { bday: ['bdc', 'bd', 'bp'] }
  const allowed = (id) => {
    // الأمين: كل حاجة إلا لو حددت له صفحات معينة (وصفحة الأمناء نفسها بتفضل مفتوحة عشان مايتقفلش التحكم)
    if (amin === true) return id === 'stf' || !Array.isArray(myA?.tabs) || myA.tabs.includes(id)
    if (id === 'pw') return false
    if (id === 'fn' || AMIN_ONLY.includes(id)) return Array.isArray(perm?.tabs) && perm.tabs.includes(id)
    const tabs = Array.isArray(perm?.tabs) ? perm.tabs : null
    if (tabs && LEGACY_TABS[id]) return tabs.includes(id) || LEGACY_TABS[id].some((x) => tabs.includes(x))
    return tabs ? tabs.includes(id) : true
  }
  const cur = shown.find((x) => x[0] === tab && allowed(x[0]))
  const Comp = tab && cur ? (tab === 'pm' ? PermsPage : tab === 'pw' ? PwPage : tab === 'stf' ? AdminsPage : ADMIN_TABS[tab]) : null
  const url = adminPanelUrl()

  return (
    <div className="scroll" style={{ display: 'flex', flexDirection: 'column' }}>
      <Head onBack={tab ? () => { window.__avaBackBtn = true; window.history.back() } : onBack} eyebrow={tab === 'tsk' ? 'للخدام' : t('adminOnly')} title={cur ? cur[2] : t('adminPanelTitle')} />
      {!tab && (
        <div className="adm-tabs">
          {amin !== null && perm !== undefined && shown.map(([id, em, label]) => (
            <button key={id} type="button" className="adm-tab" style={allowed(id) ? undefined : { opacity: 0.55 }} onClick={() => (allowed(id) ? openTab(id) : window.alert('الصفحة دي مقفولة عليك. اطلب من الأمين يفتحها لك.'))}>
              <span className="em" aria-hidden="true">{allowed(id) ? em : '🔒'}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}
      {hint && <div role="status" style={{ position: 'fixed', bottom: 96, left: '50%', transform: 'translateX(-50%)', background: '#10172e', color: '#fff', padding: '10px 16px', borderRadius: 14, fontSize: 14, zIndex: 60, boxShadow: '0 6px 24px #0006' }}>اضغط رجوع مرة تانية للخروج</div>}
      {tab && (Comp ? (tab === 'pw' ? <Comp go={openTab} /> : <PageGate tab={tab}><Comp go={openTab} /></PageGate>) : (
        <div className="card stack gap12" style={{ padding: 16 }}>
          <p className="small muted" style={{ margin: 0 }}>هذا القسم قيد النقل إلى التطبيق. يمكنك إدارته من اللوحة القديمة حالياً.</p>
          {url && <a className="btn btn-p btn-sm" href={url} target="_blank" rel="noopener noreferrer">افتح اللوحة القديمة</a>}
        </div>
      ))}
    </div>
  )
}
