// كارت «الإشعارات» للعضو: الحالة الحقيقية للجهاز + تفعيل + تجربة محلية + الاهتزاز + خطوات لو مش بتوصل.
// كل حاجة من الدوال الموجودة في push.js — مفيش أي استعلام جديد ولا تغيير في الداتابيز.
import { useEffect, useState } from 'react'
import { pushSupported, pushState, pushEnable, getNotifPrefs, saveNotifPrefs, VIB_OPTIONS } from '../lib/push.js'
import { withTimeout } from '../lib/net.js'

const STEPS = [
  ['سامسونج', 'الإعدادات → العناية بالبطارية → التطبيقات النايمة → شيل التطبيق من القايمة. وبعدها الإعدادات → التطبيقات → التطبيق → الإشعارات → الأهمية → «عاجل».'],
  ['شاومي / أوبو', 'الإعدادات → البطارية → التطبيق → «بدون قيود»، وفعّل «التشغيل التلقائي» من إعدادات الأمان.'],
  ['آيفون', 'الإعدادات → الإشعارات → التطبيق → اسمح بالإشعارات، وشيل «الوضع الصامت» لو مش عايزه ساكت.'],
  ['أي موبايل', 'اقفل التطبيق من الخلفية وافتحه تاني — ساعتها بيتسجل الجهاز من جديد لو الاشتراك اتغير.'],
]

const SOUND = [
  ['أندرويد', 'الإعدادات → التطبيقات → التطبيق → الإشعارات → قناة «آفا مينا» → الصوت: اختار نغمة، والأهمية «عاجل». الصوت من الموبايل مش من التطبيق.'],
  ['آيفون', 'الإعدادات → الإشعارات → التطبيق → الأصوات: شغّلها. النغمة بتتغير من نغمات النظام بس.'],
]

