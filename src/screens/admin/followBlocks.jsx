// ورقة الافتقاد الأسبوعي: بتتدمج جوه صفحة الافتقاد نفسها بدل ما تكون صفحة لوحدها.
// فيها: مين اتكلمنا معاه ومين لسه، تقرير الأسبوع لكل خادم، الغايبين ٣ مرات،
// وتعيين المخدومين للخدام (بالجملة) للأمين بس — كله بشكل كولاج ورقة وشريط لاصق.
import { useEffect, useMemo, useState } from 'react'
import { Modal, Btn } from './kit.jsx'
import { assignTo, lastNotes, weeklyReport } from '../../lib/follow.js'
import { memberRows, attStats, cairoToday } from '../../lib/attendance.js'
import { supabase } from '../../lib/supabase.js'
import { useStore } from '../../lib/store.jsx'
import { FT, isOn } from '../../lib/features.js'
import { monthAtt } from '../../lib/servantScore.js'
import { weekReportText, waShareLink } from '../../lib/weekReport.js'
import { scoreItems, loadScoreData, readItems, readManual, monthOf } from '../../lib/scoreItems.js'
import { makeMonthReport } from '../../lib/monthReport.js'
import { shareImage } from '../../lib/shareImage.js'
import PrintSheet from '../../components/PrintSheet.jsx'
import { ServantRank } from './servantBoard.jsx'
import '../../styles/follow-sheet.css'

const WEEK = 7 * 864e5
const dayTxt = (t) => {
  if (!t) return 'لم يُفتقد بعد'
  const d = Math.floor((Date.now() - t) / 864e5)
  return d <= 0 ? 'النهاردة' : d === 1 ? 'من يوم' : d < 11 ? `من ${d} أيام` : `من ${d} يوم`
}

// نوع الخادم (خادم/خادمة) بيتحفظ في site_settings — مفيش أي تغيير في الجداول.
const KIND_KEY = 'staff_kind'
const FEM_NAMES = ['مريم', 'مارينا', 'سارة', 'ساره', 'دميانة', 'مارتينا', 'ايرين', 'إيرين', 'ايريني', 'ميرا', 'نرمين', 'هبة', 'راندا', 'مونيكا', 'كارول', 'فيرينا', 'ماريان', 'مادلين', 'كريستين', 'نانسي', 'ساندي', 'ميرنا', 'تاسوني', 'مارى', 'ماريا', 'جيسيكا', 'ماريز', 'فيفيان', 'سيلفيا', 'استيفاني', 'إستيفاني', 'هند', 'مروة', 'نهى', 'منى', 'دعاء', 'شيماء', 'ايمان', 'إيمان', 'أميرة', 'اميرة', 'ماجدة', 'نيفين', 'سهر', 'بسنت', 'بسمة', 'جنى', 'حبيبة', 'روان', 'ريم', 'سلمى', 'شروق', 'صفاء', 'علا', 'فرح', 'لمياء', 'مايا', 'ندى', 'هنا', 'ياسمين']
// تخمين النوع من أول اسم: (ة/ا/ى) في الآخر أو اسم من القايمة = خادمة
const MALE_NAMES = ['مينا', 'كيرلس', 'شنودة', 'بولا', 'بيشوي', 'بيتر', 'ماجد', 'مجدي', 'ماريو', 'جرجس', 'ابانوب', 'أبانوب', 'بطرس', 'دميان', 'يوسف', 'رامي', 'شادي', 'عماد', 'هاني', 'نادر', 'صفوت', 'رأفت', 'رافت', 'سمير', 'فتحي', 'نبيل', 'جورج', 'عادل', 'عاطف', 'فايز', 'راضي']
export function guessKind(name = '') {
  const first = String(name).trim().split(/\s+/)[0] || ''
  if (!first) return 'm'
  if (FEM_NAMES.some((n) => first.startsWith(n))) return 'f'
  if (MALE_NAMES.some((n) => first.startsWith(n))) return 'm'
  return /ة$/.test(first) ? 'f' : 'm'
}
const YEARS = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة']

