// شريط تثبيت التطبيق: بيظهر لوحده لكل اللي فاتح التطبيق من المتصفح، ويفضل لحد ما يثبّته.
// أندرويد بكروم: بيستعمل حدث التثبيت الحقيقي بتاع المتصفح (beforeinstallprompt).
// آيفون: بيوريه خطوتين «إضافة إلى الشاشة الرئيسية».
// أندرويد من غير حدث تثبيت: بينزّل التطبيق (APK) على طول، من غير صفحة في النص.
// متصفح جوه واتساب/فيسبوك: صفحة التثبيت اللي بتوصّله بكروم (المتصفح الجوه مش بينزّل APK).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { Icon } from './ui.jsx'

// بنمسك حدث التثبيت بدري (أول ما الموديول يتحمّل) قبل ما المتصفح يعرضه، عشان الزرار يستعمله
if (typeof window !== 'undefined') {
  window.__bip = window.__bip || null
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    window.__bip = e
  })
}

// نسخة الأندرويد الجاهزة (TWA) — الزرار بينزّلها لو المتصفح مش بيعرض تثبيت فوري
const APK =
 'https://github.com/aonyadel1-gif/aonyadel1-gif.github.io/releases/download/v1.0.0/ava-mena-1.0.0.apk'

// متصفح جوه تطبيق (واتساب/فيسبوك/انستجرام...) — مش بينزّل APK، فبنوصّله بكروم
const isWebView = () =>
 /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|Twitter|GSA\//i.test(navigator.userAgent)

const standalone = () =>
  (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const CSS = `
.instbar{flex:none;background:linear-gradient(180deg,var(--gold-soft),#f3e6cf);border-bottom:1px solid #e6d6b6;padding:calc(8px + env(safe-area-inset-top,0px)) 10px 8px}
.instbar-row{display:flex;align-items:center;gap:9px}
.instbar-ic{width:34px;height:34px;border-radius:10px;flex:none;box-shadow:0 3px 10px -4px rgba(28,43,74,.5)}
.instbar-tx{display:flex;flex-direction:column;min-width:0;line-height:1.35}
.instbar-tx b{font-size:13px;font-weight:800;color:var(--navy)}
.instbar-tx span{font-size:11px;color:var(--gold-text,#7a5a1f);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.instbar-btn{margin-inline-start:auto;flex:none;display:inline-flex;align-items:center;gap:5px;border:0;border-radius:999px;padding:8px 14px;font:800 13px inherit;color:#20180a;background:linear-gradient(180deg,#c99a45,#a8803a);box-shadow:0 8px 18px -10px rgba(168,128,58,.9);cursor:pointer}
.instbar-btn:active{transform:scale(.98)}
.instbar-steps{margin:8px 2px 2px;padding-inline-start:18px;font-size:12px;color:var(--navy);line-height:1.7}
.instbar-steps li{margin:2px 0}
`

export default function InstallBar() {
  const { lang } = useStore()
  const en = lang === 'en'
  const [show, setShow] = useState(false)
  const [steps, setSteps] = useState(false)
  const barRef = useRef(null)

  useEffect(() => {
    if (standalone()) return
    // ثانية ونص: لو التطبيق متثبت خلاص الشريط مايظهرش أصلاً
    const id = setTimeout(() => setShow(true), 1500)
    const done = () => setShow(false)
    window.addEventListener('appinstalled', done)
    let mq = null
    try { mq = window.matchMedia('(display-mode: standalone)') } catch { /* ignore */ }
    const onChange = (e) => { if (e.matches) done() }
    if (mq && mq.addEventListener) mq.addEventListener('change', onChange)
    return () => {
      clearTimeout(id)
      window.removeEventListener('appinstalled', done)
      if (mq && mq.removeEventListener) mq.removeEventListener('change', onChange)
    }
  }, [])

  // بنقيس ارتفاع الشريط ونحطه في متغير عشان زرار التحديث الثابت ما يتغطاش
  useLayoutEffect(() => {
    const root = document.documentElement
    if (!show || !barRef.current) { root.style.setProperty('--instbar-h', '0px'); return }
    root.style.setProperty('--instbar-h', Math.round(barRef.current.getBoundingClientRect().height) + 'px')
    return () => root.style.setProperty('--instbar-h', '0px')
  }, [show, steps])

  if (!show) return null

  const ios = isIOS()

  const install = async () => {
    if (ios) { setSteps((v) => !v); return }
    const ev = window.__bip
    if (ev) {
      try {
        ev.prompt()
        const ch = await Promise.race([ev.userChoice, new Promise((r) => setTimeout(() => r(null), 4000))])
        if (ch && ch.outcome === 'accepted') { setShow(false); return }
        return
      } catch { /* بنكمّل على صفحة التثبيت */ }
    }
    // أندرويد من غير حدث تثبيت: نزّل التطبيق على طول
    if (/Android/i.test(navigator.userAgent) && !isWebView()) { window.location.href = APK; return }
    // الباقي (متصفح جوه تطبيق): صفحة التثبيت بتوصّله بكروم
    window.location.href = '/install.html'
  }

  return (
    <>
      <style>{CSS}</style>
      <div className="instbar" ref={barRef} role="region" aria-label={en ? 'Install the app' : 'تثبيت التطبيق'}>
        <div className="instbar-row">
          <img className="instbar-ic" src="/logo-192.png" alt="" width="34" height="34" />
          <div className="instbar-tx">
            <b>{en ? 'Install the app on your phone' : 'ثبّت التطبيق على موبايلك'}</b>
            <span>{en ? 'One tap, then open it from your home screen' : 'دوسة واحدة، وبعدها تفتحه من شاشة موبايلك'}</span>
          </div>
          <button type="button" className="instbar-btn" onClick={install}>
            <Icon name="down" size="sm" />
            <span>{ios ? (en ? 'How?' : 'إزاي؟') : en ? 'Install' : 'تثبيت'}</span>
          </button>
        </div>
        {ios && steps && (
          <ol className="instbar-steps">
            <li>{en ? 'Tap the Share button (square with an arrow) at the bottom of Safari.' : 'دوس على زرار المشاركة (مربع فيه سهم طالع) تحت في سفاري.'}</li>
            <li>{en ? 'Choose “Add to Home Screen”, then “Add”.' : 'اختار «إضافة إلى الشاشة الرئيسية»، وبعدها «إضافة».'}</li>
          </ol>
        )}
      </div>
    </>
  )
}

