import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { isConfigured } from '../lib/supabase.js'
import { demo, submitPrayer } from '../lib/data.js'
import { Icon, Skeleton } from '../components/ui.jsx'
import { Head, List, useData } from './Main.jsx'
import { useMe } from '../lib/member.js'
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
  // TODO: الإعدادات دي بتتحفظ في جدول الأعضاء بعد ربط الحساب بالعضوية (my_member / link_my_member).
  const [prefs, setPrefs] = useState({ gov: false, phone: false, bday: true })
  const toggle = (k) => setPrefs((p) => ({ ...p, [k]: !p[k] }))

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

      <section className="card reveal d1" style={{ padding: '6px 16px', marginTop: 12 }}>
        <p className="eyebrow" style={{ margin: '10px 0 0' }}>{t('privacy')}</p>
        <Row label={t('showGovAdmin')}>
          <input type="checkbox" checked={prefs.gov} onChange={() => toggle('gov')} style={{ accentColor: 'var(--gold)', width: 20, height: 20 }} />
        </Row>
        <Row label={t('showPhoneAdmin')}>
          <input type="checkbox" checked={prefs.phone} onChange={() => toggle('phone')} style={{ accentColor: 'var(--gold)', width: 20, height: 20 }} />
        </Row>
        <Row label={t('bdayNotify')}>
          <input type="checkbox" checked={prefs.bday} onChange={() => toggle('bday')} style={{ accentColor: 'var(--gold)', width: 20, height: 20 }} />
        </Row>
        <p className="small muted" style={{ margin: '0 0 10px' }}>{t('consentGov')}</p>
      </section>

      <div className="stack gap12 reveal d2" style={{ marginTop: 12 }}>
        <button type="button" className="btn btn-d" onClick={onProfile}>
          <Icon name="user" size="sm" /> {t('بياناتي')}
        </button>
        <button type="button" className="btn btn-d" onClick={onSettings}>
          <Icon name="gear" size="sm" /> {t('settings')}
        </button>
        {isAdmin && <span className="small muted" style={{ textAlign: 'center' }}>{t('adminOnly')}</span>}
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

export function Settings({ onBack, onAdminEntry, onNotify, onWelcome }) {
  const { t, lang, setLang, theme, setTheme } = useStore()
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
        <div className="row gap8">
          {seg('light', theme, setTheme, t('light'))}
          {seg('dark', theme, setTheme, t('dark'))}
          {seg('auto', theme, setTheme, t('auto'))}
        </div>
      </section>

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
  const [body, setBody] = useState('')
  const [name, setName] = useState('')
  const [anon, setAnon] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function send(e) {
    e.preventDefault()
    if (body.trim().length < 3) return setError(t('اكتب طلبك (٣ حروف على الأقل)'))
    if (body.length > 1500) return setError(t('الطلب طويل قليلاً، اختصره'))
    setBusy(true)
    setError('')
    try {
      await submitPrayer({ body, name: name.trim(), anonymous: anon })
      setBody('')
      setName('')
      onNotify?.(t('وصل طلبك للأمين'))
    } catch {
      setError(t('loadError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow={t('prayerTitle')} title={t('prayerTab')} />
      <form className="stack gap16" onSubmit={send} noValidate>
        <div className="field reveal d1">
          <textarea
            className="input"
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t('prayerPlaceholder')}
            style={{ resize: 'vertical', lineHeight: 1.8 }}
            aria-label={t('prayerTab')}
          />
          <p className="small muted" style={{ margin: '6px 0 0', textAlign: 'end' }} dir="ltr">
            {1500 - body.length}
          </p>
        </div>
        {!anon && (
          <div className="field reveal d1">
            <label className="label" htmlFor="pr-name">{t('fullName')}</label>
            <input id="pr-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        )}
        <label className="row gap12 reveal d2" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} style={{ accentColor: 'var(--gold)', width: 20, height: 20 }} />
          <span>{t('anonymous')}</span>
        </label>
        {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0 }} role="alert">{error}</p>}
        <button className="btn btn-p reveal d3" type="submit" disabled={busy}>{t('sendRequest')}</button>
        <p className="small muted" style={{ margin: 0 }}>{t('prayerNote')}</p>
      </form>
    </div>
  )
}

// ---------- الأعياد ----------
export function Birthdays({ onBack }) {
  const { t } = useStore()
  const { status, data, reload } = useData(async (sb) => {
    // الدالة بترجع full_name بس، ومنعرضش غير الاسم الأول
    const { data, error } = await sb.rpc('birthdays_today')
    if (error) throw error
    return (data || []).map((r, i) => ({ id: i, name: r.full_name.split(' ')[0] }))
  }, demo.birthdays.map((b) => ({ id: b.id, name: b.name.split(' ')[0] })))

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
          render={(b) => (
            <div className="row gap12">
              <span className="av" style={{ width: 44, height: 44, background: 'var(--gold-soft)' }}>
                <Icon name="cake" />
              </span>
              <p className="h3" style={{ margin: 0 }}>{b.name}</p>
            </div>
          )}
        />
      )}
    </div>
  )
}