// ورقة التعيين: اختار الخادم الأول، وبعدها تظهر الأعضاء المناسبين لنوعه بس.
// البنات لخادمة والأولاد لخادم، والتعيين بضغطة أو «عيّن الكل».
function AssignSheet({ members, st, staff, me, onDone, onClose }) {
  const [kinds, setKinds] = useState(null) // { email: 'm' | 'f' }
  const [map, setMap] = useState(() => {
    const o = {}
    Object.entries(st || {}).forEach(([id, v]) => { o[id] = String(v?.assigned_email || '').toLowerCase() })
    return o
  })
  const [who, setWho] = useState('')
  const [q, setQ] = useState('')
  const [yr, setYr] = useState('')
  const [show, setShow] = useState('free') // free | other | all
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      let saved = {}
      try {
        const r = await supabase.from('site_settings').select('value').eq('key', KIND_KEY).maybeSingle()
        const v = r.data?.value
        saved = v ? (typeof v === 'string' ? JSON.parse(v) : v) : {}
      } catch {
        saved = {}
      }
      if (!alive) return
      const o = {}
      staff.forEach((p) => {
        const e = String(p.email || '').toLowerCase()
        const k = String(saved?.[e] || '').toLowerCase()
        o[e] = k === 'f' || k === 'm' ? k : guessKind(p.name || e)
      })
      setKinds(o)
    })()
    return () => { alive = false }
  }, [staff])

  const nameOf = (e) => staff.find((p) => String(p.email).toLowerCase() === String(e || '').toLowerCase())?.name || e || ''
  const kindOf = (e) => (kinds ? kinds[String(e).toLowerCase()] : '') || 'm'
  const counts = useMemo(() => {
    const o = {}
    Object.values(map).forEach((e) => { if (e) o[e] = (o[e] || 0) + 1 })
    return o
  }, [map])

  async function flipKind(e) {
    const k = String(e).toLowerCase()
    const next = kindOf(k) === 'f' ? 'm' : 'f'
    const o = { ...(kinds || {}), [k]: next }
    setKinds(o)
    try {
      await supabase.from('site_settings').upsert([{ key: KIND_KEY, value: JSON.stringify(o) }], { onConflict: 'key' })
      setMsg('اتحفظ النوع ✓')
    } catch {
      setMsg('ماحصلش حفظ النوع')
    }
  }

  // الأعضاء المناسبين لنوع الخادم المختار بس
  const pool = useMemo(() => {
    if (!who) return []
    const want = kindOf(who) === 'f' ? 'بنت' : 'ولد'
    return members.filter((m) => (m.gender || '') === want)
  }, [members, who, kinds])

  const rows = useMemo(() => {
    const s = q.trim()
    const w = String(who).toLowerCase()
    return pool
      .filter((m) => !yr || (m.year || '').trim() === yr)
      .filter((m) => {
        const a = map[m.id] || ''
        if (show === 'free') return !a || a === w
        if (show === 'other') return a && a !== w
        return true
      })
      .filter((m) => !s || [m.full_name, m.phone].some((v) => String(v || '').includes(s)))
      .sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || ''), 'ar'))
  }, [pool, map, who, yr, show, q])

  const shown = rows.slice(0, 120)
  const toAssign = rows.filter((m) => (map[m.id] || '') !== String(who).toLowerCase())
  const toClear = rows.filter((m) => (map[m.id] || '') === String(who).toLowerCase())

  async function apply(ids, email, label) {
    if (!ids.length) return
    setBusy('bulk')
    setMsg('')
    const err = await assignTo(ids, email, me)
    setBusy('')
    if (err) return setMsg('ماحصلش: ' + err)
    setMap((prev) => {
      const o = { ...prev }
      ids.forEach((id) => { o[id] = String(email || '').toLowerCase() })
      return o
    })
    setMsg(label)
    onDone && onDone()
  }

  return (
    <div className="stack gap10">
      <p className="fu-step">١) اختار الخادم</p>
      <div className="fu-who-grid">
        {staff.map((p) => {
          const e = String(p.email).toLowerCase()
          const on = String(who).toLowerCase() === e
          return (
            <button key={e} type="button" className={'fu-who' + (on ? ' on' : '')} onClick={() => setWho(p.email)}>
              <span className="fu-who-em">{kindOf(e) === 'f' ? '👩' : '👨'}</span>
              <span className="fu-who-n">{p.name}</span>
              <span className="fu-who-c">{counts[e] || 0}</span>
            </button>
          )
        })}
      </div>

      {!!who && (
        <>
          <div className="fu-kind">
            <span>{nameOf(who)} — {kindOf(who) === 'f' ? 'خادمة (بتعيّن البنات)' : 'خادم (بيعيّن الأولاد)'}</span>
            <button type="button" className="fu-link" onClick={() => flipKind(who)}>
              {kindOf(who) === 'f' ? 'خلّيها خادم' : 'خلّيه خادمة'}
            </button>
          </div>

          <p className="fu-step">٢) عيّن الأعضاء ({kindOf(who) === 'f' ? 'البنات' : 'الأولاد'})</p>
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            <button type="button" className={'chip' + (show === 'free' ? ' on' : '')} onClick={() => setShow('free')}>من غير تعيين</button>
            <button type="button" className={'chip' + (show === 'other' ? ' on' : '')} onClick={() => setShow('other')}>عند خادم تاني</button>
            <button type="button" className={'chip' + (show === 'all' ? ' on' : '')} onClick={() => setShow('all')}>الكل</button>
          </div>
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            <input className="input" type="search" style={{ flex: 1, minWidth: 120 }} placeholder="ابحث بالاسم أو الرقم" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="input" style={{ width: 'auto' }} value={yr} onChange={(e) => setYr(e.target.value)} aria-label="الفرقة">
              <option value="">كل الفرق</option>
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="fu-big" disabled={busy === 'bulk' || !toAssign.length} onClick={() => apply(toAssign.map((m) => m.id), who, `اتعيّن ${toAssign.length} لـ ${nameOf(who)} ✓`)}>
              عيّن الكل ({toAssign.length})
            </button>
            {!!toClear.length && (
              <button type="button" className="fu-big soft" disabled={busy === 'bulk'} onClick={() => apply(toClear.map((m) => m.id), '', `اتشال تعيين ${toClear.length} ✓`)}>
                شيل تعيين الكل ({toClear.length})
              </button>
            )}
          </div>
          {msg && <p className="small" role="status" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}

          <div className="fu-asg-list">
            {shown.map((m) => {
              const cur = map[m.id] || ''
              const mineNow = cur === String(who).toLowerCase()
              return (
                <div key={m.id} className={'fu-asg-row' + (mineNow ? ' on' : '')}>
                  <span className="fu-asg-nm">
                    <b>{m.full_name}</b>
                    <small>{[m.year, cur ? nameOf(cur) : 'من غير خادم'].filter(Boolean).join(' · ')}</small>
                  </span>
                  <button
                    type="button"
                    className={'fu-tap' + (mineNow ? ' off' : '')}
                    disabled={busy === m.id}
                    onClick={() => apply([m.id], mineNow ? '' : who, mineNow ? 'اتشال التعيين ✓' : `اتعيّن لـ ${nameOf(who)} ✓`)}
                  >
                    {mineNow ? 'شيل' : 'عيّن'}
                  </button>
                </div>
              )
            })}
            {!shown.length && <p className="small muted">مفيش أعضاء هنا.</p>}
            {rows.length > shown.length && <p className="small muted">وفيه {rows.length - shown.length} كمان — استخدم البحث.</p>}
          </div>
        </>
      )}

      {!who && <p className="small muted" style={{ margin: 0 }}>اختار خادم أو خادمة الأول، وبعدها تظهر قايمة الأعضاء المناسبين له.</p>}

      <div className="row between">
        <span className="small muted">{who ? `${rows.length} عضو` : ''}</span>
        <button type="button" className="btn btn-soft btn-sm" onClick={onClose}>تم</button>
      </div>
    </div>
  )
}

