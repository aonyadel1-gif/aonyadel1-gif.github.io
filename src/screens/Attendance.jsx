import { Cd } from '../components/Countdown.jsx'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { Head } from './Main.jsx'
import { attStats, attBadges, attRank, monthRows, fullAttendance, cairoToday } from '../lib/attendance.js'
import { useStore } from '../lib/store.jsx'
import { useMe } from '../lib/member.js'
import MemberPage from '../components/MemberPage.jsx'

const KIND = { meeting: 'اجتماع', trip: 'رحلة', carnival: 'كرنفال', day: 'يوم أسرة', service: 'خدمة', other: 'فعالية' }
// التاريخ ممكن يجي 'YYYY-MM-DD' أو تايم ستامب كامل، ولو ضفنا 'T12:00:00' على التاني
// النتيجة تبقى Invalid Date (اللي كانت بتظهر في سجل الحضور).
const fd = (d) => {
  if (!d) return ''
  const day = String(d).slice(0, 10)
  const dt = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(day + 'T12:00:00') : new Date(d)
  return Number.isNaN(dt.getTime()) ? '' : dt.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })
}
const MONTH = (d) => {
  const day = String(d || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return ''
  return new Date(day + 'T12:00:00').toLocaleDateString('ar-EG', { month: 'long' })
}

// حلقة النسبة: قوس مرسوم بإيد (خط متقطع) + الرقم في النص
function Ring({ pct = 0, label = '%' }) {
  const R = 46
  const C = 2 * Math.PI * R
  const on = Math.max(0, Math.min(100, Number(pct) || 0))
  return (
    <svg className="att-ring" viewBox="0 0 120 120" role="img" aria-label={`${on}%`}>
      <circle cx="60" cy="60" r={R} className="att-ring-track" />
      <circle
        cx="60"
        cy="60"
        r={R}
        className="att-ring-val"
        strokeDasharray={`${(C * on) / 100} ${C}`}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="58" className="att-ring-num" textAnchor="middle">{on}</text>
      <text x="60" y="78" className="att-ring-pct" textAnchor="middle">{label}</text>
    </svg>
  )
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
  return (
    <div className="att-open">
      <span className="att-tape" aria-hidden="true" />
      <div className="row between" style={{ alignItems: 'baseline', gap: 8 }}>
        <b className="att-open-t">{s.title}</b>
        <span className="small muted">{KIND[s.kind] || 'فعالية'}</span>
      </div>
      <p className="small" style={{ margin: '2px 0 0' }}>
        <Cd to={s.open_until} k="attendance" pre="يقفل بعد" />
      </p>
      {s.status === 'present' ? (
        <p className="att-stamp present" style={{ marginTop: 8 }}>✅ تم تسجيل حضورك</p>
      ) : (
        <>
          {s.require_code && (
            <input
              className="input att-code"
              inputMode="numeric"
              dir="ltr"
              placeholder="كود الحضور اللي على الشاشة"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
            />
          )}
          <button type="button" className="btn btn-p att-big-btn" disabled={busy || (s.require_code && code.length < 5)} onClick={go}>
            أنا حاضر ✋
          </button>
          {err && <p className="small" style={{ color: 'var(--danger)', margin: '6px 0 0' }}>{err}</p>}
        </>
      )}
    </div>
  )
}

// الخادم: غايبين الاجتماع + تسجيل حضور بالنيابة
function StaffBlock({ target }) {
  const { t } = useStore()
  const [all, setAll] = useState([])
  const [assign, setAssign] = useState({})
  const [amin, setAmin] = useState(null)
  const [meEmail, setMeEmail] = useState('')
  const [ready, setReady] = useState(false)
  const [st, setSt] = useState({})
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [page, setPage] = useState('')
  const evId = target?.event_id || target?.id

  const load = useCallback(async () => {
    const u = await supabase.auth.getUser()
    const email = String(u.data?.user?.email || '').toLowerCase()
    setMeEmail(email)
    const am = await supabase.rpc('is_amin')
    setAmin(am.data === true)
    const fs = await supabase.from('follow_state').select('member_id,assigned_email')
    const o = {}
    ;(fs.data || []).forEach((x) => { o[x.member_id] = String(x.assigned_email || '').toLowerCase() })
    setAssign(o)
    const m = await supabase.from('members').select('id,full_name').order('full_name').limit(2000)
    setAll(m.data || [])
    if (evId) {
      const a = await supabase.from('attendance').select('member_id,status').eq('event_id', evId)
      const p = {}
      ;(a.data || []).forEach((r) => { p[r.member_id] = r.status })
      setSt(p)
    }
    setReady(true)
  }, [evId])

  useEffect(() => { load() }, [load])

  // نطاق الخادم: الأعضاء المعيّنين له بس. الأمين بيشوف الكل.
  const scope = useMemo(() => (amin ? all : all.filter((m) => assign[m.id] && assign[m.id] === meEmail)), [all, assign, amin, meEmail])
  const present = scope.filter((m) => st[m.id] === 'present').length
  const excused = scope.filter((m) => st[m.id] === 'excused').length
  const rate = scope.length - excused > 0 ? Math.round((present / (scope.length - excused)) * 100) : 0
  const absent = useMemo(() => {
    const s = q.trim()
    return scope.filter((m) => !['present', 'excused'].includes(st[m.id]) && (!s || String(m.full_name || '').includes(s)))
  }, [scope, st, q])

  async function mark(m) {
    setBusy(m.id)
    setMsg('')
    const { data: u } = await supabase.auth.getUser()
    const { error } = await supabase
      .from('attendance')
      .upsert(
        { event_id: evId, member_id: m.id, status: 'present', method: 'manual', marked_by: u?.user?.email || 'staff', at: new Date().toISOString() },
        { onConflict: 'event_id,member_id' },
      )
    setBusy('')
    if (error) return setMsg(error.message)
    setSt((prev) => ({ ...prev, [m.id]: 'present' }))
    setMsg(`تم تسجيل ${String(m.full_name || '').split(' ').slice(0, 2).join(' ')} ✓`)
  }

  if (!ready) {
    return (
      <div className="att-card">
        <b className="att-h">👥 {t('غايبين الاجتماع')}</b>
        <p className="small muted" style={{ margin: '6px 0 0' }}>{t('بيحمّل…')}</p>
      </div>
    )
  }

  if (!amin && !scope.length) {
    return (
      <div className="att-card">
        <b className="att-h">👥 {t('غايبين الاجتماع')}</b>
        <p className="small" style={{ margin: '6px 0 0', lineHeight: 1.8 }}>
          {t('الأمين لسه معيّنكش مخدومين. لما يعيّن لك أعضاء في الافتقاد هتشوفهم هنا وتعرف مين غاب.')}
        </p>
      </div>
    )
  }

  if (!target) {
    return (
      <div className="att-card">
        <b className="att-h">👥 {t('غايبين الاجتماع')}</b>
        <p className="small muted" style={{ margin: '6px 0 0' }}>{t('مفيش اجتماع متتبع النهاردة. لما تفتح الحضور هيظهر الغايبين هنا.')}</p>
      </div>
    )
  }

  return (
    <div className="att-card">
      <div className="row between" style={{ alignItems: 'baseline', gap: 8 }}>
        <b className="att-h">👥 {t('غايبين الاجتماع')}</b>
        <span className="small muted">{absent.length} {t('غايب')}</span>
      </div>
      <p className="small" style={{ margin: '2px 0 8px' }}>
        {target.title}{target.event_date ? ` · ${fd(target.event_date)}` : ''}
        {!amin ? ` · ${t('مخدومينك')} (${scope.length})` : ''}
      </p>
      <div className="att-group">
        <span className="att-stamp present">{t('حضر')} {present}</span>
        <span className="att-stamp absent">{t('غاب')} {scope.length - present - excused}</span>
        <span className="att-stamp soon">{amin ? t('حضور الأسرة') : t('حضور مجموعتك')} {rate}%</span>
      </div>
      <input className="input att-search" placeholder={t('دوّر على اسم')} value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <p className="small" style={{ color: 'var(--ok)', margin: '6px 0' }}>{msg}</p>}
      {!absent.length && <p className="small muted" style={{ margin: '8px 0 0' }}>{t('كل الأعضاء محسوبين حاضرين أو بعذر 👌')}</p>}
      <ul className="att-abs">
        {absent.slice(0, 40).map((m) => (
          <li key={m.id} className="att-abs-row">
            <button type="button" className="att-abs-n" onClick={() => setPage(m.id)} style={{ border: 0, background: 'none', padding: 0, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer' }}>{m.full_name}</button>
            <button type="button" className="att-mark" disabled={busy === m.id} onClick={() => mark(m)}>
              {busy === m.id ? '…' : t('حضر')}
            </button>
          </li>
        ))}
      </ul>
      {absent.length > 40 && <p className="small muted" style={{ margin: '6px 0 0' }}>{t('وفيه')} {absent.length - 40} {t('كمان — استخدم البحث')}</p>}
      {!!page && <MemberPage memberId={page} onClose={() => setPage('')} />}
    </div>
  )
}

export default function Attendance({ onBack }) {
  const { t, isAdmin } = useStore()
  const { me } = useMe()
  const [open, setOpen] = useState([])
  const [mine, setMine] = useState([])
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [rank, setRank] = useState(null)
  const [target, setTarget] = useState(null)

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

  // ترتيب العضو في الحضور (بيظهر بس لو الصلاحية بتسمح نقرا حضور الأسرة)
  useEffect(() => {
    let alive = true
    attRank(me?.id).then((r) => { if (alive) setRank(r) })
    return () => { alive = false }
  }, [me?.id, mine.length])

  // الخادم: اجتماع الغايبين = المفتوح دلوقتي، أو آخر اجتماع متتبع
  useEffect(() => {
    if (!isAdmin) return
    if (open.length) return setTarget(open[0])
    let alive = true
    ;(async () => {
      const c = await supabase.from('attendance_cfg').select('event_id')
      const ids = (c.data || []).map((x) => x.event_id)
      if (!ids.length || !alive) return
      const e = await supabase
        .from('events')
        .select('id,title,kind,event_date')
        .in('id', ids)
        .lte('event_date', cairoToday())
        .order('event_date', { ascending: false })
        .limit(1)
      if (alive) setTarget((e.data || [])[0] || null)
    })()
    return () => { alive = false }
  }, [isAdmin, open])

  const s = attStats(mine)
  const badges = attBadges(s)
  const full = fullAttendance(s)
  const month = monthRows(mine)

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow={t('أسرة آڤا مينا')} title={t('حضوري')} />
      <div className="stack gap12" style={{ paddingBottom: 90 }}>
        {note && <div className="att-card"><b>{note}</b></div>}
        {err && <p className="small muted">{err}</p>}

        {open.map((x) => <OpenCard key={x.event_id} s={x} onDone={load} />)}
        {!loading && !open.length && (
          <p className="small muted" style={{ margin: 0 }}>{t('مفيش تسجيل حضور مفتوح دلوقتي. لما الأمين يفتحه هيظهر لك هنا.')}</p>
        )}

        <div className="att-hero">
          <span className="att-tape" aria-hidden="true" />
          <Ring pct={s.pct} />
          <div className="att-hero-side">
            <b className="att-hero-h">{t('نسبة حضورك')}</b>
            <div className="att-bar" aria-hidden="true"><i style={{ width: Math.max(2, s.pct) + '%' }} /></div>
            <p className="att-hero-line">
              <span className="att-dot ok" /> {t('حضرت')} <b>{s.pres}</b>
              <span className="att-dot bad" /> {t('غبت')} <b>{s.missed}</b>
            </p>
            <p className="att-hero-line">
              <span className="att-dot fire" /> {t('متتالي')} <b>{s.streak}</b>
              {rank ? <> · {t('ترتيبك')} <b>#{rank.rank}</b> {t('من')} {rank.total}</> : null}
            </p>
            {full && <span className="att-full">🏅 {t('حضور كامل')}</span>}
          </div>
        </div>

        {!!s.missRun && s.missRun >= 2 && (
          <div className="att-note">غبت آخر {s.missRun} مرات. وحشتنا، تعالى المرة الجاية 🤍</div>
        )}

        {!!badges.length && (
          <div className="att-card">
            <b className="att-h">{t('شاراتك')}</b>
            <div className="row gap8" style={{ flexWrap: 'wrap', marginTop: 8 }}>
              {badges.map(([e, l, d]) => <span key={l} className="att-badge" title={d}>{e} {l}</span>)}
            </div>
          </div>
        )}

        {isAdmin && <StaffBlock target={target} />}

        <div className="att-card">
          <div className="row between" style={{ alignItems: 'baseline' }}>
            <b className="att-h">{t('سجل الشهر')}</b>
            <span className="small muted">{MONTH(cairoToday())}</span>
          </div>
          {!month.length && <p className="small muted" style={{ margin: '8px 0 0' }}>{t('مفيش اجتماعات متسجلة الشهر ده لسه.')}</p>}
          <ul className="att-log">
            {month.map((r) => {
              const ok = r.status === 'present'
              const ex = r.status === 'excused'
              return (
                <li key={r.event_id} className="att-log-row">
                  <span className="att-log-d">{fd(r.event_date)}</span>
                  <span className="att-log-t">{r.title}</span>
                  <span className={'att-stamp ' + (ok ? 'present' : ex ? 'excused' : 'absent')}>
                    {ok ? t('حضرت') : ex ? t('بعذر') : t('غبت')}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>

        <p className="eyebrow" style={{ margin: '4px 0 0' }}>{t('كل السجل')}</p>
        {!loading && !mine.length && <p className="small muted">لسه مفيش اجتماعات أو فعاليات متسجل لها حضور.</p>}
        {mine.map((r) => {
          const stt = r.status === 'present' ? [t('حضرت'), 'present'] : r.status === 'excused' ? [t('بعذر'), 'excused'] : r.event_date >= cairoToday() ? [t('لسه'), 'soon'] : [t('غبت'), 'absent']
          return (
            <div key={r.event_id} className="att-card att-hist">
              <div>
                <b>{r.title}</b>
                <div className="small muted">{KIND[r.kind] || 'فعالية'} · {fd(r.event_date)}</div>
              </div>
              <span className={'att-stamp ' + stt[1]}>{stt[0]}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
