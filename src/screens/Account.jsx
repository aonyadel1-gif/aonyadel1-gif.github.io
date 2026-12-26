import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { isConfigured } from '../lib/supabase.js'
import { demo, submitPrayer, submitSuggestion } from '../lib/data.js'
import { Icon, Skeleton } from '../components/ui.jsx'
import { Head, List, useData } from './Main.jsx'
import { useMe } from '../lib/member.js'
import { fetchBdBoard, BdPosterDetail } from './Home.jsx'
import { pushSupported, pushState, pushEnable, pushDisable } from '../lib/push.js'

function Row({ label, children }) {
  return (
    <div className="row between" style={{ padding: '12px 0', gap: 12 }}>
      <span>{label}</span>
      {children}
    </div>
  )
}

// ---------- حسابي ----------
export function Account({ onBack, onSettings, onProfile, onNotify }) {
  const { t, session, signOut, isAdmin } = useStore()
  const { me } = useMe()
  const name = me?.full_name || session?.user?.user_metadata?.full_name || ' '

  return (
    <div className="scroll">
      <Head onBack={onBack} title={t('account')} />

      <section className="card row gap12 reveal" style={{ padding: 16 }}>
        <span className="av" style={{ width: 52, height: 52 }}>{name.trim().charAt(0)}</span>
        <div style={{ minWidth: 0 }}>
          <p className="h3" style={{ margin: 0 }}>{name}</p>
          <p className="small muted" style={{ margin: 0 }} dir="ltr">{session?.user?.email || (isConfigured ? '' : t('وضع تجريبي'))}</p>
        </div>
      </section>

      <PushCard onNotify={onNotify} />

      <div className="stack gap12 reveal d2" style={{ marginTop: 12 }}>
        <button type="button" className="btn btn-d" onClick={onProfile}>
          <Icon name="user" size="sm" /> {t('بياناتي')}
        </button>
        <button type="button" className="btn btn-d" onClick={onSettings}>
          <Icon name="gear" size="sm" /> {t('settings')}
        </button>
        {isAdmin && <span className="small muted" style={{ textAlign: 'center' }}>{t('adminOnly')}</span>}
        {isAdmin && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              await signOut()
              onNotify?.(t('logout'))
            }}
          >
            <Icon name="logout" size="sm" /> {t('logout')}
          </button>
        )}
      </div>
    </div>
  )
}

// ---------- الإعدادات ----------
// الإصدار: 7 ضغطات متقاربة عليه بتفتح بوابة الأمين. مفيش أي زرار ظاهر للأمين.
const TAPS_NEEDED = 5
const TAP_WINDOW_MS = 2000

// بطاقة تفعيل إشعارات آية اليوم وسؤال اليوم
function PushCard({ onNotify }) {
  const { t } = useStore()
  const [st, setSt] = useState('...')
  useEffect(() => {
    pushState().then(setSt).catch(() => setSt('off'))
  }, [])
  if (st === 'unsupported') return null
  const on = st === 'on'
  const toggle = async () => {
    try {
      if (on) {
        await pushDisable()
        setSt('off')
        onNotify?.(t('pushOffOk'))
      } else {
        await pushEnable()
        setSt('on')
        onNotify?.(t('pushOnOk'))
      }
    } catch {
      onNotify?.(t('pushErr'))
    }
  }
  return (
    <section className="card stack gap12 reveal d1" style={{ padding: 16, marginTop: 12 }}>
      <p className="eyebrow" style={{ margin: 0 }}>{t('pushTitle')}</p>
      <p className="small muted" style={{ margin: 0 }}>{t('pushSub')}</p>
      <button type="button" className={`btn ${on ? 'btn-d' : 'btn-p'} btn-sm`} onClick={toggle}>
        {on ? t('pushOn') : t('pushOff')}
      </button>
      <p className="small muted" style={{ margin: 0, opacity: 0.75 }}>{t('pushIosNote')}</p>
    </section>
  )
}

