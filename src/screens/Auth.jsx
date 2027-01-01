import { useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { sendOtp, verifyOtp } from '../lib/data.js'
import { Logo, Icon, BackBtn } from '../components/ui.jsx'

export function Welcome({ onStart, onStaff, busy, error }) {
  const { t, lang, setLang } = useStore()
  return (
    <div className="wl">
      <div className="wl-top">
        <button type="button" className="wl-lang" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
          {t('switchToEn')}
        </button>
      </div>

      {/* ستيكرز حوالين الكارت — بتطير من بره وتستقر */}
      <span className="wl-st wl-tag" aria-hidden="true">{t('chipHymns')}</span>
      <span className="wl-st wl-tape wl-tape-l" aria-hidden="true" />
      <span className="wl-st wl-tape wl-tape-r" aria-hidden="true" />
      <span className="wl-st wl-stick wl-spark" aria-hidden="true">✦</span>
      <span className="wl-st wl-stick wl-heart" aria-hidden="true">♥</span>
      <span className="wl-st wl-year" aria-hidden="true">٢٠٢٧</span>

      <div className="wl-card">
        <div className="wl-card-in">
          <span className="wl-peg" aria-hidden="true" />
          <Logo size={124} />
          <p className="wl-name">{t('familyName')}</p>
          <p className="wl-sub">{t('familySub')}</p>
          <h1 className="wl-title">{t('welcomeTitle')}</h1>
          <p className="wl-text">{t('welcomeText')}</p>
        </div>
      </div>

      <div className="wl-gap" aria-hidden="true" />

      <div className="wl-chips" aria-hidden="true">
        <span className="wl-chip">{t('verseOfDay')}</span>
        <span className="wl-chip on">{t('chipEvents')}</span>
        <span className="wl-chip">{t('chipHymns')}</span>
      </div>

      <div className="wl-cta">
        {error && <p className="wl-err" role="alert">{error}</p>}
        <button className="wl-btn" type="button" disabled={busy} onClick={onStart}>{t('startNow')}</button>
        <p className="wl-note">{t('welcomeNote')}</p>
      </div>

      <div className="wl-verse">
        <p className="wl-verse-t">{t('welcomeVerse')}</p>
        <p className="wl-verse-r">{t('welcomeVerseRef')}</p>
      </div>
    </div>
  )
}

export function SignIn({ email, setEmail, onBack, onNotify }) {
  const { t, isConfigured } = useStore()
  const [stage, setStage] = useState('email') // email → code
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const validEmail = /^\S+@\S+\.\S+$/.test(email)

  async function sendCode(e) {
    e.preventDefault()
    if (!validEmail) return setError(t('اكتب إيميل صح'))
    setBusy(true)
    setError('')
    try {
      await sendOtp(email.trim())
      setStage('code')
      onNotify(t('codeSent'))
    } catch {
      setError(t('تعذر إرسال الكود. تأكد من البريد وحاول مرة أخرى بعد قليل.'))
    } finally {
      setBusy(false)
    }
  }

  async function verify(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await verifyOtp(email.trim(), code.trim())
    } catch {
      setError(t('الكود غير صحيح أو انتهت صلاحيته.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="scroll" style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="row" style={{ paddingTop: 18 }}>
        <button type="button" className="ibtn" onClick={onBack} aria-label={t('back')}>
          <Icon name="back" />
        </button>
      </div>

      <div style={{ textAlign: 'center', marginTop: 20 }} className="reveal">
        <Logo size={64} className="" />
        <p className="eyebrow" style={{ marginTop: 14 }}>{t('familyName')}</p>
        <h1 className="title" style={{ fontSize: 30 }}>{t('haveAccount')}</h1>
      </div>

      <form className="stack gap16 mt24" onSubmit={stage === 'email' ? sendCode : verify}>
        {stage === 'email' ? (
          <div className="field reveal d1">
            <label className="label" htmlFor="em">{t('emailLabel')}</label>
            <input
              id="em"
              className={`input ${error ? 'err' : ''}`}
              type="email"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
            />
          </div>
        ) : (
          <div className="field reveal d1">
            <label className="label" htmlFor="cd">{t('codeLabel')}</label>
            <input
              id="cd"
              className={`input ${error ? 'err' : ''}`}
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </div>
        )}
        <p className="small muted" style={{ margin: 0, textAlign: 'center', lineHeight: 1.8 }}>هذا الدخول لأمناء الأسرة فقط. الأعضاء يدخلون بالاسم ورقم الهاتف من الصفحة الأولى.</p>
        {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0 }} role="alert">{error}</p>}
        <button className="btn btn-p" type="submit" disabled={busy}>
          {stage === 'email' ? t('sendCode') : t('verify')}
        </button>
        {stage === 'code' && (
          <button type="button" className="btn btn-ghost" onClick={() => setStage('email')}>
            {t('back')}
          </button>
        )}
      </form>
    </div>
  )
}
