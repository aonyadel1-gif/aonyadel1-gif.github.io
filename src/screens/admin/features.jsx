// «مميزات الأسرة» — تبويب واحد في لوحة الأمين بيشغّل ويوقف كل الإضافات الجديدة،
// وكل ميزة ليها إعداداتها الصغيرة جنبها. القيم بتتحفظ في site_settings.
import { useState } from 'react'
import { useSettings } from './tabs3.jsx'
import { FT, FT_META, isOn, cacheFlag } from '../../lib/features.js'
import { supabase } from '../../lib/supabase.js'
import { media } from '../../lib/settings.js'
import Recorder from '../../components/Recorder.jsx'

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
                <p className="ft-hint">التعيين والتقرير بقوا جوه صفحة الافتقاد نفسها — فردي من كارت العضو، أو بالجملة من «عيّن مخدومين».</p>
                <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-p btn-sm" onClick={() => go('fu')}>افتح صفحة الافتقاد</button>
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
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('fu')}>شوف الغايبين</button>
              </div>
            )}

            {on && key === FT.cert && (
              <div className="ft-body">
                <p className="ft-hint">كل عضو يقدر يحمّل شهادته من «أدواتي» في الرئيسية، والأمين يقدر ينزّل الكل من لوحة الأرقام.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('num')}>شهادات الحضور</button>
              </div>
            )}

            {on && key === FT.att && (
              <div className="ft-body">
                <Num value={num(S, 'att_remind_min', 60)} onChange={(v) => put('att_remind_min', v)} min={5} max={240} label="تنبيه قبل الاجتماع بـ" suffix="دقيقة" />
                <p className="ft-hint">التنبيه بيظهر للعضو في الرئيسية لو لسه مسجلش حضوره. الخادم كمان بيشوف الغايبين ويسجل حضورهم من شاشة الحضور.</p>
              </div>
            )}

            {on && key === FT.need && (
              <div className="ft-body">
                <Num label="يعتبر محتاج افتقاد بعد" suffix="يوم" value={num(S, 'ft_need_days', 7)} onChange={(v) => put('ft_need_days', v)} min={3} max={60} />
                <p className="ft-hint">الكارت بيظهر للخادم في الرئيسية بأسماء مخدومينه، والزرار بيفتح ورقة الافتقاد على طول.</p>
              </div>
            )}

            {on && key === FT.top && (
              <div className="ft-body">
                <p className="ft-hint">البنود والأوزان والمصادر واختيار الشهر كلهم جوه الصفحة نفسها. الترتيب بيظهر للأمين بس لحد ما تشغّل «أظهر الترتيب للخدامين» من هناك.</p>
                <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-p btn-sm" onClick={() => go('top')}>افتح أشطر خادم</button>
                </div>
              </div>
            )}

            {on && key === FT.report && (
              <div className="ft-body">
                <p className="ft-hint">الزرار في ورقة الافتقاد عند الأمين: «تقرير الشهر» — بيولّد صورة واحدة جاهزة للشير.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('fu')}>افتح صفحة الافتقاد</button>
              </div>
            )}

            {on && (key === FT.member || key === FT.print) && (
              <div className="ft-body">
                <p className="ft-hint">
                  {key === FT.member
                    ? 'بتتفتح من ورقة الافتقاد أو من شاشة الحضور لما الخادم يدوس على اسم حد من مخدومينه.'
                    : 'الزرار في ورقة الافتقاد: «اطبع الورقة» — بيطلع من المتصفح للطباعة أو حفظ PDF.'}
                </p>
                <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => go('fu')}>افتح صفحة الافتقاد</button>
                </div>
              </div>
            )}

            {on && key === FT.map && (
              <div className="ft-body">
                <p className="ft-hint">الصفحة بتجمّع الأعضاء بالمحافظة ← المركز ← القرية، وفيها بحث بالاسم أو القرية.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('map')}>افتح خريطة الأسرة</button>
              </div>
            )}

            {on && key === FT.meet && (
              <div className="ft-body">
                <p className="ft-hint">من تبويب «الحضور والغياب»: افتح تسجيل الحضور وبعدين «وضع الاجتماع» — كود كبير للبروجيكتور وعدّاد حاضرين بيتحدث لوحده.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('att')}>افتح الحضور</button>
              </div>
            )}

            {on && key === FT.wrep && (
              <div className="ft-body">
                <p className="ft-hint">الزرار في ورقة الافتقاد عند الأمين: «تقرير الأسبوع واتساب» — بيجهّز النص ويفتح واتساب جاهز للإرسال.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('fu')}>افتح صفحة الافتقاد</button>
              </div>
            )}

            {on && key === FT.vann && <VoiceAnnAdmin S={S} put={put} />}

            {on && key === FT.vnote && (
              <div className="ft-body">
                <p className="ft-hint">الزرار جوّا ورقة الافتقاد: تحت اسم كل مخدوم «🎙️ ملاحظة صوتية». التسجيل لحد ٢٠ ثانية وبيتحفظ مع المتابعة، وبيتسمع من صفحة المخدوم.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => go('fu')}>افتح صفحة الافتقاد</button>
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

      {msg && (
        <p className="small" role="status" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>
          {msg}
        </p>
      )}
    </div>
  )
}

