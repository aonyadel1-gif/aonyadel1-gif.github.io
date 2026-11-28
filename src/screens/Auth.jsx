import { useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { sendOtp, verifyOtp } from '../lib/data.js'
import { Logo, Icon } from '../components/ui.jsx'

export function Welcome({ onStart, onStaff, busy, error }) {
  const { t, lang, setLang } = useStore()
  return (
    <div className="scroll" style={{ display: 'flex', flexDirection: 'column', padding: '0 26px 36px' }}>
      <div className="row between" style={{ paddingTop: 18 }}>
        <span />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
          {t('switchToEn')}
        </button>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', minHeight: 420 }}>
        <Logo size={220} float ring className="reveal" />
        <p className="eyebrow reveal d1" style={{ marginTop: 34, fontSize: 14 }}>{t('familyName')}</p>
        <p className="small reveal d2" style={{ margin: '2px 0 0', color: 'var(--gold-text)', fontWeight: 600 }}>{t('familySub')}</p>
        <h1 className="title reveal d2" style={{ fontSize: 40, marginTop: 8 }}>{t('welcomeTitle')}</h1>
        <p className="muted reveal d3" style={{ margin: '14px 0 0', maxWidth: 300, fontSize: 16, lineHeight: 1.8 }}>{t('welcomeText')}</p>
      </div>

      <div className="stack gap12">
        {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0, textAlign: 'center' }} role="alert">{error}</p>}
        <button className="btn btn-p" type="button" disabled={busy} onClick={onStart}>{t('startNow')}</button>
        {onStaff && <button className="btn btn-ghost btn-sm" type="button" onClick={onStaff}>{t('دخول الأمناء')}</button>}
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