const PALETTES = [
  { id: 'lapis', ar: 'لازوردي وذهبي', a: '#0c1d3f', b: '#e8b04a' },
  { id: 'papyrus', ar: 'أحمر بردي', a: '#3a0f14', b: '#e9c27a' },
  { id: 'sage', ar: 'أخضر ونحاسي', a: '#1d3b33', b: '#d9a46a' },
  { id: 'violet', ar: 'بنفسجي هادي', a: '#1b1333', b: '#d7b26d' },
  { id: 'teal', ar: 'تركواز ورملي', a: '#0f3d3e', b: '#e2b869' },
  { id: 'ink', ar: 'أسود وعاجي', a: '#222222', b: '#d8c8a2' },
  { id: 'olive', ar: 'زيتي وكريمي', a: '#2b3a1e', b: '#e7d08a' },
  { id: 'slate', ar: 'فحمي وبرتقالي', a: '#1f2328', b: '#f0b35a' },
  { id: 'rose', ar: 'توت وذهبي', a: '#4a1d3a', b: '#f1cf8e' },
]

function PalettePicker() {
  const { t } = useStore()
  const [cur, setCur] = useState(() => {
    try {
      return localStorage.getItem('ava.pal') || 'lapis'
    } catch {
      return 'lapis'
    }
  })
  function pick(id) {
    setCur(id)
    if (id === 'lapis') document.documentElement.removeAttribute('data-pal')
    else document.documentElement.setAttribute('data-pal', id)
    try {
      localStorage.setItem('ava.pal', id)
    } catch {}
  }
  return (
    <section className="card stack gap12 reveal d1" style={{ padding: 16, marginTop: 12 }}>
      <p className="eyebrow" style={{ margin: 0 }}>{t('ألوان التطبيق')}</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {PALETTES.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={cur === p.id}
            onClick={() => pick(p.id)}
            className="row gap8"
            style={{
              all: 'unset',
              boxSizing: 'border-box',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 10px',
              minHeight: 44,
              borderRadius: 12,
              fontWeight: 600,
              fontSize: 14,
              color: 'var(--ink)',
              border: cur === p.id ? '1.5px solid var(--gold)' : '1.5px solid var(--line)',
              boxShadow: cur === p.id ? '0 0 0 2px color-mix(in srgb, var(--gold) 35%, transparent)' : 'none',
            }}
          >
            <i style={{ width: 22, height: 22, borderRadius: '50%', flex: 'none', background: `linear-gradient(135deg, ${p.a}, ${p.b})`, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.15)' }} />
            {t(p.ar)}
          </button>
        ))}
      </div>
    </section>
  )
}

function InstallRow() {
  const { t } = useStore()
  const [ev, setEv] = useState(() => window.__avaInstall || null)
  useEffect(() => {
    const h = () => setEv(window.__avaInstall || null)
    window.addEventListener('ava-install-ready', h)
    return () => window.removeEventListener('ava-install-ready', h)
  }, [])
  if (!ev) return null
  return (
    <Row label={t('ثبّت التطبيق')}>
      <button
        type="button"
        className="btn btn-d btn-sm"
        onClick={async () => {
          try {
            await ev.prompt()
          } catch {}
          window.__avaInstall = null
          setEv(null)
        }}
      >
        {t('تثبيت')}
      </button>
    </Row>
  )
}

