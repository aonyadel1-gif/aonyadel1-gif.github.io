import { useEffect, useMemo, useRef, useState } from 'react'
import { Btn } from './kit.jsx'
import { supabase } from '../../lib/supabase.js'
import { certBlob } from './certCanvas.js'
import { useMembers } from './members.jsx'

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
const dateAr = (v) => (v ? new Date(v + 'T12:00:00').toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'long', day: 'numeric' }) : '')

export function CertA4Tab() {
  const { all } = useMembers() || { all: [] }
  const [name, setName] = useState('')
  const [comp, setComp] = useState('')
  const [ach, setAch] = useState('')
  const [date, setDate] = useState(today())
  const [pick, setPick] = useState('')
  const wrap = useRef(null)
  const [scale, setScale] = useState(1)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const opts = useMemo(() => [...(all || [])].sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'ar')), [all])

  useEffect(() => {
    let dead = false
    let made = ''
    const id = setTimeout(async () => {
      setBusy(true)
      try {
        let photo = null
        const m = opts.find((x) => String(x.id) === pick)
        if (m?.photo_path) {
          try {
            const d = await supabase.storage.from('member-photos').download(m.photo_path)
            if (d.data) { const u = URL.createObjectURL(d.data); photo = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = u }) }
          } catch { /* بدون صورة */ }
        }
        const b = await certBlob({ photo, name: name || 'اسم المخدوم', comp: comp || 'اسم المسابقة', ach: ach || 'المركز أو الإنجاز', dateText: dateAr(date) })
        if (dead) return
        made = URL.createObjectURL(b)
        setUrl((old) => { if (old) URL.revokeObjectURL(old); return made })
      } catch { /* نحتفظ بآخر معاينة */ }
      if (!dead) setBusy(false)
    }, 350)
    return () => { dead = true; clearTimeout(id) }
  }, [name, comp, ach, date, pick, opts])

  useEffect(() => {
    const fit = () => wrap.current && setScale(Math.min(1, wrap.current.clientWidth / 1123))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  return (
    <div className="cert-admin">
      <h2 className="cert-h no-print">شهادات التقدير (A4)</h2>
      <p className="small muted no-print">كل شهادة مستقلة. التعديل يظهر في المعاينة بعد ثانية، ولا يؤثر على أي شهادة أخرى.</p>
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
        <div className="cert-paper" style={{ transform: `scale(${scale})` }}>{url ? <img src={url} alt="شهادة تقدير" style={{ width: '100%', height: '100%', display: 'block' }} /> : <div className="small muted" style={{ padding: 40 }}>بجهّز المعاينة...</div>}</div>
      </div>
    </div>
  )
}
