import { useState } from 'react'
import { EGY } from '../lib/egy.js'
import { useStore } from '../lib/store.jsx'

// خيارات الفورم: نفس القيم اللي في الموقع الحالي والداتابيز
export const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
export const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)
// سنة الميلاد: من 2012 (أصغر سن معقول لعضو) لـ1950 — عشان أول اختيار في القايمة ما يكونش السنة الحالية بالغلط
export const YEARS = Array.from({ length: 2012 - 1950 + 1 }, (_, i) => 2012 - i)
export const STUDY_YEARS = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة']
export const DEPARTMENTS = ['نظم معلومات الأعمال (BIS)', 'محاسبة والتمويل دولي (IAF)', 'الأسواق والمنشآت المالية (FMI)']
export const SECTIONS = ['عربي', 'إنجليزي']
export const DENOMINATIONS = ['أرثوذكس', 'كاثوليك', 'إنجيلي']
export const GUARDIANS = ['الأب', 'الأم']
export const GOVERNORATES = Object.keys(EGY)
export const PHONE_RE = /^01[0-9]{9}$/
export const EMAIL_RE = /^\S+@\S+\.\S+$/
export const MAX_PHOTO = 5 * 1024 * 1024

// بنتحقق إن اليوم موجود في الشهر (زي 31 فبراير)، ونرجّع التاريخ بصيغة YYYY-MM-DD
export function isoFrom(y, m, d) {
  if (!y || !m || !d) return ''
  if (d > new Date(y, m, 0).getDate()) return ''
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

// تاريخ الميلاد من ٣ قوائم، مفيش كتابة
export function DobPicker({ value, onChange }) {
  const { t } = useStore()
  const [p, setP] = useState(() => {
    if (!value) return { day: '', month: '', year: '' }
    const [y, m, d] = value.split('-').map(Number)
    return { day: String(d), month: String(m), year: String(y) }
  })

  function pick(k) {
    return (e) => {
      const next = { ...p, [k]: e.target.value }
      setP(next)
      onChange(isoFrom(Number(next.year), Number(next.month), Number(next.day)))
    }
  }

  return (
    <div className="row gap8">
      <select className="select" aria-label={t('اليوم')} value={p.day} onChange={pick('day')} style={{ flex: 1 }}>
        <option value="">{t('اليوم')}</option>
        {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
      </select>
      <select className="select" aria-label={t('الشهر')} value={p.month} onChange={pick('month')} style={{ flex: 1.4 }}>
        <option value="">{t('الشهر')}</option>
        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{t(m)}</option>)}
      </select>
      <select className="select" aria-label={t('السنة')} value={p.year} onChange={pick('year')} style={{ flex: 1.1 }}>
        <option value="">{t('السنة')}</option>
        {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  )
}

export function Field({ label, htmlFor, hint, children }) {
  return (
    <div className="field">
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="small muted" style={{ margin: '6px 0 0' }}>{hint}</p>}
    </div>
  )
}

export function Sel({ id, value, onChange, options, placeholder, disabled }) {
  const { t } = useStore()
  const ph = placeholder || t('اختار')
  return (
    <select id={id} className="select" value={value} onChange={onChange} disabled={disabled}>
      <option value="">{ph}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}

// اختيار من اتنين أو أكتر على شكل أزرار
export function Seg({ options, value, onChange }) {
  return (
    <div className="row gap12">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          className={`btn ${value === v ? 'btn-p' : 'btn-d'}`}
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          style={{ flex: 1 }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
