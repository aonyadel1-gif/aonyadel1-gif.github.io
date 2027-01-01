// مودال بيطلب من العضو يفعّل الإشعارات بعد الدخول.
// بيظهر كل مرة التطبيق يتفتح لحد ما العضو يفعّلها، و«مش دلوقتي» بتقفله في الفتحة دي بس.
// مابيمنعش أي حاجة: لو العضو قفله أو حصل أي فشل، التطبيق بيكمل عادي.
//
// ترتيب الفحص مهم: بنشوف الجهاز والمتصفح الأول (جوه واتساب؟ آيفون من غير تثبيت؟)
// قبل ما نقول للعضو «دوس فعّل» — عشان مفيش زرار بيفشل من أول دوسة.
import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { pushEnv, pushState, pushEnable, pushErrKey } from '../lib/push.js'
import { readState, writeState, isDismissed, setModalOpen, dismissThisOpen, resetDismiss } from '../lib/pushPrompt.js'
import PushSteps from './PushSteps.jsx'
import { Icon } from './ui.jsx'
import '../styles/pushonb.css'

export default function PushOnboard({ onNotify }) {
  const { t, session, demoMember } = useStore()
  const uid = session?.user?.id || (demoMember ? 'demo' : '')
  // '' | on | ios | android-install | inapp | blocked
  const [mode, setMode] = useState('')
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0) // بيتغير كل ما التطبيق يرجع للمقدمة، فنعيد السؤال

  useEffect(() => {
    if (!uid) return
    if (isDismissed()) return
    let dead = false
    const check = async () => {
      try {
        const env = pushEnv()
        // ١) متصفح جوه تطبيق تاني (واتساب/فيسبوك/انستجرام): الإشعارات مش بتشتغل منه خالص
        if (env.inapp) {
          setMode('inapp')
          return
        }
        // ٢) آيفون من المتصفح: لازم يثبّت التطبيق على الشاشة الأول (مفيش إشعارات قبل كده)
        if (env.ios && !env.standalone) {
          setMode('ios')
          return
        }
        // ٣) أندرويد من المتصفح ومش بيدعم: نشرح التثبيت
        if (env.android && !env.standalone && !env.supported) {
          setMode('android-install')
          return
        }
        if (!env.supported) {
          setMode('')
          return
        }
        const perm = typeof Notification !== 'undefined' ? Notification.permission : 'default'
        // رفض من إعدادات الموبايل: نوريه إزاي يفتحها، كل مرة يفتح التطبيق
        if (perm === 'denied') {
          setMode('blocked')
          return
        }
        const s = await pushState().catch(() => 'off')
        if (dead) return
        if (s === 'on') {
          writeState({ ...readState(), done: true })
          return
        }
        // كان مفعّل قبل كده واشتراكه اتشال (جهاز قديم/إذن اتقفل): نمسح علامة «خلاص فعّل»
        // عشان المودال يرجع يسأله، بدل ما يفضل من غير إشعارات ومحدش بيقوله.
        if (readState().done) writeState({ ...readState(), done: false })
        setMode('on')
      } catch {
        /* أي فشل: مفيش مودال، التطبيق بيكمل */
      }
    }
    const id = setTimeout(check, 1100)
    return () => {
      dead = true
      clearTimeout(id)
    }
  }, [uid, tick])

  // كل مرة التطبيق يرجع من الخلفية (فتحة جديدة) نسأله تاني لو الإشعارات لسه مقفولة
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'visible') return
      resetDismiss()
      setTick((x) => x + 1)
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', onVis)
    }
  }, [])

  // المودال مفتوح: الكارت الصغير في الرئيسية يستخبى
  useEffect(() => {
    setModalOpen(!!mode)
    return () => setModalOpen(false)
  }, [mode])

  const later = () => {
    dismissThisOpen()
    setMode('')
  }

  const turnOn = async () => {
    setBusy(true)
    try {
      await pushEnable()
      writeState({ ...readState(), done: true })
      setMode('')
      onNotify?.(t('pushOnOk'))
    } catch (e) {
      // فشل بهدوء: مابنكسّرش أي حاجة. لو العضو رفض من إعدادات الموبايل نوريه إزاي يفتحها،
      // وغير كده نقول السبب الحقيقي على حسب جهازه
      const perm = typeof Notification !== 'undefined' ? Notification.permission : 'default'
      const k = pushErrKey(e)
      if (perm === 'denied' || k === 'pushErrDenied') setMode('blocked')
      else if (k === 'pushErrIos') setMode('ios')
      else if (k === 'pushErrInapp') setMode('inapp')
      else {
        setMode('')
        onNotify?.(t(k))
      }
    }
    setBusy(false)
  }

  useEffect(() => {
    if (!mode) return
    const esc = (e) => {
      if (e.key === 'Escape') later()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  })

  if (!mode) return null

  const stepMode = mode === 'ios' ? 'ios' : mode === 'inapp' ? 'inapp' : mode === 'android-install' ? 'install' : mode === 'blocked' ? 'blocked' : 'on'

  const title =
    mode === 'on'
      ? t('خلي إشعارات الأسرة توصلك')
      : mode === 'blocked'
        ? t('الإشعارات مقفولة من إعدادات الموبايل')
        : mode === 'inapp'
          ? t('انت فاتح التطبيق من جوه تطبيق تاني')
          : mode === 'ios'
            ? t('ثبّت التطبيق الأول (آيفون)')
            : t('ثبّت التطبيق الأول')

  const text =
    mode === 'on'
      ? t('عشان آية اليوم وسؤال اليوم والفعاليات توصلك على شريط الموبايل حتى لو التطبيق مقفول، محتاج تسمح بالإشعارات مرة واحدة بس.')
      : mode === 'blocked'
        ? t('عشان الإشعارات توصلك، افتح إعدادات الموبايل ← التطبيقات ← آڤا مينا ← الإشعارات ← اسمح، وبعدها افتح التطبيق تاني.')
        : mode === 'inapp'
          ? t('الإشعارات مش بتشتغل من جوه واتساب أو فيسبوك. افتح التطبيق في كروم أو سفاري الأول، وبعدها فعّلها في دقيقة.')
          : mode === 'ios'
            ? t('الإشعارات على الآيفون بتشتغل بس لما التطبيق يكون على الشاشة الرئيسية. ٣ خطوات وخلاص:')
            : t('من متصفح كروم: دوس ⋮ فوق وبعدين «تثبيت التطبيق»، وبعدها فعّل الإشعارات من حسابي.')

  return (
    <div className="pob" role="dialog" aria-modal="true" aria-labelledby="pob-t" onClick={(e) => e.target === e.currentTarget && later()}>
      <div className="pcard">
        <span className="pico" aria-hidden="true">
          <Icon name="bell" />
        </span>
        <p className="ptitle" id="pob-t">
          {title}
        </p>
        <p className="ptext">{text}</p>
        <PushSteps mode={stepMode} />
        <div className="pacts">
          {mode === 'on' && (
            <button type="button" className="btn btn-p" disabled={busy} onClick={turnOn}>
              {busy ? t('لحظة…') : t('فعّل الإشعارات')}
            </button>
          )}
          <button type="button" className="btn btn-soft" onClick={later}>
            {mode === 'on' ? t('مش دلوقتي') : t('تمام')}
          </button>
        </div>
        <p className="pfoot">{t('تقدر تفعّلها في أي وقت من «حسابي».')}</p>
      </div>
    </div>
  )
}