export function Settings({ onBack, onAdminEntry, onNotify, onWelcome, onOpen }) {
  const { t, lang, setLang, theme, setTheme, season, seasonOff, setSeasonOff } = useStore()
  const taps = useRef({ n: 0, timer: null })

  useEffect(() => () => clearTimeout(taps.current.timer), [])

  function versionTap() {
    const s = taps.current
    s.n += 1
    clearTimeout(s.timer)
    if (s.n >= TAPS_NEEDED) {
      s.n = 0
      onAdminEntry()
      return
    }
    s.timer = setTimeout(() => {
      s.n = 0
    }, TAP_WINDOW_MS)
  }

  const seg = (value, current, onPick, label) => (
    <button
      type="button"
      className={`btn btn-sm ${current === value ? 'btn-p' : 'btn-d'}`}
      aria-pressed={current === value}
      onClick={() => onPick(value)}
    >
      {label}
    </button>
  )

  return (
    <div className="scroll">
      <Head onBack={onBack} title={t('settings')} />

      <section className="card stack gap12 reveal" style={{ padding: 16 }}>
        <p className="eyebrow" style={{ margin: 0 }}>{t('language')}</p>
        <div className="row gap8">
          {seg('ar', lang, setLang, 'العربية')}
          {seg('en', lang, setLang, 'English')}
        </div>
      </section>

      <section className="card stack gap12 reveal d1" style={{ padding: 16, marginTop: 12 }}>
        <p className="eyebrow" style={{ margin: 0 }}>{t('appearance')}</p>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          {seg('collage', theme, setTheme, 'كولاج')}
          {seg('collage-night', theme, setTheme, 'كولاج ليلي')}
          {seg('light', theme, setTheme, t('light'))}
          {seg('dark', theme, setTheme, t('dark'))}
          {seg('neo', theme, setTheme, 'نيو القاهرة')}
        </div>
      </section>

      {theme === 'collage' || theme === 'collage-night' ? (
        <section className="card stack gap12 reveal d1" style={{ padding: 16, marginTop: 12 }}>
          <p className="eyebrow" style={{ margin: 0 }}>شكل التطبيق</p>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
            كولاج هو الشكل الافتراضي: ورق، ستيكرز، وحدود مرسومة بإيد. لو حابب الشكل القديم بترجع له من هنا في أي وقت، وألوانك محفوظة.
          </p>
          <button type="button" className="btn btn-d btn-sm" onClick={() => setTheme('light')}>
            رجّع الشكل الكلاسيكي
          </button>
        </section>
      ) : theme === 'neo' ? (
        <section className="card stack gap12 reveal d1" style={{ padding: 16, marginTop: 12 }}>
          <p className="eyebrow" style={{ margin: 0 }}>ألوان التطبيق</p>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
            نيو القاهرة ليه ألوانه الثابتة (أسود + ليموني). ألوانك القديمة بترجع تظهر لما تختار فاتح أو داكن.
          </p>
          <button type="button" className="btn btn-d btn-sm" onClick={() => setTheme('light')}>
            رجّع للكلاسيكي
          </button>
        </section>
      ) : (
        <PalettePicker />
      )}

      {season !== 'normal' && (
        <section className="card stack gap12 reveal d1" style={{ padding: 16, marginTop: 12 }}>
          <p className="eyebrow" style={{ margin: 0 }}>شكل الموسم</p>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
            {seasonOff
              ? 'أنت شايف الشكل العادي. الموسم لسه شغال لباقي الأسرة، وتقدر ترجّعه لك في أي وقت.'
              : 'التطبيق لابس شكل الموسم اللي اختاره أمين الأسرة. لو مش مرتاح له، رجّع الشكل العادي من هنا — القرار ده على جهازك بس.'}
          </p>
          <button type="button" className="btn btn-d btn-sm" onClick={() => setSeasonOff(!seasonOff)}>
            {seasonOff ? 'رجّع شكل الموسم' : 'رجّع الشكل العادي'}
          </button>
        </section>
      )}

      <section className="card reveal d2" style={{ padding: '6px 16px', marginTop: 12 }}>
        <Row label={t('notifications')}>
          <span className="small muted">{t('bdayNotify')}</span>
        </Row>
        <InstallRow />
        <Row label={t('welcomeScreen')}>
          <button type="button" className="btn btn-d btn-sm" onClick={onWelcome}>
            {t('view')}
          </button>
        </Row>
        <Row label="شروط الاستخدام">
          <button type="button" className="btn btn-d btn-sm" onClick={() => onOpen?.('terms')}>{t('view')}</button>
        </Row>
        <Row label="سياسة الخصوصية">
          <button type="button" className="btn btn-d btn-sm" onClick={() => onOpen?.('privacy')}>{t('view')}</button>
        </Row>
        {/* الإصدار: مفيش فيه أي تلميح إنه بيفتح حاجة */}
        <button
          type="button"
          onClick={versionTap}
          style={{ all: 'unset', display: 'flex', justifyContent: 'space-between', width: '100%', padding: '12px 0', boxSizing: 'border-box', cursor: 'default' }}
        >
          <span>{t('version')}</span>
          <span className="small muted" dir="ltr">1.0.0</span>
        </button>
      </section>
    </div>
  )
}

