// بطاقة بتطلب من العضو يفعّل الإشعارات على موبايله.
// بتظهر في الرئيسية، وبتختفي خلاص أول ما يفعّلها. ولو مش قادر يفعّلها مابنزنش عليه كل مرة.
import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { Icon } from './ui.jsx'
import { pushSupported, pushState, pushEnable, pushHeal, pushErrKey } from '../lib/push.js'
import { readState, writeState, onPromptChange, isModalOpen, isDismissed, ASK_AGAIN, NEVER } from '../lib/pushPrompt.js'
import '../styles/notif.css'

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () =>
  (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true
const isAndroid = () => /Android/i.test(navigator.userAgent)

export default function NotifPrompt({ onNotify }) {
  const { t } = useStore()
  const [mode, setMode] = useState('') // '' | on | ios | android-install | blocked
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let dead = false
    const st = readState()
    if (st.done || (st.until && Date.now() < st.until)) return
    if (isModalOpen() || isDismissed()) return
    const check = async () => {
      const perm = typeof Notification !== 'undefined' ? Notification.permission : 'default'
      if (pushSupported()) {
        const s = await pushState().catch(() => 'off')
        if (dead) return
        if (s === 'on') { writeState({ done: true }); setMode(''); return }
        if (perm === 'denied') { setMode('blocked'); return }
        // المودال اللي بعد الدخول فتح أو العضو قال «مش دلوقتي»: الكارت مايظهرش
        if (isModalOpen() || isDismissed()) return
        setMode('on')
        return
      }
      // الآيفون في المتصفح: لازم يثبّت التطبيق على الشاشة الأول
      if (isIOS() && !isStandalone()) { setMode('ios'); return }
      if (isAndroid() && !isStandalone()) { setMode('android-install'); return }
      setMode('')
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
      onNotify?.(t('اتفعّلت الإشعارات ✓'))
    } catch (e) {
      // لو رفض من إعدادات الموبايل، نعرض له طريقة التفعيل ومابنرجعش نسأله.
      // غير كده نقول السبب الحقيقي اللي رجع من المتصفح، مش كلام عام.
      const perm = typeof Notification !== 'undefined' ? Notification.permission : 'default'
      const k = pushErrKey(e)
      if (perm === 'denied' || k === 'pushErrDenied') setMode('blocked')
      else onNotify?.(t(k))
    }
    setBusy(false)
  }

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
            <div className="prow">
              <button type="button" className="pbtn" disabled={busy} onClick={turnOn}>
                {busy ? t('لحظة…') : t('فعّل الإشعارات')}
              </button>
              <button type="button" className="pbtn d" onClick={later}>{t('مش دلوقتي')}</button>
            </div>
          </>
        )}

        {mode === 'ios' && (
          <>
            <p className="pt" style={{ margin: 0 }}>{t('ثبّت التطبيق الأول (آيفون)')}</p>
            <p className="ps" style={{ margin: 0 }}>{t('عشان الإشعارات تشتغل على الآيفون، لازم التطبيق يكون على الشاشة الرئيسية:')}</p>
            <ol className="psteps">
              <li>{t('افتح الموقع من متصفح سفاري (مش من جوه أي تطبيق تاني)')}</li>
              <li>{t('دوس زرار المشاركة ⬆️ تحت')}</li>
              <li>{t('اختار «إضافة إلى الشاشة الرئيسية»')}</li>
              <li>{t('افتح التطبيق من الأيقونة، وبعدين فعّل الإشعارات من حسابي')}</li>
            </ol>
            <div className="prow">
              <button type="button" className="pbtn d" onClick={later}>{t('تمام')}</button>
            </div>
          </>
        )}

        {mode === 'android-install' && (
          <>
            <p className="pt" style={{ margin: 0 }}>{t('ثبّت التطبيق الأول')}</p>
            <p className="ps" style={{ margin: 0 }}>{t('من متصفح كروم: دوس ⋮ فوق وبعدين «تثبيت التطبيق»، وبعدها فعّل الإشعارات من حسابي.')}</p>
            <div className="prow">
              <button type="button" className="pbtn d" onClick={later}>{t('تمام')}</button>
            </div>
          </>
        )}

        {mode === 'blocked' && (
          <>
            <p className="pt" style={{ margin: 0 }}>{t('الإشعارات مقفولة من إعدادات الموبايل')}</p>
            <p className="ps" style={{ margin: 0 }}>
              {t('الإشعارات مرفوضة للتطبيق ده. تقدر تفتحها من إعدادات الموبايل: التطبيقات ← آڤا مينا ← الإشعارات ← اسمح.')}
            </p>
            <div className="prow">
              <button type="button" className="pbtn d" onClick={later}>{t('تمام')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
