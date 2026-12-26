// «مميزات الأسرة» — تبويب واحد في لوحة الأمين بيشغّل ويوقف كل الإضافات الجديدة،
// وكل ميزة ليها إعداداتها الصغيرة جنبها. القيم بتتحفظ في site_settings.
import { useState } from 'react'
import { useSettings } from './tabs3.jsx'
import { FT, FT_META, isOn, cacheFlag } from '../../lib/features.js'
import { makePin, savePin, clearPin, readPin, pinTabs, PIN_KEY, PIN_TABS_KEY, PIN_LEN, DEFAULT_PIN_TABS } from '../../lib/pin.js'

// التبويبات اللي ينفع تتقفل بالرقم السري (الاسم زي ما هو في اللوحة)
const LOCKABLE = [
  ['fu', 'الافتقاد'],
  ['fn', 'غرامات الخدام'],
  ['pm', 'صلاحيات الخدام'],
  ['stf', 'الأمناء'],
  ['asg', 'تعيين الافتقاد'],
  ['num', 'لوحة الأرقام'],
  ['tsk', 'تسليم تاسكات'],
  ['tk', 'تاسكات الخدام'],
  ['set', 'التحكم في الموقع'],
]

function PinCard({ S, save, put }) {
  const has = readPin(S)
  const on = isOn(S, FT.pin)
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const tabs = pinTabs(S)

  async function setIt() {
    if (p1.length < 4) return setMsg('الرقم ٤ أرقام على الأقل')
    if (p1 !== p2) return setMsg('الرقمين مش زي بعض')
    setBusy(true)
    setMsg('')
    try {
      const val = await makePin(p1)
      await savePin(val)
      cacheFlag(PIN_KEY, val)
      if (!on) await put(FT.pin, '1')
      setP1('')
      setP2('')
      setMsg('اتحفظ الرقم ✓')
    } catch (e) {
      setMsg(e.message || 'تعذر الحفظ')
    }
    setBusy(false)
  }

  async function off() {
    setBusy(true)
    setMsg('')
    try {
      await clearPin()
      cacheFlag(PIN_KEY, '')
      setMsg('اتلغى الرقم ✓')
    } catch (e) {
      setMsg(e.message || 'تعذر الإلغاء')
    }
    setBusy(false)
  }

  async function toggleTab(id) {
    const next = tabs.includes(id) ? tabs.filter((x) => x !== id) : [...tabs, id]
    const val = next.length ? next.join(',') : DEFAULT_PIN_TABS.join(',')
    await put(PIN_TABS_KEY, val)
  }

  return (
    <section className="ft-card">
      <div className="ft-card-top">
        <span className="ft-em" aria-hidden="true">🔑</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b className="ft-title">الرقم السري لصفحات الأمين</b>
          <p className="ft-desc">قفل إضافي على الصفحات الخاصة. بيتفتح مرة في الزيارة، وبيرجع يقفل لما تخرج من اللوحة.</p>
        </div>
        <Toggle on={on} label="تشغيل الرقم السري" onChange={(v) => put(FT.pin, v ? '1' : '0')} />
      </div>
      {on && (
        <div className="ft-body">
          <p className="ft-hint">{has ? `رقم مسجّل (${has.len || PIN_LEN} أرقام). تقدر تغيّره أو تلغيه.` : 'لسه مفيش رقم. حدد واحد عشان القفل يشتغل.'}</p>
          <input
            className="input ft-set-in"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={8}
            placeholder="الرقم السري"
            aria-label="الرقم السري الجديد"
            value={p1}
            onChange={(e) => setP1(e.target.value.replace(/[^0-9]/g, ''))}
          />
          <input
            className="input ft-set-in"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={8}
            placeholder="تأكيد الرقم"
            aria-label="تأكيد الرقم السري"
            value={p2}
            onChange={(e) => setP2(e.target.value.replace(/[^0-9]/g, ''))}
          />
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-p btn-sm" disabled={busy || p1.length < 4} onClick={setIt}>{has ? 'تغيير الرقم' : 'حفظ الرقم'}</button>
            {has && <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={off}>الغِ الرقم</button>}
          </div>
          <p className="ft-hint">الصفحات المقفولة:</p>
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            {LOCKABLE.map(([id, label]) => (
              <button key={id} type="button" className={'chip' + (tabs.includes(id) ? ' on' : '')} aria-pressed={tabs.includes(id)} onClick={() => toggleTab(id)}>
                {label}
              </button>
            ))}
          </div>
          {msg && <p className="ft-hint" role="status" style={{ color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
        </div>
      )}
    </section>
  )
}

export function Toggle({ on, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on ? 'true' : 'false'}
      aria-label={label}
      className={'ft-sw' + (on ? ' on' : '')}
      onClick={() => onChange(!on)}
    >
      <span className="ft-sw-dot" aria-hidden="true" />
      <span className="ft-sw-txt">{on ? 'شغال' : 'مقفول'}</span>
    </button>
  )
}

function Num({ value, onChange, min = 0, max = 99, label, suffix }) {
  return (
    <label className="ft-set">
      <span>{label}</span>
      <input
        className="input ft-set-in"
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))}
      />
      {suffix ? <b className="ft-set-suf">{suffix}</b> : null}
    </label>
  )
}

const num = (S, k, d) => {
  const v = Number(S?.[k])
  return Number.isFinite(v) && S?.[k] !== '' && S?.[k] !== undefined && S?.[k] !== null ? v : d
}