export default function NotifSettings() {
  const [st, setSt] = useState('...')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [soundOpen, setSoundOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const [pref, setPref] = useState(() => getNotifPrefs())

  async function refresh() {
    if (!pushSupported()) return setSt('unsupported')
    const perm = typeof Notification !== 'undefined' ? Notification.permission : 'default'
    if (perm === 'denied') return setSt('denied')
    // مهلة: لو الـservice worker لسه مش جاهز، الحالة تبقى «مش مفعّلة» بدل ما تفضل «...» للأبد
    const s = await withTimeout(pushState(), 4000).catch(() => 'off')
    setSt(s)
  }
  useEffect(() => { refresh() }, [])

  async function pick(patch) {
    const next = await saveNotifPrefs(patch)
    setPref(next)
    setMsg('اتحفظ ✓')
    setTimeout(() => setMsg(''), 1600)
  }

  async function enable() {
    setBusy(true); setMsg('')
    try {
      await pushEnable()
      await refresh()
      setMsg('تم تفعيل الإشعارات ✓')
    } catch (e) {
      setMsg(String(e?.message) === 'denied' ? 'إذن الإشعارات مقفول من إعدادات الموبايل.' : 'تعذر التفعيل — جرّب تاني.')
    } finally {
      setBusy(false)
    }
  }

  // تجربة محلية: بتظهر من الجهاز نفسه بنفس الاهتزاز اللي اختاره، فبتقول إذا كان الموبايل بيعرض إشعارات التطبيق أصلًا
  async function testLocal() {
    setMsg('')
    try {
      const reg = await navigator.serviceWorker.ready
      const vib = { none: [], short: [120, 90, 120], medium: [220, 120, 220, 120, 220], long: [320, 140, 320, 140, 320, 140, 320] }[pref.vib]
      await reg.showNotification('أسرة آڤا مينا', {
        body: 'لو شفت الإشعار ده، يبقى جهازك بيعرض إشعارات التطبيق صح ✓',
        icon: '/push-icon-192.png',
        badge: '/badge-96.png',
        tag: 'ava-local-test-' + Date.now(),
        silent: false,
        vibrate: vib,
        requireInteraction: !!pref.stay,
      })
      setMsg('بعتنا تجربة على جهازك — لو مش ظاهرة، بص على الخطوات تحت.')
    } catch {
      setMsg('مش قادر أبعت تجربة على الجهاز ده.')
    }
  }

  const label = st === 'on' ? 'مفعّلة ✓' : st === 'denied' ? 'مقفولة من الموبايل' : st === 'unsupported' ? 'الجهاز مش بيدعمها' : st === '...' ? '...' : 'مش مفعّلة'
  const tone = st === 'on' ? 'ok' : st === 'denied' || st === 'unsupported' ? 'bad' : ''

  return (
    <section className="card stack gap12 reveal" style={{ padding: 16 }}>
      <div className="row between" style={{ alignItems: 'center' }}>
        <p className="eyebrow" style={{ margin: 0 }}>الإشعارات</p>
        <span className="chip" style={{ flex: 'none', whiteSpace: 'nowrap', height: 26, padding: '0 12px', fontSize: 12, background: tone === 'ok' ? 'var(--ok-bg)' : tone === 'bad' ? 'var(--danger-bg)' : undefined }}>{label}</span>
      </div>

      <p className="small muted" style={{ margin: 0 }}>
        إشعارات جوه التطبيق (صندوق الإشعارات) بتوصلك لوحدها أول ما تفتح. اللي بتظبطه هنا إشعارات الموبايل — اللي بتوصل وانت مقفّل التطبيق.
      </p>
      <p className="small muted" style={{ margin: 0 }}>
        الآية والسؤال بيتبعتوا من السيرفر. لازم تسمح بالإشعارات للتطبيق من الموبايل، والقناة تكون مش «ساكت».
      </p>

      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        {st !== 'on' && st !== 'unsupported' && (
          <button type="button" className="btn btn-p btn-sm" disabled={busy} onClick={enable}>{busy ? '...' : 'فعّل الإشعارات'}</button>
        )}
        <button type="button" className="btn btn-d btn-sm" onClick={testLocal}>جرّب على جهازي</button>
        <button type="button" className="btn btn-d btn-sm" onClick={() => setOpen((v) => !v)}>{open ? 'إخفاء الخطوات' : 'الإشعارات مش بتوصل؟'}</button>
      </div>

      <div style={{ borderTop: '1px dashed var(--line)', paddingTop: 10 }} className="stack gap8">
        <p className="small" style={{ margin: 0, fontWeight: 700 }}>الاهتزاز</p>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          {VIB_OPTIONS.map(([v, label2]) => (
            <button
              key={v}
              type="button"
              className={`btn btn-sm ${pref.vib === v ? 'btn-p' : 'btn-d'}`}
              aria-pressed={pref.vib === v}
              onClick={() => pick({ vib: v })}
            >
              {label2}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="row between"
          style={{ all: 'unset', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '6px 0', cursor: 'pointer', width: '100%' }}
          onClick={() => pick({ stay: !pref.stay })}
        >
          <span className="small">الإشعار يفضل على الشاشة لحد ما أتصرف</span>
          <span className="chip" style={{ flex: 'none', whiteSpace: 'nowrap', height: 24, padding: '0 10px', fontSize: 12, background: pref.stay ? 'var(--ok-bg)' : 'var(--surface2)' }}>{pref.stay ? 'شغال' : 'مقفول'}</span>
        </button>
        <p className="small muted" style={{ margin: 0 }}>
          الصوت مش بيتظبط من التطبيق — أندرويد وiOS بيمنعوا الويب إنه يحدد نغمة. النغمة بتتغير من إعدادات الموبايل.
        </p>
        <button type="button" className="btn btn-d btn-sm" onClick={() => setSoundOpen((v) => !v)} style={{ alignSelf: 'flex-start' }}>
          {soundOpen ? 'إخفاء خطوات الصوت' : 'أغيّر نغمة الإشعار إزاي؟'}
        </button>
        {soundOpen && SOUND.map(([k, v]) => (
          <div key={k} className="small" style={{ background: 'var(--surface2)', borderRadius: 12, padding: '8px 10px' }}>
            <b>{k}: </b>{v}
          </div>
        ))}
      </div>

      {!!msg && <p className="small" style={{ margin: 0, color: 'var(--gold-text)' }}>{msg}</p>}

      {open && (
        <div className="stack gap8">
          <p className="small muted" style={{ margin: 0 }}>
            أهم حاجة: لو الإشعار بيوصل «ساكت» ومش بيصوّت، ده مش عطل — ده إعداد القناة على الموبايل. غيّر أهمية القناة لـ«عاجل» من إعدادات إشعارات التطبيق.
          </p>
          {STEPS.map(([k, v]) => (
            <div key={k} className="small" style={{ background: 'var(--surface2)', borderRadius: 12, padding: '8px 10px' }}>
              <b>{k}: </b>{v}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
