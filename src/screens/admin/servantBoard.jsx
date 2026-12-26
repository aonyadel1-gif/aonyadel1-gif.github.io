// صفحة «أشطر خادم»: بنود النقاط (اسم + وزن + مصدر + تشغيل/إيقاف + حذف + إضافة بند)،
// اختيار الشهر، نقاط يدوية للأمين، والترتيب النهائي بالتفصيل لكل بند.
// كل الحساب على الجهاز من جداول موجودة (members / follow_state / notes / attendance /
// servant_tasks / training_items) — مفيش أي تغيير في قاعدة البيانات.
// التسليمات (تاسكات/تدريب) محتاجة صلاحية قراءة، ولو مش مفتوحة البند بيقول «مش متاح» وبيتجاهله في الحساب.
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAttendance } from '../../lib/attendance.js'
import { SRCS, DEFAULT_ITEMS, ITEMS_KEY, MANUAL_KEY, readItems, readManual, scoreItems, loadScoreData, monthList, monthLabel, normItem } from '../../lib/scoreItems.js'
import { makePraiseCard } from '../../lib/monthReport.js'
import { shareImage } from '../../lib/shareImage.js'
import { FT, isOn } from '../../lib/features.js'
import { useSettings } from './tabs3.jsx'
import { Toggle } from './features.jsx'
import '../../styles/family4.css'

const todayMonth = () => monthList(1)[0]