export function FeaturesTab({ go }) {
  const { S, save, loading } = useSettings()
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  async function put(key, value) {
    setBusy(key)
    setMsg('')
    try {
      await save([{ key, value: String(value) }])
      cacheFlag(key, String(value))
      setMsg('اتحفظ ✓')
      setTimeout(() => setMsg(''), 1600)
    } catch (e) {
      setMsg(e.message || 'تعذر الحفظ')
    }
    setBusy('')
  }

  if (loading) return <p className="small muted">بيحمّل…</p>

  return (
    <div className="stack gap12">
      <div className="ft-note">
        <b>كل حاجة من هنا</b>
        <p>شغّل أو اقفل أي ميزة، وغيّر إعداداتها. التغيير بيوصل للأعضاء على طول من غير ما حد يعمل تحديث.</p>
      </div>

      {FT_META.map(([key, em, title, desc]) => {
        const on = isOn(S, key)
        return (
          <section key={key} className={'ft-card' + (on ? '' : ' off')}>
            <div className="ft-card-top">
              <span className="ft-em" aria-hidden="true">{em}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b className="ft-title">{title}</b>
                <p className="ft-desc">{desc}</p>
              </div>
              <Toggle on={on} label={'تشغيل ' + title} onChange={(v) => put(key, v ? '1' : '0')} />
            </div>

            {on && key === FT.assign && (
              <div className="ft-body">
                <p className="ft-hint">التعيين نفسه من صفحة الافتقاد — فردي من كارت العضو، أو بالجملة من هنا.</p>
                <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-p btn-sm" onClick={() => go('asg')}>تعيين بالجملة</button>
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => go('rep')}>تقرير الأسبوع</button>
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => go('fu')}>صفحة الافتقاد</button>
                </div>
              </div>
            )}

            {on && key === FT.remind && (
              <div className="ft-body">
                <Num label="التنبيه قبل الميعاد بـ" suffix="يوم" value={num(S, 'ft_remind_days', 1)} onChange={(v) => put('ft_remind_days', v)} min={0} max={7} />
                <p className="ft-hint">التنبيه بيظهر للخادم في الرئيسية وفي صفحة التاسكات، ولو الميعاد عدّى بيفضل ظاهر بالأحمر.</p>
              </div>
            )}

            {on && key === FT.numbers && (
              <div className="ft-body">
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('num')}>افتح لوحة الأرقام</button>
              </div>
            )}

            {on && key === FT.board && (
              <div className="ft-body">
                <Num label="أسماء في الترتيب" value={num(S, 'ft_board_top', 5)} onChange={(v) => put('ft_board_top', v)} min={3} max={15} />
                <Num label="نقاط الحضور" suffix="لكل اجتماع" value={num(S, 'ft_board_att', 10)} onChange={(v) => put('ft_board_att', v)} min={0} max={100} />
                <Num label="نقاط المسابقة" suffix="× الدرجة" value={num(S, 'ft_board_quiz', 1)} onChange={(v) => put('ft_board_quiz', v)} min={0} max={10} />
                <p className="ft-hint">الترتيب بيتحسب من أول الشهر، وبيبدأ من جديد أول كل شهر.</p>
              </div>
            )}

            {on && key === FT.bday && (
              <div className="ft-body">
                <Num label="التنبيه قبل عيد الميلاد بـ" suffix="يوم" value={num(S, 'ft_bday_days', 1)} onChange={(v) => put('ft_bday_days', v)} min={1} max={14} />
                <p className="ft-hint">البوستر بيتجهّز لوحده، والأمين بيلاقي التهنئة جاهزة في لوحة الأرقام.</p>
              </div>
            )}

            {on && key === FT.miss && (
              <div className="ft-body">
                <Num label="يعتبر غايب بعد" suffix="مرات ورا بعض" value={num(S, 'ft_miss_n', 3)} onChange={(v) => put('ft_miss_n', v)} min={2} max={10} />
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('asg')}>شوف الغايبين</button>
              </div>
            )}

            {on && key === FT.trips && (
              <div className="ft-body">
                <p className="ft-hint">الرحلات بتتبني على النماذج: اعمل نموذج، وبعدين فعّله كرحلة وحدد الأماكن.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('trp')}>رحلات الخلوة</button>
              </div>
            )}

            {on && key === FT.album && (
              <div className="ft-body">
                <p className="ft-hint">الصور بتتصغّر على الجهاز قبل الرفع (1400 بكسل، جودة 0.8) عشان المساحة.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('alb')}>ألبومات الفعاليات</button>
              </div>
            )}

            {on && key === FT.cert && (
              <div className="ft-body">
                <p className="ft-hint">كل عضو يقدر يحمّل شهادته من «أدواتي» في الرئيسية، والأمين يقدر ينزّل الكل من لوحة الأرقام.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('num')}>شهادات الحضور</button>
              </div>
            )}

            {on && (key === FT.card || key === FT.daily) && (
              <div className="ft-body">
                <p className="ft-hint">
                  {key === FT.card
                    ? 'الكارت بيتولّد على جهاز العضو نفسه (اسمه، صورته، وكود)، ومفيش أي بيانات بتتحفظ على السيرفر.'
                    : 'الصورة بتتولّد على الجهاز من آية اليوم وقصة اليوم، وتتبعت من زرار المشاركة.'}
                </p>
              </div>
            )}

            {busy === key && <p className="ft-hint">بيحفظ…</p>}
          </section>
        )
      })}

      <PinCard S={S} save={save} put={put} />

      {msg && (
        <p className="small" role="status" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>
          {msg}
        </p>
      )}
    </div>
  )
}
