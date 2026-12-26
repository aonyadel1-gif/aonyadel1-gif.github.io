// تعيين الافتقاد: توزيع المخدومين على الخدام (فردي أو بالجملة)،
// تقرير الأسبوع (مين اتكلم معاه ومين لأ)، وقائمة الغايبين ٣ مرات ورا بعض.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAttendance, memberRows, attStats } from '../../lib/attendance.js'
import { useMembers, YEARS } from './members.jsx'
import { Btn, Tag } from './kit.jsx'
import { loadFollowState, loadStaff, assignTo, weeklyReport, lastNotes } from '../../lib/follow.js'
import { useStore } from '../../lib/store.jsx'

const dayMs = 864e5
const sinceTxt = (t) => {
  if (!t) return 'لم يُفتقد بعد'
  const d = Math.floor((Date.now() - t) / dayMs)
  return d <= 0 ? 'النهاردة' : d === 1 ? 'من يوم' : d < 11 ? `من ${d} أيام` : `من ${d} يوم`
}

export function AssignTab() {
  const { S } = useStore()
  const missN = Math.max(2, Number(S?.ft_miss_n) || 3)
  const { all, notes, reload } = useMembers()
  const ad = useAttendance()
  const [st, setSt] = useState({})
  const [staff, setStaff] = useState([])
  const [me, setMe] = useState('')
  const [q, setQ] = useState('')
  const [yr, setYr] = useState('')
  const [gen, setGen] = useState('')
  const [only, setOnly] = useState('all') // all | none | assigned
  const [picked, setPicked] = useState({})
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [view, setView] = useState('asg') // asg | rep | miss

  const load = useCallback(async () => {
    try {
      setSt(await loadFollowState())
    } catch {
      /* نسيب الحالة زي ما هي */
    }
    setStaff(await loadStaff())
    const u = await supabase.auth.getUser()
    setMe(String(u.data?.user?.email || '').toLowerCase())
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const servantName = (e) => staff.find((p) => String(p.email).toLowerCase() === String(e || '').toLowerCase())?.name || e || ''
  const last = useMemo(() => lastNotes(notes), [notes])
  const missRun = (id) => attStats(memberRows(ad.events, ad.cfg, ad.att, id)).missRun

  const rows = useMemo(() => {
    return all
      .filter((m) => (!yr || (m.year || '').trim() === yr) && (!gen || m.gender === gen))
      .filter((m) => {
        const a = String(st[m.id]?.assigned_email || '')
        if (only === 'none') return !a
        if (only === 'assigned') return !!a
        return true
      })
      .filter((m) => !q.trim() || [m.full_name, m.phone].some((v) => String(v || '').includes(q.trim())))
      .sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || ''), 'ar'))
  }, [all, yr, gen, only, st, q])

  const chosen = Object.keys(picked).filter((k) => picked[k])
  const allPicked = rows.length > 0 && rows.every((m) => picked[m.id])

  async function apply(email) {
    if (!chosen.length) return
    setBusy(true)
    setMsg('')
    const err = await assignTo(chosen, email, me)
    setBusy(false)
    if (err) return setMsg('ماحصلش: ' + err)
    setMsg(email ? `اتعيّن ${chosen.length} مخدوم لـ ${servantName(email)} ✓` : `اتشال تعيين ${chosen.length} مخدوم ✓`)
    setPicked({})
    await load()
  }

  // ملخص لكل خادم
  const perServant = useMemo(() => {
    const o = {}
    all.forEach((m) => {
      const e = String(st[m.id]?.assigned_email || '').toLowerCase()
      if (!e) return
      o[e] = (o[e] || 0) + 1
    })
    return Object.entries(o).sort((a, b) => b[1] - a[1])
  }, [all, st])

  const rep = useMemo(() => weeklyReport({ members: all, notes, st, staff, days: 7 }), [all, notes, st, staff])
  const miss3 = useMemo(
    () => all.map((m) => ({ m, s: attStats(memberRows(ad.events, ad.cfg, ad.att, m.id)) })).filter((x) => x.s.missRun >= missN).sort((a, b) => b.s.missRun - a.s.missRun),
    [all, ad.events, ad.cfg, ad.att],
  )

  return (
    <div className="stack gap12">
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        <button type="button" className={'chip' + (view === 'asg' ? ' on' : '')} onClick={() => setView('asg')}>🤝 التعيين</button>
        <button type="button" className={'chip' + (view === 'rep' ? ' on' : '')} onClick={() => setView('rep')}>📋 تقرير الأسبوع</button>
        <button type="button" className={'chip' + (view === 'miss' ? ' on' : '')} onClick={() => setView('miss')}>🚪 غايبين {missN} مرات ({miss3.length})</button>
      </div>

      {view === 'asg' && (
        <>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
            اختار المخدومين من القائمة، بعدين اختار الخادم واضغط «عيّن». الخادم بيشوف المخدومين بتوعه بس في صفحة الافتقاد.
          </p>
          <div className="card stack gap8" style={{ padding: 12 }}>
            <div className="row gap8" style={{ flexWrap: 'wrap' }}>
              <input className="input" style={{ flex: 1, minWidth: 140, height: 40 }} type="search" placeholder="ابحث بالاسم أو الرقم" value={q} onChange={(e) => setQ(e.target.value)} aria-label="بحث" />
              <select className="input" style={{ width: 'auto', height: 40 }} value={yr} onChange={(e) => setYr(e.target.value)} aria-label="الفرقة">
                <option value="">كل الفرق</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <select className="input" style={{ width: 'auto', height: 40 }} value={gen} onChange={(e) => setGen(e.target.value)} aria-label="النوع">
                <option value="">الكل</option>
                <option value="بنت">بنات</option>
                <option value="ولد">ولاد</option>
              </select>
            </div>
            <div className="row gap8" style={{ flexWrap: 'wrap' }}>
              <button type="button" className={'chip' + (only === 'all' ? ' on' : '')} onClick={() => setOnly('all')}>الكل ({all.length})</button>
              <button type="button" className={'chip' + (only === 'none' ? ' on' : '')} onClick={() => setOnly('none')}>من غير خادم</button>
              <button type="button" className={'chip' + (only === 'assigned' ? ' on' : '')} onClick={() => setOnly('assigned')}>متعيّنين</button>
              <button
                type="button"
                className="chip"
                onClick={() => {
                  if (allPicked) setPicked({})
                  else {
                    const o = {}
                    rows.forEach((m) => (o[m.id] = true))
                    setPicked(o)
                  }
                }}
              >
                {allPicked ? 'شيل التحديد' : `حدد المعروض (${rows.length})`}
              </button>
            </div>

            <div className="asg-pick">
              {rows.map((m) => {
                const a = st[m.id]?.assigned_email
                return (
                  <label key={m.id} className={'asg-row' + (picked[m.id] ? ' on' : '')}>
                    <input type="checkbox" checked={!!picked[m.id]} onChange={(e) => setPicked((p) => ({ ...p, [m.id]: e.target.checked }))} />
                    <span className="asg-nm">
                      <b>{m.full_name}</b>
                      <small>{[m.year, m.gender, a ? servantName(a) : 'من غير خادم'].filter(Boolean).join(' · ')}</small>
                    </span>
                    {last[m.id] ? <Tag>{sinceTxt(last[m.id])}</Tag> : <Tag tone="bad">لم يُفتقد</Tag>}
                  </label>
                )
              })}
              {!rows.length && <p className="small muted">مفيش نتائج.</p>}
            </div>

            <div className="row gap8" style={{ flexWrap: 'wrap', alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: 10 }}>
              <select className="input" style={{ flex: 1, minWidth: 150, height: 42 }} value={target} onChange={(e) => setTarget(e.target.value)} aria-label="الخادم">
                <option value="">اختار الخادم…</option>
                {staff.map((p) => (
                  <option key={p.email} value={p.email}>{p.name}</option>
                ))}
              </select>
              <Btn kind="p" disabled={busy || !chosen.length || !target} onClick={() => apply(target)}>
                {busy ? '...' : `عيّن المحدد (${chosen.length})`}
              </Btn>
              <Btn disabled={busy || !chosen.length} onClick={() => apply('')}>شيل التعيين</Btn>
            </div>
            {msg && <p className="small" role="status" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
          </div>

          <div className="card stack gap8" style={{ padding: 12 }}>
            <b>التوزيع الحالي</b>
            {!perServant.length && <p className="small muted">لسه محدش متعيّن.</p>}
            {perServant.map(([e, n]) => (
              <div key={e} className="row between small">
                <span>👤 {servantName(e)}</span>
                <b>{n} مخدوم</b>
              </div>
            ))}
            <p className="small muted" style={{ margin: 0 }}>من غير خادم: {all.length - perServant.reduce((s, x) => s + x[1], 0)}</p>
          </div>
        </>
      )}

      {view === 'rep' && (
        <>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
            آخر ٧ أيام: كل خادم وكم واحد من مخدومينه اتكلم معاه فعلاً (فيه ملاحظة افتقاد)، ومين لسه محتاج.
          </p>
          {!rep.length && <p className="small muted">لسه مفيش تعيينات، فمفيش تقرير.</p>}
          {rep.map((r) => (
            <section key={r.email || 'none'} className="card stack gap8" style={{ padding: 12 }}>
              <div className="row between" style={{ alignItems: 'center' }}>
                <b>{r.bare ? '⚠️ ' : '👤 '}{r.name}</b>
                <Tag tone={r.missing.length ? 'bad' : 'ok'}>{r.contacted.length}/{r.members.length} اتكلم معاهم</Tag>
              </div>
              {!!r.missing.length && (
                <div className="stack gap8">
                  <p className="small" style={{ margin: 0 }}>محتاجين افتقاد ({r.missing.length}):</p>
                  {r.missing.slice(0, 12).map((x) => (
                    <div key={x.m.id} className="row between small">
                      <span>{x.m.full_name}</span>
                      <span className="muted">{sinceTxt(x.at)}</span>
                    </div>
                  ))}
                  {r.missing.length > 12 && <p className="small muted" style={{ margin: 0 }}>و{r.missing.length - 12} كمان…</p>}
                </div>
              )}
              {!r.missing.length && <p className="small" style={{ margin: 0, color: 'var(--gold-text)' }}>كله اتكلم معاه الأسبوع ده ✓</p>}
            </section>
          ))}
        </>
      )}

      {view === 'miss' && (
        <>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
            غابوا {missN} اجتماعات ورا بعض أو أكتر. الخادم المسؤول هو اللي بيتابعهم.
          </p>
          {!miss3.length && <p className="small muted">مفيش حد غايب {missN} مرات ورا بعض.</p>}
          {miss3.map(({ m, s }) => (
            <div key={m.id} className="card row between" style={{ padding: 12, alignItems: 'center' }}>
              <div style={{ minWidth: 0 }}>
                <b>{m.full_name}</b>
                <div className="small muted">{[m.year, st[m.id]?.assigned_email ? servantName(st[m.id].assigned_email) : 'من غير خادم'].filter(Boolean).join(' · ')}</div>
              </div>
              <Tag tone="bad">{s.missRun} مرات ورا بعض</Tag>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
