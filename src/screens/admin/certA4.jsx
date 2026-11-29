import { useEffect, useMemo, useRef, useState } from 'react'
import { Btn } from './kit.jsx'
import { supabase } from '../../lib/supabase.js'
import { certBlob } from './certCanvas.js'
import { useMembers } from './members.jsx'
import { useAttendance, memberRows, attStats } from '../../lib/attendance.js'

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
const dateAr = (v) => (v ? new Date(v + 'T12:00:00').toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'long', day: 'numeric' }) : '')

export function CertA4Tab() {
  const { all } = useMembers() || { all: [] }
  const [name, setName] = useState('')
  const [comp, setComp] = useState('')
  const [ach, setAch] = useState('')
  const [date, setDate] = useState(today())
  const [pick, setPick] = useState('')
  const ad = useAttendance()
  const [reg, setReg] = useState('')
  const [intro, setIntro] = useState('')
  const wrap = useRef(null)
  const [scale, setScale] = useState(1)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const opts = useMemo(() => [...(all || [])].sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'ar')), [all])

  const regs = useMemo(() => (all || []).map((m) => ({ m, s: attStats(memberRows(ad.events, ad.cfg, ad.att, m.id)) })).filter((x) => x.s.total >= 1 && x.s.pct >= 80).sort((a, b) => b.s.pct - a.s.pct), [all, ad.events, ad.cfg, ad.att])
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
        const b = await certBlob({ photo, name: name || 'اسم المخدوم', comp: comp || 'اسم المسابقة', ach: ach || 'المركز أو الإنجاز', intro, dateText: dateAr(date) })
        if (dead) return
        made = URL.createObjectURL(b)
        setUrl((old) => { if (old) URL.revokeObjectURL(old); return made })
      } catch { /* نحتفظ بآخر معاينة */ }
      if (!dead) setBusy(false)
    }, 350)
    return () => { dead = true; clearTimeout(id) }
  }, [name, comp, ach, date, pick, opts, intro])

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
        <label>🏅 من المواظبين على الحضور (80%+)
          <select value={reg} onChange={(e) => { setReg(e.target.value); const x = regs.find((r) => String(r.m.id) === e.target.value); if (x) { setPick(String(x.m.id)); setName(x.m.full_name || ''); setIntro('تقديرًا لمواظبتك والتزامك بالحضور في'); setComp('اجتماعات الأسرة وفعالياتها'); setAch(`نسبة حضور ${x.s.pct}% (${x.s.pres} من ${x.s.total})`) } }}>
            <option value="">— اختر عضو مواظب ({regs.length}) —</option>
            {regs.map((r) => <option key={r.m.id} value={r.m.id}>{r.m.full_name} · {r.s.pct}%</option>)}
          </select>
        </label>
        <label>اختيار من الأعضاء (اختياري)
          <select value={pick} onChange={(e) => { setIntro(''); setReg(''); setPick(e.target.value); const m = opts.find((x) => String(x.id) === e.target.value); if (m) setName(m.full_name || '') }}>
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
        <Btn onClick={() => { setIntro(''); setReg(''); setName(''); setComp(''); setAch(''); setPick(''); setDate(today()) }}>شهادة جديدة</Btn>
      </div>
      <p className="small muted no-print">للتنزيل بصيغة PDF: اضغط الزر، وفي نافذة الطباعة اختر «حفظ كـ PDF»، واجعل الاتجاه أفقيًا والحجم A4.</p>
      <div className="cert-wrap" ref={wrap} style={{ height: 794 * scale }}>
        <div className="cert-paper" style={{ transform: `scale(${scale})` }}>{url ? <img src={url} alt="شهادة تقدير" style={{ width: '100%', height: '100%', display: 'block' }} /> : <div className="small muted" style={{ padding: 40 }}>بجهّز المعاينة...</div>}</div>
      </div>
    </div>
  )
}
