// لوحة «أشطر خادم»: ترتيب الخدامين بنقاط من نسبة افتقاد مخدومينهم + حضور مخدومينهم
// في الاجتماعات + التزامهم بتاسكاتهم. الأوزان بتتظبط من اللوحة نفسها (و٠ معناها مقفول)،
// والنقاط بتتطبع بالتفصيل. الأولى بياخد شارة «خادم الشهر» وصورة تقدير جاهزة للشير.
// كله بيتحسب على الجهاز من جداول موجودة — مفيش أي تغيير في قاعدة البيانات.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAttendance } from '../../lib/attendance.js'
import { scoreServants, DEF_W } from '../../lib/servantScore.js'
import { makePraiseCard } from '../../lib/monthReport.js'
import { shareImage } from '../../lib/shareImage.js'
import { FT, isOn } from '../../lib/features.js'
import { useSettings } from './tabs3.jsx'
import '../../styles/family4.css'

const num = (S, k, d) => {
  const v = Number(S?.[k])
  return S?.[k] !== undefined && S?.[k] !== null && S?.[k] !== '' && Number.isFinite(v) ? v : d
}
const monthName = () => new Date().toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' })

function useBoardData() {
  const ad = useAttendance()
  const [members, setMembers] = useState([])
  const [st, setSt] = useState({})
  const [notes, setNotes] = useState([])
  const [staff, setStaff] = useState([])
  const [tasks, setTasks] = useState([])
  const [subs, setSubs] = useState([])
  const [ready, setReady] = useState(false)
  const load = useCallback(async () => {
    const [mm, fs, nn, a, b, tk, sb] = await Promise.all([
      supabase.from('members').select('id,full_name,year').limit(2000),
      supabase.from('follow_state').select('member_id,assigned_email'),
      supabase.from('notes').select('member_id,created_at').order('created_at', { ascending: false }).limit(5000),
      supabase.from('staff').select('email'),
      supabase.from('staff_requests').select('email,full_name'),
      supabase.from('servant_tasks').select('id,title,deadline'),
      supabase.from('servant_submissions').select('task_id,email,updated_at'),
    ])
    const nm = {}
    ;(b.data || []).forEach((x) => {
      nm[String(x.email || '').toLowerCase()] = x.full_name
    })
    const o = {}
    ;(fs.data || []).forEach((x) => {
      o[x.member_id] = x
    })
    setMembers(mm.data || [])
    setSt(o)
    setNotes(nn.data || [])
    setStaff(
      (a.data || [])
        .map((x) => ({ email: x.email, name: nm[String(x.email || '').toLowerCase()] || x.email }))
        .filter((x) => x.email),
    )
    setTasks(tk.data || [])
    setSubs(sb.data || [])
    setReady(true)
  }, [])
  useEffect(() => {
    load()
  }, [load])
  return { ad, members, st, notes, staff, tasks, subs, ready, reload: load }
}