// ---------- طلبات الصلاة ----------
// الطلبات بتوصل للأمين بس (RLS: insert للكل، select للأمين).
export function Prayers({ onBack, onNotify }) {
  const { t } = useStore()
  const [mode, setMode] = useState('pray') // pray | idea
  const [body, setBody] = useState('')
  const [name, setName] = useState('')
  const [anon, setAnon] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const idea = mode === 'idea'

  function pick(m) {
    setMode(m)
    setBody('')
    setError('')
  }

  async function send(e) {
    e.preventDefault()
    if (body.trim().length < 3) return setError(t(idea ? 'اكتب اقتراحك (٣ حروف على الأقل)' : 'اكتب طلبك (٣ حروف على الأقل)'))
    if (body.length > 1500) return setError(t('الطلب طويل قليلاً، اختصره'))
    setBusy(true)
    setError('')
    try {
      if (idea) await submitSuggestion({ body })
      else await submitPrayer({ body, name: name.trim(), anonymous: anon })
      setBody('')
      setName('')
      onNotify?.(t(idea ? 'وصل اقتراحك للأمين' : 'وصل طلبك للأمين'))
    } catch {
      setError(t('loadError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow={t('prayerTitle')} title={t('prayers')} />
      <div className="row gap8 reveal" style={{ marginBottom: 14 }}>
        <button type="button" className={`btn btn-sm ${!idea ? 'btn-p' : 'btn-d'}`} aria-pressed={!idea} onClick={() => pick('pray')}>
          <Icon name="pray" size="sm" /> {t('prayerTab')}
        </button>
        <button type="button" className={`btn btn-sm ${idea ? 'btn-p' : 'btn-d'}`} aria-pressed={idea} onClick={() => pick('idea')}>
          <Icon name="sparkle" size="sm" /> {t('suggestTab')}
        </button>
      </div>
      <form className="stack gap16" onSubmit={send} noValidate>
        <div className="field reveal d1">
          <textarea
            className="input"
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={idea ? t('اكتب اقتراحك للأسرة هنا') : t('prayerPlaceholder')}
            style={{ resize: 'vertical', lineHeight: 1.8 }}
            aria-label={idea ? t('suggestTab') : t('prayerTab')}
          />
          <p className="small muted" style={{ margin: '6px 0 0', textAlign: 'end' }} dir="ltr">
            {1500 - body.length}
          </p>
        </div>
        {!idea && !anon && (
          <div className="field reveal d1">
            <label className="label" htmlFor="pr-name">{t('fullName')}</label>
            <input id="pr-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        )}
        {!idea && (
          <label className="row gap12 reveal d2" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} style={{ accentColor: 'var(--gold)', width: 20, height: 20 }} />
            <span>{t('anonymous')}</span>
          </label>
        )}
        {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0 }} role="alert">{error}</p>}
        <button className="btn btn-p reveal d3" type="submit" disabled={busy}>{idea ? t('أرسل الاقتراح') : t('sendRequest')}</button>
        <p className="small muted" style={{ margin: 0 }}>{idea ? t('الاقتراحات بلا أسماء، ولن يعرف أحد من أنت') : t('prayerNote')}</p>
      </form>
    </div>
  )
}

// ---------- الأعياد ----------
export function Birthdays({ onBack }) {
  const { t } = useStore()
  const { status, data, reload } = useData(async (sb) => {
    // لوحة اليوم: الاسم الأول والتاني، والبوستر لو متاح للعضو ده، والتهاني
    return await fetchBdBoard()
  }, [])
  const [openId, setOpenId] = useState(null)
  return (
    <div className="scroll">
      <Head onBack={onBack} title={t('birthdayToday')} />
      {status === 'loading' ? (
        <Skeleton rows={2} />
      ) : (
        <List
          status={status}
          data={data}
          onRetry={reload}
          empty={t('empty')}
          icon="cake"
          render={(b) => {
            const on = openId === b.member_id
            return (
              <div>
                <div className="row gap12" role="button" onClick={() => setOpenId(on ? null : b.member_id)} style={{ cursor: 'pointer' }}>
                  <span className="av" style={{ width: 44, height: 44, background: 'var(--gold-soft)' }}>
                    <Icon name="cake" />
                  </span>
                  <p className="h3" style={{ margin: 0, flex: 1 }}>{b.name}</p>
                  <span className="small muted">{on ? '▲' : (b.url ? '🎂 ' + t('البوستر') + ' · ' : '') + '💌' + (b.wish_count ? ' ' + b.wish_count : '')}</span>
                </div>
                {on && <div style={{ marginTop: 10 }}><BdPosterDetail rw={b} onNotify={() => {}} width={60} /></div>}
              </div>
            )
          }}
        />
      )}
    </div>
  )
}
