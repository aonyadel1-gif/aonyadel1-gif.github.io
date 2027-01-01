// بطاقة بتطلب من العضو يفعّل الإشعارات على موبايله.
// بتظهر في الرئيسية، وبتختفي خلاص أول ما يفعّلها. ولو مش قادر يفعّلها مابنزنش عليه كل مرة.
// زي المودال: بنشوف نوع الجهاز الأول، فمفيش زرار «فعّل» على جهاز مش هيفعّل منه.
import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { Icon } from './ui.jsx'
import { pushEnv, pushState, pushEnable, pushHeal, pushErrKey } from '../lib/push.js'
import { readState, writeState, onPromptChange, isModalOpen, isDismissed, ASK_AGAIN, NEVER } from '../lib/pushPrompt.js'
import PushSteps from './PushSteps.jsx'
import '../styles/notif.css'

export default function NotifPrompt({ onNotify }) {
  const { t } = useStore()
  // '' | on | ios | android-install | inapp | blocked
  const [mode, setMode] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let dead = false
    const st = readState()
    // «فعّلها خلاص» بس لو الإذن لسه مفتوح. لو العضو قفل الإذن من إعدادات الموبايل، الكارت يرجع.
    if (st.until && Date.now() < st.until) return
    if (st.done && (typeof Notification === 'undefined' || Notification.permission === 'granted')) return
    if (isModalOpen() || isDismissed()) return
    const check = async () => {
      const env = pushEnv()
      const perm = typeof Notification !== 'undefined' ? Notification.permission : 'default'
      if (env.inapp) { setMode('inapp'); return }
      if (env.ios && !env.standalone) { setMode('ios'); return }
      if (env.android && !env.standalone && !env.supported) { setMode('android-install'); return }
      if (!env.supported) { setMode(''); return }
      if (perm === 'denied') { setMode('blocked'); return }
      const s = await pushState().catch(() => 'off')
      if (dead) return
      if (s === 'on') { writeState({ done: true }); setMode(''); return }
      // المودال اللي بعد الدخول فتح أو العضو قال «مش دلوقتي»: الكارت مايظهرش
      if (isModalOpen() || isDismissed()) return
      setMode('on')
    }
    const id = setTimeout(check, 1200)
    return () => { dead = true; clearTimeout(id) }
  }, [])

  // تصحيح ذاتي للاشتراك: بيشتغل مع كل فتحة للتطبيق، حتى لو العضو قفل كارت الإشعارات قبل كده
  useEffect(() => {
    const id = setTimeout(() => { pushHeal().catch(() => false) }, 2500)
    return () => clearTimeout(id)
  }, [])

  // لو المودال اللي بعد الدخول مفتوح أو العضو قال «مش دلوقتي» فيه، الكارت يختفي فوراً
  useEffect(() => onPromptChange(() => {
    const st = readState()
    if (st.done || (st.until && Date.now() < st.until) || isModalOpen() || isDismissed()) setMode('')
  }), [])

  if (!mode) return null

  const later = () => {
    writeState({ until: Date.now() + (mode === 'blocked' ? NEVER : ASK_AGAIN), mode })
    setMode('')
  }

  const turnOn = async () => {
    setBusy(true)
    try {
      await pushEnable()
      writeState({ done: true })
      setMode('')
      onNotify?.(t('pushOnOk'))
    } catch (e) {
      // لو رفض من إعدادات الموبايل، نعرض له طريقة التفعيل ومابنرجعش نسأله.
      // غير كده نقول السبب الحقيقي اللي رجع من المتصفح، مش كلام عام.
      const perm = typeof Notification !== 'undefined' ? Notification.permission : 'default'
      const k = pushErrKey(e)
      if (perm === 'denied' || k === 'pushErrDenied') setMode('blocked')
      else if (k === 'pushErrIos') setMode('ios')
      else if (k === 'pushErrInapp') setMode('inapp')
      else onNotify?.(t(k))
    }
    setBusy(false)
  }

  const stepMode = mode === 'ios' ? 'ios' : mode === 'inapp' ? 'inapp' : mode === 'android-install' ? 'install' : mode === 'blocked' ? 'blocked' : 'on'

  return (
    <div className="nprompt reveal d2" style={{ marginTop: 14 }}>
      <span className="nchip k-manual" style={{ background: 'var(--n-manual-bg)', color: 'var(--n-manual)' }}>
        <Icon name="bell" />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        {mode === 'on' && (
          <>
            <p className="pt" style={{ margin: 0 }}>{t('خلي آية اليوم توصلك')}</p>
            <p className="ps" style={{ margin: 0 }}>
              {t('فعّل الإشعارات عشان آية اليوم وسؤال اليوم والفعاليات توصلك على موبايلك حتى لو التطبيق مقفول.')}
            </p>
          </>
        )}

        {mode === 'ios' && (
          <>
            <p className="pt" style={{ margin: 0 }}>{t('ثبّت التطبيق الأول (آيفون)')}</p>
            <p className="ps" style={{ margin: 0 }}>{t('عشان الإشعارات تشتغل على الآيفون، لازم التطبيق يكون على الشاشة الرئيسية:')}</p>
          </>
        )}

        {mode === 'inapp' && (
          <>
            <p className="pt" style={{ margin: 0 }}>{t('انت فاتح التطبيق من جوه تطبيق تاني')}</p>
            <p className="ps" style={{ margin: 0 }}>{t('الإشعارات مش بتشتغل من جوه واتساب أو فيسبوك. افتح التطبيق في كروم أو سفاري الأول، وبعدها فعّلها في دقيقة.')}</p>
          </>
        )}

        {mode === 'android-install' && (
          <>
            <p className="pt" style={{ margin: 0 }}>{t('ثبّت التطبيق الأول')}</p>
            <p className="ps" style={{ margin: 0 }}>{t('من متصفح كروم: دوس ⋮ فوق وبعدين «تثبيت التطبيق»، وبعدها فعّل الإشعارات من حسابي.')}</p>
          </>
        )}

        {mode === 'blocked' && (
          <>
            <p className="pt" style={{ margin: 0 }}>{t('الإشعارات مقفولة من إعدادات الموبايل')}</p>
            <p className="ps" style={{ margin: 0 }}>
              {t('الإشعارات مرفوضة للتطبيق ده. تقدر تفتحها من إعدادات الموبايل: التطبيقات ← آڤا مينا ← الإشعارات ← اسمح.')}
            </p>
          </>
        )}

        <PushSteps mode={stepMode} />

        <div className="prow">
          {mode === 'on' && (
            <button type="button" className="pbtn" disabled={busy} onClick={turnOn}>
              {busy ? t('لحظة…') : t('فعّل الإشعارات')}
            </button>
          )}
          <button type="button" className="pbtn d" onClick={later}>{mode === 'on' ? t('مش دلوقتي') : t('تمام')}</button>
        </div>
      </div>
    </div>
  )
}
