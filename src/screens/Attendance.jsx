import { Cd } from '../components/Countdown.jsx'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { Head } from './Main.jsx'
import { Icon } from '../components/ui.jsx'
import { attStats, attBadges } from '../lib/attendance.js'
import { useStore } from '../lib/store.jsx'

const KIND = { meeting: 'اجتماع', trip: 'رحلة', carnival: 'كرنفال', day: 'يوم أسرة', service: 'خدمة', other: 'فعالية' }
// التاريخ ممكن يجي 'YYYY-MM-DD' أو تايم ستامب كامل، ولو ضفنا 'T12:00:00' على التاني
// النتيجة تبقى Invalid Date (اللي كانت بتظهر في سجل الحضور).
const fd = (d) => {
  if (!d) return ''
  const day = String(d).slice(0, 10)
  const dt = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(day + 'T12:00:00') : new Date(d)
  return Number.isNaN(dt.getTime()) ? '' : dt.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })
}

function OpenCard({ s, onDone }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function go() {
    setBusy(true)
    setErr('')
    const { error } = await supabase.rpc('att_checkin', { p_event: s.event_id, p_code: code })
    setBusy(false)
    if (error) return setErr(error.message)
    onDone()
  }
  const mins = Math.max(1, Math.round((new Date(s.open_until).getTime() - Date.now()) / 60000))
  return (
    <div className="card stack gap8" style={{ padding: 14, borderColor: 'var(--gold)' }}>
      <div className="row between" style={{ alignItems: 'center' }}>
        <b>{s.title}</b>
        <span className="small muted">{KIND[s.kind] || 'فعالية'} · <Cd to={s.open_until} k="attendance" pre="يقفل بعد" style={{ color: 'inherit' }} /></span>
      </div>
      {s.status === 'present' ? (
        <div className="small" style={{ color: 'var(--ok, #1e8449)' }}>✅ تم تسجيل حضورك. شكراً!</div>
      ) : (
        <>
          {s.require_code && <input className="input" inputMode="numeric" dir="ltr" placeholder="اكتب كود الحضور اللي على الشاشة" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 5))} />}
          <button type="button" className="btn btn-p" disabled={busy || (s.require_code && code.length < 5)} onClick={go}>أنا حاضر ✋</button>
          {err && <div className="small" style={{ color: '#c0392b' }}>{err}</div>}
        </>
      )}
    </div>
  )
}

export default function Attendance({ onBack }) {
  const { t } = useStore()
  const [open, setOpen] = useState([])
  const [mine, setMine] = useState([])
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    const a = await supabase.rpc('att_open')
    const b = await supabase.rpc('att_mine')
    if (a.error || b.error) setErr((a.error || b.error).message)
    setOpen(a.data || [])
    setMine(b.data || [])
    setLoading(false)
  }, [])
  const [note, setNote] = useState('')
  useEffect(() => {
    (async () => {
      let p = null
      try { p = JSON.parse(localStorage.getItem('ava_att_pending') || 'null') } catch { /* ignore */ }
      if (p && Date.now() - p.ts < 4 * 3600 * 1000) {
        const { error } = await supabase.rpc('att_checkin', { p_event: p.e, p_code: p.c })
        setNote(error ? '⚠️ ' + error.message : '✅ تم تسجيل حضورك من الـQR. شكراً!')
      }
      try { localStorage.removeItem('ava_att_pending') } catch { /* ignore */ }
      load()
    })()
  }, [load])
  const s = attStats(mine)
  const badges = attBadges(s)
  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow={t('أسرة آڤا مينا')} title={t('حضوري')} />
      <div className="stack gap12" style={{ paddingBottom: 90 }}>
        {note && <div className="card" style={{ padding: 12 }}><b>{note}</b></div>}
        {err && <p className="small muted">{err}</p>}
        {open.map((x) => <OpenCard key={x.event_id} s={x} onDone={load} />)}
        {!loading && !open.length && <p className="small muted" style={{ margin: 0 }}>{t('مفيش تسجيل حضور مفتوح دلوقتي. لما الأمين يفتحه هيظهر لك هنا.')}</p>}
        <div className="card stack gap8" style={{ padding: 14 }}>
          <div className="row between" style={{ alignItems: 'center' }}>
            <b>{t('نسبة حضورك')}</b>
            <b style={{ fontSize: 26 }}>{s.pct}%</b>
          </div>
          <div style={{ height: 8, borderRadius: 4, background: 'var(--line)', overflow: 'hidden' }}><div style={{ width: s.pct + '%', height: '100%', background: 'var(--gold)' }} /></div>
          <div className="row gap12 small">
            <span className="row gap4" style={{ alignItems: 'center', color: 'var(--ok, #1e8449)' }}><Icon name="check" size="sm" />{t('حضرت')} {s.pres}</span>
            <span className="row gap4" style={{ alignItems: 'center', color: '#c0392b' }}><Icon name="alert" size="sm" />{t('غبت')} {s.missed}</span>
            <span className="row gap4" style={{ alignItems: 'center' }}><Icon name="sparkle" size="sm" />{t('متتالي')} {s.streak}</span>
          </div>
          {!!s.missRun && s.missRun >= 2 && <div className="small muted">غبت آخر {s.missRun} مرات. وحشتنا، تعالى المرة الجاية 🤍</div>}
        </div>
        {!!badges.length && (
          <div className="card stack gap8" style={{ padding: 14 }}>
            <b>{t('شاراتك')}</b>
            <div className="row gap8" style={{ flexWrap: 'wrap' }}>
              {badges.map(([e, l, d]) => <span key={l} className="tag" title={d} style={{ fontSize: 14 }}>{e} {l}</span>)}
            </div>
          </div>
        )}
        <p className="eyebrow" style={{ margin: '4px 0 0' }}>{t('سجل الحضور')}</p>
        {!loading && !mine.length && <p className="small muted">لسه مفيش اجتماعات أو فعاليات متسجل لها حضور.</p>}
        {mine.map((r) => {
          const st = r.status === 'present' ? [t('حضرت'), 'var(--ok, #1e8449)'] : r.status === 'excused' ? [t('بعذر'), 'var(--muted)'] : r.event_date >= new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }) ? [t('لسه'), 'var(--muted)'] : [t('غبت'), '#c0392b']
          return (
            <div key={r.event_id} className="card row between" style={{ padding: 12, alignItems: 'center' }}>
              <div><b>{r.title}</b><div className="small muted">{KIND[r.kind] || 'فعالية'} · {fd(r.event_date)}</div></div>
              <span className="small" style={{ color: st[1], fontWeight: 700 }}>{st[0]}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
