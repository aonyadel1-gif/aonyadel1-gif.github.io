import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { adminPasswordLogin, adminPanelUrl } from '../lib/data.js'
import { EmptyState, Icon } from '../components/ui.jsx'
import { Head } from './Main.jsx'
import { supabase, isConfigured } from '../lib/supabase.js'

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
      setError(tries + 1 >= MAX_TRIES ? t('اتقفل الدخول مؤقتاً. جرب بعد شوية.') : t('wrongLogin'))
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
function PosterAdmin() {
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

// لوحة الأمين: الصفحة القديمة نفسها (admin.html) داخل الصفحة، بكل أقسامها.
export function AdminPanel({ onBack }) {
  const { t } = useStore()
  const url = adminPanelUrl()

  return (
    <div className="scroll" style={{ display: 'flex', flexDirection: 'column' }}>
      <Head onBack={onBack} eyebrow={t('adminOnly')} title={t('adminPanelTitle')} />
      <p className="small muted reveal" style={{ margin: '0 0 14px' }}>{t('adminPanelText')}</p>

      {url ? (
        <>
          <a className="btn btn-p" href={url} target="_blank" rel="noopener noreferrer">
            {t('openFullPanel')}
          </a>
          <iframe
            title={t('adminPanelTitle')}
            src={url}
            style={{ width: '100%', minHeight: 560, border: '1px solid var(--line)', borderRadius: 18, marginTop: 16, background: 'var(--surface)' }}
          />
        </>
      ) : (
        <EmptyState icon="shield" text={t('رابط لوحة الأمين لسه متظبطش (VITE_ADMIN_URL).')} />
      )}

      <PosterAdmin />

      <p className="eyebrow" style={{ margin: '22px 0 10px' }}>{t('الأقسام')} (22)</p>
      <ul className="stack gap12" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {SECTIONS.map(([emoji, label], i) => (
          <li key={label} className="card row gap12" style={{ padding: '12px 14px' }}>
            <span aria-hidden="true">{emoji}</span>
            <span className="small" style={{ flex: 1 }}>{t(label)}</span>
            <span className="small muted" dir="ltr">{i + 1}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
