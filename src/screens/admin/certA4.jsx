import { useEffect, useMemo, useRef, useState } from 'react'
import { Btn } from './kit.jsx'
import { useMembers } from './members.jsx'

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
const dateAr = (v) => (v ? new Date(v + 'T12:00:00').toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'long', day: 'numeric' }) : '')

function Paper({ name, comp, ach, date }) {
  const logo = import.meta.env.BASE_URL + 'img/ava-logo-cert.png'
  return (
    <div className="cp-frame"><div className="cp-inner">
      <img className="cp-logo" src={logo} alt="Ava Mina Family" />
      <div className="cp-brand" dir="ltr">AVA MINA FAMILY</div>
      <div className="cp-title">شهادة تقدير</div>
      <div className="cp-sub">أسرة AVA MINA FAMILY</div>
      <div className="cp-to">تُمنح إلى:</div>
      <div className="cp-name">{name || 'اسم المخدوم'}</div>
      <p className="cp-body">تتقدم أسرة آڤا مينا بخالص الشكر والتقدير والتهنئة إليك، تقديرًا لمجهودك المتميز ومشاركتك المشرفة في مسابقة:</p>
      <div className="cp-comp">{comp || 'اسم المسابقة'}</div>
      <p className="cp-body">وحصولك على:</p>
      <div className="cp-ach">{ach || 'المركز أو الإنجاز'}</div>
      <p className="cp-body">تقديرًا لاجتهادك وتميزك وروحك الإيجابية.<br />مع أطيب تمنياتنا لك بدوام النجاح والتفوق، ومزيد من التقدم والإنجاز في كل خطواتك القادمة.</p>
      <div className="cp-sign">
        <div className="cp-sg"><div className="cp-space" /><div className="cp-line" /><div className="cp-role">أمين الأسرة</div></div>
        <div className="cp-date">{dateAr(date)}</div>
        <div className="cp-sg"><div className="cp-space" /><div className="cp-line" /><div className="cp-role">راعي الأسرة</div><div className="cp-who">أبونا ديفيد وليم</div><div className="cp-who2">كاهن كنيسة مارمينا بالحواويش بالكوثر</div></div>
      </div>
    </div></div>
  )
}

export function CertA4Tab() {
  const { all } = useMembers() || { all: [] }
  const [name, setName] = useState('')
  const [comp, setComp] = useState('')
  const [ach, setAch] = useState('')
  const [date, setDate] = useState(today())
  const [pick, setPick] = useState('')
  const wrap = useRef(null)
  const [scale, setScale] = useState(1)
  const opts = useMemo(() => [...(all || [])].sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'ar')), [all])

  useEffect(() => {
    const fit = () => wrap.current && setScale(Math.min(1, wrap.current.clientWidth / 1123))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  return (
    <div className="cert-admin">
      <h2 className="cert-h no-print">شهادات التقدير (A4)</h2>
      <p className="small muted no-print">كل شهادة مستقلة. التعديل يظهر في المعاينة فورًا، ولا يؤثر على أي شهادة أخرى.</p>
      <div className="cert-form no-print">
        <label>اختيار من الأعضاء (اختياري)
          <select value={pick} onChange={(e) => { setPick(e.target.value); const m = opts.find((x) => String(x.id) === e.target.value); if (m) setName(m.full_name || '') }}>
            <option value="">— اكتب الاسم يدويًا —</option>
            {opts.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </select>
        </label>
        <label>اسم المخدوم<input value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم الكامل" /></label>
        <label>اسم المسابقة<input value={comp} onChange={(e) => setComp(e.target.value)} placeholder="مثال: مسابقة حفظ الآيات" /></label>
        <label>المركز أو الإنجاز<input value={ach} onChange={(e) => setAch(e.target.value)} placeholder="مثال: المركز الأول" /></label>
        <label>تاريخ الشهادة<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <div className="cert-btns no-print">
        <Btn kind="p" onClick={() => window.print()}>🖨️ طباعة / تنزيل PDF</Btn>
        <Btn onClick={() => { setName(''); setComp(''); setAch(''); setPick(''); setDate(today()) }}>شهادة جديدة</Btn>
      </div>
      <p className="small muted no-print">للتنزيل بصيغة PDF: اضغط الزر، وفي نافذة الطباعة اختر «حفظ كـ PDF»، واجعل الاتجاه أفقيًا والحجم A4.</p>
      <div className="cert-wrap" ref={wrap} style={{ height: 794 * scale }}>
        <div className="cert-paper" style={{ transform: `scale(${scale})` }}><Paper name={name} comp={comp} ach={ach} date={date} /></div>
      </div>
    </div>
  )
}