export function ServantBoard() {
  const { S, save } = useSettings()
  const { ad, members, st, notes, staff, tasks, subs, ready } = useBoardData()
  const on = isOn(S, FT.top)
  const [w, setW] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [why, setWhy] = useState('')

  useEffect(() => {
    if (w) return
    setW({ fu: num(S, 'ft_top_fu', DEF_W.fu), att: num(S, 'ft_top_att', DEF_W.att), task: num(S, 'ft_top_task', DEF_W.task) })
  }, [S, w])

  const res = useMemo(
    () => scoreServants({ members, st, notes, ad, staff, tasks, subs, subsOk: subs.length > 0, weights: w || DEF_W, days: 30 }),
    [members, st, notes, ad, staff, tasks, subs, w],
  )
  const rows = res.rows
  const first = rows[0]

  async function saveW() {
    setBusy(true)
    setMsg('')
    try {
      await save([
        { key: 'ft_top_fu', value: String(w.fu) },
        { key: 'ft_top_att', value: String(w.att) },
        { key: 'ft_top_task', value: String(w.task) },
      ])
      setMsg('اتحفظ ✓')
      setTimeout(() => setMsg(''), 1600)
    } catch (e) {
      setMsg(e.message || 'تعذر الحفظ')
    }
    setBusy(false)
  }

  async function sharePraise() {
    if (!first) return
    setBusy(true)
    setWhy('')
    try {
      const blob = await makePraiseCard({
        name: first.name,
        month: monthName(),
        score: first.score,
        fuPct: first.fuPct,
        attPct: first.attPct,
        taskPct: first.taskPct,
        family: 'أسرة آڤا مينا',
        date: new Date().toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }),
      })
      const r = await shareImage(blob, 'khadem-elshahr.png', `⭐ خادم الشهر: ${first.name} — ${first.score} من 100`)
      setWhy(r === 'shared' ? 'اتفتحت المشاركة ✓' : r === 'saved' ? 'الصورة اتحفظت في الموبايل ✓' : 'تعذر توليد الصورة')
    } catch {
      setWhy('تعذر توليد الصورة')
    }
    setBusy(false)
  }

  if (!on) {
    return <p className="small muted">«أشطر خادم» مقفولة. شغّلها من «مميزات الأسرة».</p>
  }
  if (!ready) return <p className="small muted">بيحمّل…</p>

  return (
    <div className="stack gap12">
      <section className="sb-hero" aria-label="أشطر خادم">
        <span className="sb-tape" aria-hidden="true" />
        <div className="row between" style={{ alignItems: 'baseline' }}>
          <b className="sb-h">⭐ أشطر خادم</b>
          <span className="small muted">{monthName()}</span>
        </div>
        {first && !first.bare ? (
          <>
            <div className="sb-first">
              <span className="sb-star" aria-hidden="true">⭐</span>
              <div style={{ minWidth: 0 }}>
                <div className="sb-first-n">{first.name}</div>
                <div className="sb-first-s">خادم الشهر · افتقاد {first.fuPct}% · حضور {first.attPct}%{first.taskPct == null ? '' : ` · تاسكات ${first.taskPct}%`}</div>
              </div>
              <b className="sb-score">{first.score}</b>
            </div>
            <button type="button" className="nd-btn" disabled={busy} onClick={sharePraise}>
              🖼️ صورة تقدير جاهزة للشير
            </button>
            {why && <p className="small" style={{ margin: '6px 0 0' }}>{why}</p>}
          </>
        ) : (
          <p className="small muted" style={{ margin: '8px 0 0' }}>لسه مفيش تعيينات كفاية. عيّن مخدومين للخدامين من صفحة الافتقاد.</p>
        )}
      </section>

      <section className="card stack gap8" style={{ padding: 12 }}>
        <b className="small">النقاط بتتحسب من إيه؟</b>
        {w && (
          <div className="sb-set">
            <label className="sb-set-row">
              <span>افتقاد مخدومينه (آخر ٣٠ يوم)</span>
              <input className="input" type="number" min={0} max={100} value={w.fu} onChange={(e) => setW({ ...w, fu: Math.max(0, Math.min(100, +e.target.value || 0)) })} aria-label="وزن الافتقاد" />
            </label>
            <label className="sb-set-row">
              <span>حضور مخدومينه في الاجتماعات</span>
              <input className="input" type="number" min={0} max={100} value={w.att} onChange={(e) => setW({ ...w, att: Math.max(0, Math.min(100, +e.target.value || 0)) })} aria-label="وزن الحضور" />
            </label>
            <label className="sb-set-row">
              <span>التزامه هو بتاسكاته</span>
              <input className="input" type="number" min={0} max={100} value={w.task} onChange={(e) => setW({ ...w, task: Math.max(0, Math.min(100, +e.target.value || 0)) })} aria-label="وزن التاسكات" />
            </label>
            <div className="row gap8" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-p btn-sm" disabled={busy} onClick={saveW}>احفظ الأوزان</button>
              <span className="small muted">خلي أي وزن ٠ تقفله</span>
            </div>
            {msg && <p className="small" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
          </div>
        )}
        {!res.taskOn && res.taskTotal > 0 && (
          <p className="small muted" style={{ margin: 0 }}>
            التاسكات مش داخلة في الحساب دلوقتي: التطبيق مش شايف تسليمات الخدامين من غير صلاحية إضافية. النقاط شغالة بالافتقاد والحضور.
          </p>
        )}
        {res.taskOn && <p className="small muted" style={{ margin: 0 }}>التاسكات: {res.taskTotal} تاسك · التسليمات ظاهرة ✓</p>}
      </section>

      <div className="stack gap8">
        <div className="row between">
          <b className="small">الترتيب ({rows.length} خادم)</b>
          <button
            type="button"
            className={'chip' + (isOn(S, 'ft_top_show', false) ? ' on' : '')}
            onClick={async () => {
              const v = isOn(S, 'ft_top_show', false) ? '0' : '1'
              try {
                await save([{ key: 'ft_top_show', value: v }])
              } catch (e) {
                setMsg(e.message || 'تعذر الحفظ')
              }
            }}
          >
            {isOn(S, 'ft_top_show', false) ? '👁️ الترتيب ظاهر للخدامين' : '🙈 الترتيب للأمين بس'}
          </button>
        </div>
        {rows.map((r, i) => (
          <div key={r.email} className={'sb-row' + (i === 0 && !r.bare ? ' top' : '')}>
            <span className="sb-rank" aria-hidden="true">{i === 0 && !r.bare ? '⭐' : i + 1}</span>
            <div style={{ minWidth: 0 }}>
              <div className="sb-nm">{r.name}{r.bare ? ' · من غير مخدومين' : ''}</div>
              <div className="sb-sub">{r.members ? `${r.contacted}/${r.members} افتقاد` : 'مفيش تعيين'} · حضور {r.attPct}%{r.taskPct == null ? '' : ` · تاسكات ${r.taskPct}%`}</div>
              <div className="sb-bars">
                <div className="sb-bar-row">
                  <span>افتقاد</span>
                  <span className="sb-mini" aria-hidden="true"><i style={{ width: Math.max(2, r.fuPct) + '%' }} /></span>
                  <span>{r.fuPct}%</span>
                </div>
                <div className="sb-bar-row">
                  <span>حضور</span>
                  <span className="sb-mini" aria-hidden="true"><i style={{ width: Math.max(2, r.attPct) + '%' }} /></span>
                  <span>{r.attPct}%</span>
                </div>
                {r.taskPct != null && (
                  <div className="sb-bar-row">
                    <span>تاسكات</span>
                    <span className="sb-mini" aria-hidden="true"><i style={{ width: Math.max(2, r.taskPct) + '%' }} /></span>
                    <span>{r.taskPct}%</span>
                  </div>
                )}
              </div>
              <div className="sb-why">
                {`افتقاد ${r.fuPct}% × ${res.weights.fu} = ${r.fuPts} · حضور ${r.attPct}% × ${res.weights.att} = ${r.attPts}`}
                {r.taskPct == null ? '' : ` · تاسكات ${r.taskPct}% × ${res.weights.task} = ${r.taskPts}`}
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

// نسخة مختصرة للخدامين (بتظهر في ورقة الافتقاد بس لو الأمين شغّل «أظهر الترتيب للخدامين»)
export function ServantRank() {
  const { S } = useSettings()
  const { ad, members, st, notes, staff, tasks, subs, ready } = useBoardData()
  const res = useMemo(
    () =>
      scoreServants({
        members,
        st,
        notes,
        ad,
        staff,
        tasks,
        subs,
        subsOk: subs.length > 0,
        weights: { fu: num(S, 'ft_top_fu', DEF_W.fu), att: num(S, 'ft_top_att', DEF_W.att), task: num(S, 'ft_top_task', DEF_W.task) },
        days: 30,
      }),
    [members, st, notes, ad, staff, tasks, subs, S],
  )
  if (!ready || !isOn(S, FT.top) || !isOn(S, 'ft_top_show', false)) return null
  const list = res.rows.filter((r) => !r.bare).slice(0, 5)
  if (!list.length) return null
  return (
    <div className="sb-rank-list">
      <p className="small" style={{ margin: '4px 0' }}><b>⭐ ترتيب الخدامين</b></p>
      {list.map((r, i) => (
        <div key={r.email} className="sb-rank-li">
          <span>{i === 0 ? '⭐' : `${i + 1}.`} {r.name}</span>
          <b>{r.score}</b>
        </div>
      ))}
    </div>
  )
}