// إعلان صوتي من الأمين: تسجيل قصير بيرفع على bucket «site-media» العام (نفس مكان صوتيات المكتبة)،
// والمسار بس بيتحفظ في site_settings — مفيش أي جدول جديد.
function parseAnn(v) {
  try {
    const o = JSON.parse(v || 'null')
    return o && o.path ? o : null
  } catch {
    return null
  }
}

function VoiceAnnAdmin({ S, put }) {
  const [cur, setCur] = useState(() => parseAnn(S.voice_ann))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function save(blob, dur) {
    setBusy(true)
    setErr('')
    try {
      const ext = String(blob.type || '').includes('mp4') ? 'm4a' : 'webm'
      const path = 'voice/ann-' + Date.now() + '.' + ext
      const up = await supabase.storage.from('site-media').upload(path, blob, { contentType: blob.type || 'audio/webm', upsert: false })
      if (up.error) throw up.error
      const val = JSON.stringify({ path, dur, at: Date.now() })
      await put('voice_ann', val)
      setCur(parseAnn(val))
    } catch (e) {
      setErr('مقدرتش أرفع التسجيل: ' + (e && e.message ? e.message : 'اتأكد من النت وجرّب تاني'))
    }
    setBusy(false)
  }

  async function del() {
    setBusy(true)
    setErr('')
    try {
      await put('voice_ann', '')
      setCur(null)
    } catch (e) {
      setErr(e && e.message ? e.message : 'مقدرتش أمسح الإعلان')
    }
    setBusy(false)
  }

  return (
    <div className="ft-body">
      <p className="ft-hint">تسجيل قصير (لحد ٣٠ ثانية) بيظهر لكل الأعضاء في الرئيسية بزرار تشغيل. سجّل من الموبايل بصوت واضح.</p>
      {cur && (
        <div className="va-cur">
          <div className="small" style={{ marginBottom: 6 }}>
            <b>الإعلان الحالي</b> · {new Date(cur.at || Date.now()).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' })}
            {cur.dur ? ' · ' + cur.dur + ' ثانية' : ''}
          </div>
          <audio src={media(cur.path)} controls preload="metadata" className="rec-audio" />
          <button type="button" className="btn btn-soft btn-sm" style={{ marginTop: 8 }} onClick={del} disabled={busy}>امسح الإعلان</button>
        </div>
      )}
      <Recorder maxSec={30} busy={busy} onSave={save} label={cur ? 'سجّل إعلان جديد بدل الحالي' : 'سجّل الإعلان'} />
      {err && <p className="small" style={{ color: 'var(--danger)', margin: '6px 0 0' }}>{err}</p>}
    </div>
  )
}