export function ServantBoard() {
  const { S, save } = useSettings()
  const ad = useAttendance()
  const [d, setD] = useState(null)
  const [month, setMonth] = useState(todayMonth)
  const [items, setItems] = useState(null)
  const [man, setMan] = useState({})
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [why, setWhy] = useState('')

  useEffect(() => {
    let alive = true
    loadScoreData(supabase).then((x) => {
      if (alive) setD(x)
    })
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => {
    if (!items) setItems(readItems(S))
  }, [S, items])
  useEffect(() => {
    setMan(readManual(S)?.[month] || {})
  }, [S, month])

  const res = useMemo(() => {
    if (!d) return null
    return scoreItems({
      items: items || DEFAULT_ITEMS,
      manual: { ...readManual(S), [month]: man },
      month,
      members: d.members,
      st: d.st,
      notes: d.notes,
      ad,
      staff: d.staff,
      tasks: d.tasks,
      trainItems: d.trainItems,
      subs: d.subs,
      train: d.train,
      avail: d.avail,
    })
  }, [d, ad, items, man, month, S])

  const on = isOn(S, FT.top)
  const rows = res?.rows || []
  const first = rows[0]
  const manualItems = (items || []).filter((i) => i.on && i.src === 'manual' && Number(i.weight) > 0)

  const setItem = (id, patch) => setItems((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const addItem = () =>
    setItems((p) => [
      ...p,
      normItem({ id: 'it' + Date.now().toString(36), name: 'بند جديد', src: 'manual', weight: 10, on: true }),
    ])
  const delItem = (id) => setItems((p) => p.filter((x) => x.id !== id))

  async function saveItems() {
    setBusy('items')
    setMsg('')
    try {
      await save([{ key: ITEMS_KEY, value: JSON.stringify(items) }])
      setMsg('اتحفظت البنود ✓')
      setTimeout(() => setMsg(''), 1800)
    } catch (e) {
      setMsg(e.message || 'تعذر الحفظ')
    }
    setBusy('')
  }

  async function saveMan() {
    setBusy('man')
    setMsg('')
    try {
      const all = { ...readManual(S), [month]: man }
      await save([{ key: MANUAL_KEY, value: JSON.stringify(all) }])
      setMsg('اتحفظت النقاط اليدوية ✓')
      setTimeout(() => setMsg(''), 1800)
    } catch (e) {
      setMsg(e.message || 'تعذر الحفظ')
    }
    setBusy('')
  }

  async function sharePraise() {
    if (!first) return
    setBusy('praise')
    setWhy('')
    try {
      const blob = await makePraiseCard({
        name: first.name,
        month: monthLabel(month),
        score: first.score,
        fuPct: first.src.fu,
        attPct: first.src.att,
        taskPct: first.src.task,
        family: 'أسرة آڤا مينا',
        date: new Date().toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }),
      })
      const r = await shareImage(blob, 'khadem-elshahr.png', `⭐ خادم الشهر: ${first.name} — ${first.score} من 100`)
      setWhy(r === 'shared' ? 'اتفتحت المشاركة ✓' : r === 'saved' ? 'الصورة اتحفظت ✓' : 'تعذر توليد الصورة')
    } catch {
      setWhy('تعذر توليد الصورة')
    }
    setBusy('')
  }

  if (!on) return <p className="small muted">«أشطر خادم» مقفولة. شغّلها من «مميزات الأسرة».</p>
  if (!d || !items || !res) return <p className="small muted">بيحمّل…</p>

  return (
    <div className="stack gap12">
      <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <label className="small" htmlFor="score-month">شهر النقاط</label>
        <select id="score-month" className="input" style={{ width: 'auto', minWidth: 160 }} value={month} onChange={(e) => setMonth(e.target.value)}>
          {monthList().map((m) => (
            <option key={m} value={m}>{monthLabel(m)}</option>
          ))}
        </select>
      </div>

      <section className="sb-hero" aria-label="أشطر خادم">
        <span className="sb-tape" aria-hidden="true" />
        <div className="row between" style={{ alignItems: 'baseline' }}>
          <b className="sb-h">⭐ أشطر خادم</b>
          <span className="small muted">{monthLabel(month)}</span>
        </div>
        {first && !first.bare ? (
          <>
            <div className="sb-first">
              <span className="sb-star" aria-hidden="true">⭐</span>
              <div style={{ minWidth: 0 }}>
                <div className="sb-first-n">{first.name}</div>
                <div className="sb-first-s">
                  {first.parts.filter((p) => p.pct != null).map((p) => `${p.name} ${p.pct}%`).join(' · ')}
                </div>
              </div>
              <b className="sb-score">{first.score}</b>
            </div>
            <button type="button" className="nd-btn" disabled={busy === 'praise'} onClick={sharePraise}>
              🖼️ صورة تقدير جاهزة للشير
            </button>
            {why && <p className="small" style={{ margin: '6px 0 0' }}>{why}</p>}
          </>
        ) : (
          <p className="small muted" style={{ margin: '8px 0 0' }}>مفيش داتا كفاية الشهر ده. عيّن مخدومين للخدامين من صفحة الافتقاد.</p>
        )}
      </section>

      <section className="card stack gap8" style={{ padding: 12 }}>
        <div className="row between" style={{ alignItems: 'baseline' }}>
          <b className="small">🧮 بنود النقاط</b>
          <span className="small muted">الوزن ٠ = مقفول</span>
        </div>
        {items.map((it) => (
          <div key={it.id} className="sb-item">
            <div className="sb-item-top">
              <input
                className="input sb-item-name"
                value={it.name}
                aria-label="اسم البند"
                onChange={(e) => setItem(it.id, { name: e.target.value })}
              />
              <Toggle on={it.on} label={'تشغيل ' + it.name} onChange={(v) => setItem(it.id, { on: v })} />
            </div>
            <div className="sb-item-row">
              <select className="input" value={it.src} aria-label="مصدر البند" onChange={(e) => setItem(it.id, { src: e.target.value })}>
                {SRCS.map(([k, l]) => (
                  <option key={k} value={k}>{l}</option>
                ))}
              </select>
              <input
                className="input sb-item-w"
                type="number"
                min={0}
                max={100}
                value={it.weight}
                aria-label="وزن البند"
                onChange={(e) => setItem(it.id, { weight: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
              />
              <button type="button" className="fu-tap off" onClick={() => delItem(it.id)} aria-label={'حذف ' + it.name}>
                🗑
              </button>
            </div>
          </div>
        ))}
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-soft btn-sm" onClick={addItem}>＋ أضف بند</button>
          <button type="button" className="btn btn-p btn-sm" disabled={busy === 'items'} onClick={saveItems}>احفظ البنود</button>
          <button
            type="button"
            className={'chip' + (isOn(S, 'ft_top_show', false) ? ' on' : '')}
            onClick={async () => {
              try {
                await save([{ key: 'ft_top_show', value: isOn(S, 'ft_top_show', false) ? '0' : '1' }])
              } catch (e) {
                setMsg(e.message || 'تعذر الحفظ')
              }
            }}
          >
            {isOn(S, 'ft_top_show', false) ? '👁️ الترتيب ظاهر للخدامين' : '🙈 الترتيب للأمين بس'}
          </button>
        </div>
        {msg && <p className="small" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
        {(!d.avail.task || !d.avail.train) && (
          <p className="small muted" style={{ margin: 0 }}>
            {!d.avail.task ? 'التاسكات' : ''}
            {!d.avail.task && !d.avail.train ? ' و' : ''}
            {!d.avail.train ? 'التدريب' : ''}: مش قادرين نقرا تسليمات الخدامين من غير صلاحية إضافية، فالبند ده بيتجاهله الحساب لحد ما تتفتح.
          </p>
        )}
      </section>

      {!!manualItems.length && (
        <section className="card stack gap8" style={{ padding: 12 }}>
          <b className="small">✍️ نقاط يدوية — {monthLabel(month)}</b>
          <p className="small muted" style={{ margin: 0 }}>من ٠ لـ ١٠٠ لكل خادم في كل بند، وبتتحسب بالوزن اللي فوق.</p>
          {manualItems.map((it) => (
            <div key={it.id} className="sb-man">
              <b className="small">{it.name}</b>
              {rows.map((r) => (
                <label key={r.email} className="sb-man-row">
                  <span>{r.name}</span>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={100}
                    value={Number(man?.[it.id]?.[r.email]) || 0}
                    aria-label={`${it.name} — ${r.name}`}
                    onChange={(e) => {
                      const v = Math.max(0, Math.min(100, Number(e.target.value) || 0))
                      setMan((p) => ({ ...p, [it.id]: { ...(p?.[it.id] || {}), [r.email]: v } }))
                    }}
                  />
                </label>
              ))}
            </div>
          ))}
          <button type="button" className="btn btn-p btn-sm" disabled={busy === 'man'} onClick={saveMan}>احفظ النقاط اليدوية</button>
        </section>
      )}

      <div className="stack gap8">
        <b className="small">الترتيب ({rows.length} خادم) — {monthLabel(month)}</b>
        {rows.map((r, i) => (
          <div key={r.email} className={'sb-row' + (i === 0 && !r.bare ? ' top' : '')}>
            <span className="sb-rank" aria-hidden="true">{i === 0 && !r.bare ? '⭐' : i + 1}</span>
            <div style={{ minWidth: 0 }}>
              <div className="sb-nm">
                {r.name}
                {r.bare ? ' · من غير مخدومين' : ''}
              </div>
              <div className="sb-sub">
                {r.members ? `${r.contacted}/${r.members} افتقاد` : 'مفيش تعيين'}
                {r.total ? ` · حضور ${r.src.att}%` : ''}
              </div>
              <div className="sb-bars">
                {r.parts.map((p) => (
                  <div key={p.id} className="sb-bar-row">
                    <span>{p.name}</span>
                    <span className="sb-mini" aria-hidden="true">
                      <i style={{ width: Math.max(2, p.pct == null ? 0 : p.pct) + '%' }} />
                    </span>
                    <span>{p.pct == null ? '—' : p.pct + '%'}</span>
                  </div>
                ))}
              </div>
              <div className="sb-why">
                {r.parts
                  .map((p) => (p.pct == null ? `${p.name}: ${p.why}` : `${p.name} ${p.pct}% × ${p.weight} = ${p.pts}`))
                  .join(' · ')}
                {` · المجموع ${r.score} من 100`}
              </div>
            </div>
            <b className="sb-score">{r.score}</b>
          </div>
        ))}
      </div>
    </div>
  )
}

// نسخة مختصرة للخدامين (بتظهر في ورقة الافتقاد لو الأمين شغّل «أظهر الترتيب للخدامين»)
export function ServantRank() {
  const { S } = useSettings()
  const ad = useAttendance()
  const [d, setD] = useState(null)
  useEffect(() => {
    let alive = true
    loadScoreData(supabase).then((x) => {
      if (alive) setD(x)
    })
    return () => {
      alive = false
    }
  }, [])
  const month = todayMonth()
  const res = useMemo(() => {
    if (!d) return null
    return scoreItems({
      items: readItems(S),
      manual: readManual(S),
      month,
      members: d.members,
      st: d.st,
      notes: d.notes,
      ad,
      staff: d.staff,
      tasks: d.tasks,
      trainItems: d.trainItems,
      subs: d.subs,
      train: d.train,
      avail: d.avail,
    })
  }, [d, ad, S, month])
  if (!d || !res || !isOn(S, FT.top) || !isOn(S, 'ft_top_show', false)) return null
  const list = res.rows.filter((r) => !r.bare).slice(0, 5)
  if (!list.length) return null
  return (
    <div className="sb-rank-list">
      <p className="small" style={{ margin: '4px 0' }}>
        <b>⭐ ترتيب الخدامين — {monthLabel(month)}</b>
      </p>
      {list.map((r, i) => (
        <div key={r.email} className="sb-rank-li">
          <span>{i === 0 ? '⭐' : `${i + 1}.`} {r.name}</span>
          <b>{r.score}</b>
        </div>
      ))}
    </div>
  )
}