export function FollowSheet({ members = [], notes = [], st = {}, staff = [], me = '', amin = false, ad = null, missN = 3, onDone }) {
  const { S } = useStore()
  const [openAsg, setOpenAsg] = useState(false)
  const [openRep, setOpenRep] = useState(true)
  const [printing, setPrinting] = useState(false)
  const [repMsg, setRepMsg] = useState('')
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
  const myName = staff.find((p) => String(p.email || '').toLowerCase() === String(me || '').toLowerCase())?.name || me || ''
  // صفوف ورقة الطباعة: مخدومين الخادم اللي فاتح الورقة (أو كل الأسرة للأمين)
  const printRows = useMemo(
    () =>
      mine.map((m) => {
        const t = last[m.id] ? new Date(last[m.id]).getTime() : 0
        return { id: m.id, name: m.full_name, year: m.year || '', last: t, talked: t >= from }
      }),
    [mine, last, from],
  )

  // تقرير الأسبوع جاهز للواتساب: حضور، افتقاد، محتاجين، وأعياد ميلاد
  function sendWeek() {
    const text = weekReportText({ members, notes, st, ad })
    const url = waShareLink(text)
    const w = window.open(url, '_blank', 'noopener,noreferrer')
    if (!w) window.location.href = url
  }

  // تقرير الشهر كصورة (للأمين): حضور الشهر + الافتقاد + أشطر الخدامين
  async function makeReport() {
    if (repMsg) return
    setRepMsg('بيجهّز الصورة…')
    try {
      const month = cairoToday().slice(0, 7)
      const att = monthAtt(ad, members, month)
      // نفس بنود «أشطر خادم»، عشان التقرير والترتيب يبقوا حاجة واحدة
      const sd = await loadScoreData(supabase)
      const assigned = sd.members.filter((m) => sd.st[m.id]?.assigned_email)
      const contacted = assigned.filter((m) => sd.notes.some((n) => n.member_id === m.id && monthOf(n.created_at) === month)).length
      const all = assigned.length
      const sc = scoreItems({
        items: readItems(S),
        manual: readManual(S),
        month,
        members: sd.members,
        st: sd.st,
        notes: sd.notes,
        ad,
        staff: sd.staff,
        tasks: sd.tasks,
        trainItems: sd.trainItems,
        subs: sd.subs,
        train: sd.train,
        avail: sd.avail,
      })
      const blob = await makeMonthReport({
        month: new Date().toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }),
        attPct: att.pct,
        present: att.pres,
        meetings: att.meetings,
        fuPct: all ? Math.round((100 * contacted) / all) : 0,
        contacted,
        members: all,
        top: sc.rows.filter((r) => !r.bare).slice(0, 3).map((r) => ({ name: r.name, score: r.score, fuPct: r.src.fu || 0, attPct: r.src.att || 0, taskPct: r.src.task })),
        date: new Date().toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }),
      })
      const res = await shareImage(blob, 'report-elshar.png', `تقرير شهر ${new Date().toLocaleDateString('ar-EG-u-nu-latn', { month: 'long' })} — أسرة آڤا مينا`)
      setRepMsg(res === 'shared' ? 'اتفتحت المشاركة ✓' : res === 'saved' ? 'الصورة اتحفظت ✓' : 'تعذر توليد الصورة')
    } catch {
      setRepMsg('تعذر توليد الصورة')
    }
    setTimeout(() => setRepMsg(''), 3000)
  }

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
          {isOn(S, FT.print) && <button type="button" className="fu-link" onClick={() => setPrinting(true)}>🖨️ اطبع الورقة</button>}
          {amin && isOn(S, FT.report) && <button type="button" className="fu-link" onClick={makeReport}>{repMsg || '📸 تقرير الشهر'}</button>}
          {amin && isOn(S, FT.wrep) && <button type="button" className="fu-link" onClick={sendWeek}>📤 تقرير الأسبوع واتساب</button>}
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

      {isOn(S, FT.top) && isOn(S, 'ft_top_show', false) && <ServantRank />}

      {printing && <PrintSheet who={myName} rows={printRows} onClose={() => setPrinting(false)} />}

      {openAsg && (
        <Modal title="🤝 تعيين المخدومين للخدام" onClose={() => setOpenAsg(false)}>
          <AssignSheet members={members} st={st} staff={staff} me={me} onDone={onDone} onClose={() => setOpenAsg(false)} />
        </Modal>
      )}
    </>
  )
}
