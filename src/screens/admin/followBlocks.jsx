// ورقة الافتقاد الأسبوعي: بتتدمج جوه صفحة الافتقاد نفسها بدل ما تكون صفحة لوحدها.
// فيها: مين اتكلمنا معاه ومين لسه، تقرير الأسبوع لكل خادم، الغايبين ٣ مرات،
// وتعيين المخدومين للخدام (بالجملة) للأمين بس — كله بشكل كولاج ورقة وشريط لاصق.
import { useMemo, useState } from 'react'
import { Modal, Btn } from './kit.jsx'
import { assignTo, lastNotes, weeklyReport } from '../../lib/follow.js'
import { memberRows, attStats } from '../../lib/attendance.js'
import '../../styles/follow-sheet.css'

const WEEK = 7 * 864e5
const dayTxt = (t) => {
  if (!t) return 'لم يُفتقد بعد'
  const d = Math.floor((Date.now() - t) / 864e5)
  return d <= 0 ? 'النهاردة' : d === 1 ? 'من يوم' : d < 11 ? `من ${d} أيام` : `من ${d} يوم`
}

// تعيين المخدومين لخادم — نفس منطق الصفحة القديمة، جوه مودال ورقة
function AssignSheet({ members, st, staff, me, onDone, onClose }) {
  const [q, setQ] = useState('')
  const [only, setOnly] = useState('none')
  const [picked, setPicked] = useState({})
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const nameOf = (e) => staff.find((p) => String(p.email).toLowerCase() === String(e || '').toLowerCase())?.name || e || ''
  const rows = useMemo(() => {
    const s = q.trim()
    return members
      .filter((m) => {
        const a = String(st[m.id]?.assigned_email || '')
        if (only === 'none') return !a
        if (only === 'assigned') return !!a
        return true
      })
      .filter((m) => !s || [m.full_name, m.phone].some((v) => String(v || '').includes(s)))
      .sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || ''), 'ar'))
  }, [members, st, q, only])

  const chosen = Object.keys(picked).filter((k) => picked[k])
  const shown = rows.slice(0, 120)

  async function apply(email) {
    if (!chosen.length) return
    setBusy(true)
    setMsg('')
    const err = await assignTo(chosen, email, me)
    setBusy(false)
    if (err) return setMsg('ماحصلش: ' + err)
    setMsg(email ? `اتعيّن ${chosen.length} مخدوم لـ ${nameOf(email)} ✓` : `اتشال تعيين ${chosen.length} مخدوم ✓`)
    setPicked({})
    onDone && onDone()
  }

  return (
    <>
      <div className="stack gap8">
        <input className="input" type="search" placeholder="ابحث بالاسم أو الرقم" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <button type="button" className={'chip' + (only === 'none' ? ' on' : '')} onClick={() => setOnly('none')}>من غير خادم</button>
          <button type="button" className={'chip' + (only === 'all' ? ' on' : '')} onClick={() => setOnly('all')}>الكل</button>
          <button type="button" className={'chip' + (only === 'assigned' ? ' on' : '')} onClick={() => setOnly('assigned')}>متعيّنين</button>
        </div>
        <div className="fu-asg-list">
          {shown.map((m) => {
            const a = st[m.id]?.assigned_email
            return (
              <label key={m.id} className={'fu-asg-row' + (picked[m.id] ? ' on' : '')}>
                <input type="checkbox" checked={!!picked[m.id]} onChange={(e) => setPicked((p) => ({ ...p, [m.id]: e.target.checked }))} />
                <span className="fu-asg-nm">
                  <b>{m.full_name}</b>
                  <small>{[m.year, a ? nameOf(a) : 'من غير خادم'].filter(Boolean).join(' · ')}</small>
                </span>
              </label>
            )
          })}
          {!shown.length && <p className="small muted">مفيش نتائج.</p>}
          {rows.length > shown.length && <p className="small muted">وفيه {rows.length - shown.length} كمان — استخدم البحث.</p>}
        </div>
        <div className="row gap8" style={{ flexWrap: 'wrap', alignItems: 'center', borderTop: '2px dashed var(--c-edge, var(--line))', paddingTop: 10 }}>
          <select className="input" style={{ flex: 1, minWidth: 140, height: 42 }} value={target} onChange={(e) => setTarget(e.target.value)} aria-label="الخادم">
            <option value="">اختار الخادم…</option>
            {staff.map((p) => <option key={p.email} value={p.email}>{p.name}</option>)}
          </select>
          <Btn kind="p" disabled={busy || !chosen.length || !target} onClick={() => apply(target)}>{busy ? '...' : `عيّن المحدد (${chosen.length})`}</Btn>
          <Btn disabled={busy || !chosen.length} onClick={() => apply('')}>شيل التعيين</Btn>
        </div>
        {msg && <p className="small" role="status" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
        <div className="row between">
          <span className="small muted">المعروض {shown.length} من {rows.length}</span>
          <button type="button" className="btn btn-soft btn-sm" onClick={onClose}>تم</button>
        </div>
      </div>
    </>
  )
}

