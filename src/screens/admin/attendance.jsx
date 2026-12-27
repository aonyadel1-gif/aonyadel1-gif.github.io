import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import { supabase } from '../../lib/supabase.js'
import { useMembers } from './members.jsx'
import { Btn, Loading, waLink } from './kit.jsx'
import { cairoToday, attStats, attBadges, useAttendance, memberRows } from '../../lib/attendance.js'
import { useStore } from '../../lib/store.jsx'
import { NoAssignedNote, useStaffOnly } from '../../components/NoAssigned.jsx'
import { FT, isOn } from '../../lib/features.js'
import '../../styles/family4.css'

const KIND = { meeting: 'اجتماع', trip: 'رحلة', carnival: 'كرنفال', day: 'يوم أسرة', service: 'خدمة', other: 'فعالية' }
const fd = (d) => new Date(d + 'T12:00:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })
const Chips = ({ items, cur, onPick }) => (
  <div className="row gap8" style={{ flexWrap: 'wrap' }}>
    {items.map(([k, l]) => <button key={k} type="button" className={'chip' + (cur === k ? ' on' : '')} onClick={() => onPick(k)}>{l}</button>)}
  </div>
)

function QR({ ev, code }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    QRCode.toDataURL(`${location.origin}/?att=${ev.id}&c=${code || ''}`, { width: 360, margin: 1 }).then(setSrc)
  }, [ev.id, code])
  return src ? <img src={src} alt="QR الحضور" style={{ width: 220, height: 220, borderRadius: 12, background: '#fff', padding: 6 }} /> : null
}


// وضع الاجتماع: كود كبير للبروجيكتور + عدّاد حاضرين بيتحدث لوحده كل ١٠ ثواني
function MeetingMode({ ev, code, onClose }) {
  const [n, setN] = useState(0)
  const [err, setErr] = useState('')
  useEffect(() => {
    let alive = true
    const load = async () => {
      const r = await supabase.from('attendance').select('member_id', { count: 'exact', head: true }).eq('event_id', ev.id).eq('status', 'present')
      if (!alive) return
      if (r.error) setErr(r.error.message)
      else setN(r.count || 0)
    }
    load()
    const iv = setInterval(() => { if (document.visibilityState === 'visible') load() }, 10000)
    return () => { alive = false; clearInterval(iv) }
  }, [ev.id])
  return createPortal(
    <div className="mm-wrap" role="dialog" aria-label="وضع الاجتماع">
      <div className="mm-top">
        <b>{ev.title}</b>
        <button type="button" className="btn btn-soft btn-sm" onClick={onClose}>اقفل</button>
      </div>
      <div className="mm-code">
        <span className="small">كود الحضور — اكتبه في التطبيق</span>
        <b dir="ltr">{code || '—'}</b>
      </div>
      <div className="mm-count">
        <b>{n}</b>
        <span>حاضر دلوقتي</span>
      </div>
      <p className="mm-hint">{err || 'العدّاد بيتحدث لوحده كل ١٠ ثواني'}</p>
    </div>,
    document.querySelector('.shell') || document.body,
  )
}

function wrapT(ctx, text, maxW) {
  const words = text.split(' ')
  const lines = []
  let l = ''
  words.forEach((w) => { const n = l ? l + ' ' + w : w; if (ctx.measureText(n).width > maxW && l) { lines.push(l); l = w } else l = n })
  if (l) lines.push(l)
  return lines
}
async function posterBlob(ev, code, needCode) {
  const W = 1080, H = 1520
  const cv = document.createElement('canvas')
  cv.width = W; cv.height = H
  const x = cv.getContext('2d')
  x.fillStyle = '#14213d'; x.fillRect(0, 0, W, H)
  x.strokeStyle = '#c9a24b'; x.lineWidth = 8; x.strokeRect(36, 36, W - 72, H - 72)
  x.lineWidth = 2; x.strokeRect(56, 56, W - 112, H - 112)
  x.direction = 'rtl'; x.textAlign = 'center'
  x.fillStyle = '#c9a24b'; x.font = '700 44px Amiri, serif'
  x.fillText('أسرة آڤا مينا', W / 2, 150)
  x.fillStyle = '#fff'; x.font = '800 78px Amiri, serif'
  const lines = wrapT(x, ev.title, W - 220)
  lines.slice(0, 3).forEach((ln, i) => x.fillText(ln, W / 2, 270 + i * 96))
  const y0 = 270 + Math.min(lines.length, 3) * 96
  x.fillStyle = '#e8d9a8'; x.font = '600 46px Amiri, serif'
  x.fillText(new Date(ev.event_date + 'T12:00:00').toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), W / 2, y0 + 20)
  const qr = await QRCode.toDataURL(`${location.origin}/?att=${ev.id}&c=${needCode ? code || '' : ''}`, { width: 760, margin: 1 })
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = qr })
  const qy = y0 + 70
  x.fillStyle = '#fff'; x.fillRect((W - 800) / 2, qy, 800, 800)
  x.drawImage(im, (W - 760) / 2, qy + 20, 760, 760)
  x.fillStyle = '#c9a24b'; x.font = '800 64px Amiri, serif'
  x.fillText('امسح الكود لتسجيل حضورك', W / 2, qy + 800 + 105)
  x.fillStyle = '#e8d9a8'; x.font = '500 38px Amiri, serif'
  x.fillText('افتح كاميرا الموبايل ووجّهها على الكود', W / 2, qy + 800 + 200)
  return new Promise((res) => cv.toBlob(res, 'image/png'))
}