export function FollowSheet({ members = [], notes = [], st = {}, staff = [], me = '', amin = false, ad = null, missN = 3, onDone }) {
  const [openAsg, setOpenAsg] = useState(false)
  const [openRep, setOpenRep] = useState(true)
  const last = useMemo(() => lastNotes(notes), [notes])
  const from = Date.now() - WEEK
  const mine = amin ? members : members.filter((m) => String(st[m.id]?.assigned_email || '').toLowerCase() === me)
  const talked = mine.filter((m) => last[m.id] && new Date(last[m.id]).getTime() >= from)
  const left = mine.length - talked.length
  const pct = mine.length ? Math.round((talked.length / mine.length) * 100) : 0
  const rep = useMemo(() => weeklyReport({ members, notes, st, staff, days: 7 }), [members, notes, st, staff])
  const miss3 = useMemo(() => {
    if (!ad) return []
    return members
      .map((m) => ({ m, s: attStats(memberRows(ad.events, ad.cfg, ad.att, m.id)) }))
      .filter((x) => x.s.missRun >= missN)
      .sort((a, b) => b.s.missRun - a.s.missRun)
  }, [members, ad, missN])
  const perServant = useMemo(() => {
    const o = {}
    members.forEach((m) => {
      const e = String(st[m.id]?.assigned_email || '').toLowerCase()
      if (!e) return
      o[e] = (o[e] || 0) + 1
    })
    return Object.entries(o).sort((a, b) => b[1] - a[1])
  }, [members, st])
  const noServant = members.length - perServant.reduce((s, x) => s + x[1], 0)

  return (
    <>
      <section className="fu-sheet" aria-label="ورقة الافتقاد">
        <span className="fu-tape" aria-hidden="true" />
        <div className="row between" style={{ alignItems: 'baseline' }}>
          <b className="fu-h">📋 ورقة الافتقاد</b>
          <span className="small muted">{amin ? 'كل الأسرة' : 'مخدومينك'}</span>
        </div>
        <svg className="fu-wave" viewBox="0 0 160 10" aria-hidden="true" preserveAspectRatio="none">
          <path d="M2 6c14-5 26 4 40-1s26 5 40 0 26 4 36-1" />
        </svg>

        <div className="fu-stamps">
          <span className="fu-stamp ok">✅ اتكلم معاه {talked.length}</span>
          <span className="fu-stamp no">⬜ لسه {left}</span>
          <span className="fu-stamp">👥 {mine.length}</span>
        </div>
        <div className="fu-bar" aria-hidden="true"><i style={{ width: Math.max(2, pct) + '%' }} /></div>
        <p className="small" style={{ margin: '6px 0 0' }}>
          {left ? (amin ? `فاضل ${left} من الأسرة محتاجين افتقاد الأسبوع ده.` : `فاضل ${left} من مخدومينك محتاجين افتقاد الأسبوع ده.`) : 'كلكم اتكلمتوا معاهم الأسبوع ده ✓'}
        </p>

        <div className="row gap8" style={{ flexWrap: 'wrap', marginTop: 10 }}>
          <button type="button" className="fu-link" onClick={() => setOpenRep((v) => !v)}>
            {openRep ? 'اقفل التقرير' : '📊 تقرير الأسبوع'}
          </button>
          {amin && <button type="button" className="fu-link lime" onClick={() => setOpenAsg(true)}>🤝 عيّن مخدومين</button>}
          {!!miss3.length && <span className="fu-stamp no">🚪 غايبين {missN} مرات: {miss3.length}</span>}
        </div>

        {openRep && (
          <div className="fu-rep">
            {!rep.length && <p className="small muted" style={{ margin: 0 }}>لسه مفيش تعيينات، فمفيش تقرير.</p>}
            {(amin ? rep : rep.filter((r) => String(r.email || '').toLowerCase() === me)).map((r) => {
              const p = r.members.length ? Math.round((r.contacted.length / r.members.length) * 100) : 0
              return (
                <div key={r.email || 'none'} className="fu-rep-row">
                  <div className="row between" style={{ alignItems: 'baseline', gap: 8 }}>
                    <b className="small">{r.bare ? '⚠️ ' : '👤 '}{r.name}</b>
                    <span className="small muted">{r.contacted.length}/{r.members.length}</span>
                  </div>
                  <div className="fu-bar sm" aria-hidden="true"><i style={{ width: Math.max(2, p) + '%' }} /></div>
                  {!!r.missing.length && (
                    <p className="small" style={{ margin: '4px 0 0' }}>
                      محتاجين: {r.missing.slice(0, 4).map((x) => x.m.full_name).join('، ')}
                      {r.missing.length > 4 ? ` و${r.missing.length - 4} كمان` : ''}
                    </p>
                  )}
                  {!r.missing.length && <p className="small" style={{ margin: '4px 0 0', color: 'var(--gold-text)' }}>كله اتكلم معاه ✓</p>}
                </div>
              )
            })}
          </div>
        )}

        {amin && (
          <div className="fu-dist">
            <p className="small" style={{ margin: '0 0 4px' }}>التوزيع: {perServant.length ? perServant.map(([e, n]) => `${staff.find((p) => String(p.email).toLowerCase() === e)?.name || e} (${n})`).join(' · ') : 'لسه محدش متعيّن'}</p>
            <p className="small muted" style={{ margin: 0 }}>من غير خادم: {noServant}</p>
          </div>
        )}

        {!!miss3.length && (
          <div className="fu-miss">
            <p className="small" style={{ margin: '0 0 4px' }}><b>غايبين {missN} مرات ورا بعض</b></p>
            {miss3.slice(0, 6).map(({ m, s }) => (
              <p key={m.id} className="small" style={{ margin: '2px 0' }}>
                {m.full_name} — <span className="muted">{s.missRun} مرات · {dayTxt(last[m.id] ? new Date(last[m.id]).getTime() : null)}</span>
              </p>
            ))}
            {miss3.length > 6 && <p className="small muted" style={{ margin: '2px 0 0' }}>و{miss3.length - 6} كمان</p>}
          </div>
        )}
      </section>

      {openAsg && (
        <Modal title="🤝 تعيين المخدومين للخدام" onClose={() => setOpenAsg(false)}>
          <AssignSheet members={members} st={st} staff={staff} me={me} onDone={onDone} onClose={() => setOpenAsg(false)} />
        </Modal>
      )}
    </>
  )
}