function EventPane({ ev, c, att, reload, all }) {
  const { S } = useStore()
  const [meet, setMeet] = useState(false)
  const [mins, setMins] = useState(30)
  const [needCode, setNeedCode] = useState(true)
  const [tab, setTab] = useState('abs')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [pv, setPv] = useState('')
  const staffOnly = useStaffOnly()
  const st = {}
  att.filter((a) => a.event_id === ev.id).forEach((a) => { st[a.member_id] = a })
  const isOpen = c?.is_open && new Date(c.open_until).getTime() > Date.now()
  const pres = all.filter((m) => st[m.id]?.status === 'present')
  const exc = all.filter((m) => st[m.id]?.status === 'excused')
  const abs = all.filter((m) => !['present', 'excused'].includes(st[m.id]?.status))
  const rate = all.length ? Math.round((pres.length / (all.length - exc.length || 1)) * 100) : 0
  async function setWin(open) {
    setBusy(true)
    const { error } = await supabase.rpc('att_set', { p_event: ev.id, p_open: open, p_minutes: mins, p_require_code: needCode })
    setBusy(false)
    if (error) return window.alert(error.message)
    reload()
  }
  async function mark(m, status) {
    const { data: u } = await supabase.auth.getUser()
    const { error } = await supabase.from('attendance').upsert({ event_id: ev.id, member_id: m.id, status, method: 'manual', marked_by: u?.user?.email || 'staff', at: new Date().toISOString() }, { onConflict: 'event_id,member_id' })
    if (error) return window.alert(error.message)
    reload()
  }
  async function markAll(list, status) {
    const { data: u } = await supabase.auth.getUser()
    const rows = list.map((m) => ({ event_id: ev.id, member_id: m.id, status, method: 'manual', marked_by: u?.user?.email || 'staff', at: new Date().toISOString() }))
    const { error } = await supabase.from('attendance').upsert(rows, { onConflict: 'event_id,member_id' })
    if (error) return window.alert(error.message)
    reload()
  }
  const list = (tab === 'pres' ? pres : tab === 'exc' ? exc : abs).filter((m) => !q.trim() || [m.full_name, m.phone].some((v) => (v || '').includes(q.trim())))
  async function savePoster() {
    let code = c?.code
    if (!c || !code) {
      const r = await supabase.rpc('att_set', { p_event: ev.id, p_open: false, p_minutes: 30, p_require_code: needCode })
      if (r.error) return window.alert(r.error.message)
      code = r.data
      await reload()
    }
    const b = await posterBlob(ev, code, c ? c.require_code : needCode)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(b)
    a.download = `qr-${ev.event_date}-${ev.title.replace(/\s+/g, '_')}.png`
    a.click()
    setPv(URL.createObjectURL(b))
  }
  const csv = () => {
    const rows = [['الاسم', 'الهاتف', 'الفرقة', 'الحالة']].concat(all.map((m) => [m.full_name, m.phone || '', m.year || '', st[m.id]?.status === 'present' ? 'حاضر' : st[m.id]?.status === 'excused' ? 'بعذر' : 'غائب']))
    const b = new Blob(['\ufeff' + rows.map((r) => r.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(b)
    a.download = `attendance-${ev.event_date}.csv`
    a.click()
  }
  const msg = (m) => `سلام ونعمة يا ${(m.full_name || '').split(' ')[0]} 🌿\nمشفناكش في ${ev.title}، وحشتنا! إن شاء الله نشوفك المرة الجاية، وطمنا عليك.`
  return (
    <div className="stack gap12">
      <div className="card stack gap8" style={{ padding: 12 }}>
        <div className="row between" style={{ alignItems: 'center' }}>
          <b>{ev.title}</b><span className="small muted">{KIND[ev.kind] || 'فعالية'} · {fd(ev.event_date)}</span>
        </div>
        {isOpen ? (
          <div className="stack gap8">
            <div className="small">🟢 التسجيل مفتوح لحد {new Date(c.open_until).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}</div>
            <div style={{ textAlign: 'center' }}><QR ev={ev} code={c.require_code ? c.code : ''} /><div className="small muted">امسح الكود بكاميرا الموبايل، وهيفتح التطبيق ويسجل حضورك</div></div>
            {c.require_code && c.code && (
              <div style={{ textAlign: 'center', padding: 10, borderRadius: 14, background: 'var(--gold-soft)' }}>
                <div className="small muted">أو اكتب الكود يدوي (اعرضه على الشاشة)</div>
                <div dir="ltr" style={{ fontSize: 44, fontWeight: 800, letterSpacing: 8 }}>{c.code}</div>
              </div>
            )}
            {isOn(S, FT.meet) && <Btn onClick={() => setMeet(true)}>🎥 وضع الاجتماع (كود كبير للبروجيكتور)</Btn>}
            <Btn kind="p" disabled={busy} onClick={() => setWin(false)}>قفل التسجيل</Btn>
          </div>
        ) : (
          <div className="stack gap8">
            <div className="small muted">{c ? '🔴 التسجيل مقفول' : 'لسه الحضور مش متفعّل لهذه الفعالية'}</div>
            <div className="row gap8" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <select className="input" style={{ width: 'auto', height: 40 }} value={mins} onChange={(e) => setMins(+e.target.value)}>
                {[10, 15, 30, 60, 120, 240].map((d) => <option key={d} value={d}>{d} دقيقة</option>)}
              </select>
              <label className="small row gap8" style={{ alignItems: 'center' }}><input type="checkbox" checked={needCode} onChange={(e) => setNeedCode(e.target.checked)} /> مطلوب كود حضور</label>
            </div>
            <Btn kind="p" disabled={busy} onClick={() => setWin(true)}>افتح تسجيل الحضور</Btn>
          </div>
        )}
        <Btn onClick={savePoster}>🖼️ حفظ صورة QR للاجتماع (للطباعة أو العرض)</Btn>
        {pv && <div className="stack gap8" style={{ alignItems: 'center' }}><img src={pv} alt="بوستر QR" style={{ width: '100%', maxWidth: 320, borderRadius: 12 }} /><Btn onClick={() => { const w = window.open(pv); w && setTimeout(() => w.print(), 400) }}>🖨️ طباعة</Btn></div>}
        {!!c && <div className="row between small"><b>حضر {pres.length} من {all.length}{exc.length ? ` (${exc.length} بعذر)` : ''}</b><b>{rate}%</b></div>}
        {meet && <MeetingMode ev={ev} code={c?.code} onClose={() => setMeet(false)} />}
      </div>
      {!!c && (
        <>
          <Chips cur={tab} onPick={setTab} items={[['abs', `الغايبين (${abs.length})`], ['pres', `الحاضرين (${pres.length})`], ['exc', `بعذر (${exc.length})`]]} />
          <input className="input" type="search" placeholder="ابحث بالاسم أو الرقم" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            {tab === 'abs' && !!abs.length && <Btn onClick={() => window.confirm(`تسجيل ${abs.length} كحاضرين؟`) && markAll(abs, 'present')}>تسجيل الكل حاضر</Btn>}
            <Btn onClick={csv}>تصدير Excel/CSV</Btn>
          </div>
          {!list.length && (staffOnly && !all.length ? <NoAssignedNote /> : <p className="small muted">لا أحد هنا.</p>)}
          {list.map((m, i) => (
            <div key={m.id} className="card stack gap8" style={{ padding: 10 }}>
              <div className="row gap8" style={{ alignItems: 'center' }}>
                <b style={{ minWidth: 26 }}>{i + 1}</b>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ overflowWrap: 'anywhere' }}>{m.full_name}</b>
                  <div className="small muted">{[m.year, st[m.id]?.method === 'code' ? 'بالكود' : st[m.id]?.method === 'self' ? 'بنفسه' : st[m.id]?.method === 'manual' ? 'يدوي' : ''].filter(Boolean).join(' · ')}</div>
                </div>
                {tab === 'abs' && m.phone ? <a className="btn btn-soft btn-sm" href={waLink(m.phone, msg(m))} target="_blank" rel="noopener noreferrer">💬</a> : null}
              </div>
              <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                {st[m.id]?.status !== 'present' && <Btn kind="p" onClick={() => mark(m, 'present')}>✅ حاضر</Btn>}
                {st[m.id]?.status !== 'excused' && <Btn onClick={() => mark(m, 'excused')}>🟡 بعذر</Btn>}
                {st[m.id] && st[m.id].status !== 'absent' && <Btn onClick={() => mark(m, 'absent')}>❌ غايب</Btn>}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

function Regulars({ all, events, cfg, att }) {
  const [min, setMin] = useState(80)
  const l = all.map((m) => ({ m, s: attStats(memberRows(events, cfg, att, m.id)) })).filter((x) => x.s.total >= 1)
  const good = l.filter((x) => x.s.pct >= min).sort((a, b) => b.s.pct - a.s.pct || b.s.pres - a.s.pres)
  return (
    <div className="stack gap8">
      <div className="row gap8" style={{ alignItems: 'center' }}>
        <span className="small">المواظبين (نسبة حضور من)</span>
        <select className="input" style={{ width: 'auto', height: 40 }} value={min} onChange={(e) => setMin(+e.target.value)}>{[60, 70, 80, 90, 100].map((d) => <option key={d} value={d}>{d}%</option>)}</select>
        <b className="small">{good.length}</b>
      </div>
      {!good.length && <p className="small muted">لسه مفيش بيانات كفاية.</p>}
      {good.map(({ m, s }, i) => (
        <div key={m.id} className="card row gap8" style={{ padding: 10, alignItems: 'center' }}>
          <b style={{ minWidth: 26 }}>{i + 1}</b>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b style={{ overflowWrap: 'anywhere' }}>{m.full_name}</b>
            <div className="small muted">{s.pct}% · حضر {s.pres} من {s.total} {attBadges(s).map((b) => b[0]).join(' ')}</div>
          </div>
          {m.phone ? <a className="btn btn-soft btn-sm" href={waLink(m.phone, `مبروك يا ${(m.full_name || '').split(' ')[0]} 🏅\nانت من المواظبين في أسرة آڤا مينا، نسبة حضورك ${s.pct}%. ربنا يباركك ويديك فرح الخدمة.`)} target="_blank" rel="noopener noreferrer">🏅 تهنئة</a> : null}
        </div>
      ))}
    </div>
  )
}

export function AttendanceTab() {
  const { all, loading: ml, error } = useMembers()
  const { events, cfg, att, loading, reload } = useAttendance()
  const [sel, setSel] = useState('')
  const [mode, setMode] = useState('ev')
  const [busy, setBusy] = useState(false)
  const today = cairoToday()
  const list = useMemo(() => events.filter((e) => cfg[e.id] || e.event_date >= new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10)).slice(0, 60), [events, cfg])
  const cur = events.find((e) => e.id === sel)
  async function quick() {
    setBusy(true)
    const r = await supabase.from('events').insert({ title: 'اجتماع ' + fd(today), kind: 'meeting', event_date: today }).select('id').single()
    if (r.error) { setBusy(false); return window.alert(r.error.message) }
    const x = await supabase.rpc('att_set', { p_event: r.data.id, p_open: true, p_minutes: 60, p_require_code: true })
    setBusy(false)
    if (x.error) return window.alert(x.error.message)
    await reload()
    setSel(r.data.id)
  }
  if (ml || loading || error) return <Loading loading={ml || loading} error={error} />
  return (
    <div className="stack gap12">
      <Chips cur={mode} onPick={setMode} items={[['ev', 'الفعاليات'], ['top', 'المواظبين 🏅']]} />
      {mode === 'top' ? <Regulars all={all} events={events} cfg={cfg} att={att} /> : (
        <>
          <Btn kind="p" disabled={busy} onClick={quick}>⚡ اجتماع النهاردة: افتح الحضور بكود</Btn>
          <select className="input" value={sel} onChange={(e) => setSel(e.target.value)}>
            <option value="">اختر اجتماع أو فعالية...</option>
            {list.map((e) => <option key={e.id} value={e.id}>{e.title} · {e.event_date}{cfg[e.id] ? ' ✅' : ''}</option>)}
          </select>
          {cur ? <EventPane key={cur.id} ev={cur} c={cfg[cur.id]} att={att} reload={reload} all={all} /> : <p className="small muted">اختر اجتماع أو فعالية عشان تفتح الحضور وتشوف الحاضرين والغايبين. الفعاليات الجديدة بتتضاف من تبويب "الفعاليات".</p>}
        </>
      )}
    </div>
  )
}
