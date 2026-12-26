// لوحة الأرقام: نظرة سريعة للأمين — أعضاء، نشطين النهاردة، حضور آخر اجتماع، مسابقات شغالة،
// وأعياد الميلاد بكرة مع البوستر جاهز، وشهادات الحضور لكل الأعضاء في ملف واحد.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAttendance, memberRows, attStats, cairoToday } from '../../lib/attendance.js'
import { useMembers, bdi } from './members.jsx'
import { Btn, Tag, waLink } from './kit.jsx'
import { loadBase, drawPoster } from './tabs3.jsx'
import { attCertBlob } from '../../lib/cards.js'
import { makeZip } from '../../lib/zip.js'
import { cairoDay } from '../../lib/follow.js'
import { useSettings } from './tabs3.jsx'
import { computeBoard, saveBoard } from '../../lib/board.js'
import { readTrips, countSignups, TRIP_COUNT_KEY } from '../../lib/trips.js'
import { cacheFlag } from '../../lib/features.js'

const MN = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const num = (S, k, d) => {
  const v = Number(S?.[k])
  return Number.isFinite(v) && S?.[k] !== '' && S?.[k] !== undefined ? v : d
}

function Tile({ big, label, sub, tone }) {
  return (
    <div className={'num-tile' + (tone ? ' ' + tone : '')}>
      <b className="num-big">{big}</b>
      <span className="num-lbl">{label}</span>
      {sub ? <span className="num-sub">{sub}</span> : null}
    </div>
  )
}

export function NumbersTab({ go }) {
  const { S, save } = useSettings()
  const { all, urls, act, linked } = useMembers()
  const ad = useAttendance()
  const [comps, setComps] = useState([])
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [poster, setPoster] = useState({})

  useEffect(() => {
    supabase
      .from('competitions')
      .select('id,title,status,deadline')
      .then((r) => setComps(r.data || []), () => {})
  }, [])

  const today = cairoToday()
  const activeToday = useMemo(() => {
    const d = cairoDay()
    return all.filter((m) => {
      const a = act[m.id]
      if (!a?.last_ping || !linked.has(m.id)) return false
      return cairoDay(new Date(a.last_ping).getTime()) === d
    }).length
  }, [all, act, linked])

  // آخر اجتماع متتبع + نسبة الحضور فيه
  const lastMeeting = useMemo(() => {
    const done = ad.events.filter((e) => ad.cfg[e.id] && e.event_date <= today)
    const e = done[0]
    if (!e) return null
    const rows = ad.att.filter((a) => a.event_id === e.id && a.status !== 'excused')
    const pres = rows.filter((a) => a.status === 'present').length
    return { e, pres, total: rows.length, pct: rows.length ? Math.round((pres / rows.length) * 100) : 0 }
  }, [ad.events, ad.cfg, ad.att, today])

  const liveComps = comps.filter((c) => c.status !== 'closed' && (!c.deadline || new Date(c.deadline).getTime() > Date.now()))
  const missN = num(S, 'ft_miss_n', 3)
  const miss3 = all.filter((m) => attStats(memberRows(ad.events, ad.cfg, ad.att, m.id)).missRun >= missN).length
  const dueBd = useMemo(() => {
    const n = num(S, 'ft_bday_days', 1)
    return all.map((m) => ({ m, b: bdi(m) })).filter((x) => x.b && x.b.days === n).sort((a, b) => a.m.full_name.localeCompare(b.m.full_name, 'ar'))
  }, [all, S])

  async function makePoster(m) {
    setBusy(m.id)
    setMsg('')
    try {
      const url = urls[m.photo_path]
      if (!url) throw new Error('مفيش صورة للعضو')
      const base = await loadBase(url)
      const c = document.createElement('canvas')
      drawPoster(c, base)
      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92))
      if (!blob) throw new Error('تعذر التجهيز')
      setPoster((p) => {
        const old = p[m.id]
        if (old) URL.revokeObjectURL(old)
        return { ...p, [m.id]: URL.createObjectURL(blob) }
      })
    } catch (e) {
      setMsg(e.message || 'تعذر تجهيز البوستر')
    }
    setBusy('')
  }

  // ترتيب الشهر: بيتحسب هنا وبيتحفظ في إعدادات الموقع عشان كل الأعضاء يشوفوه
  async function refreshBoard() {
    setBusy('board')
    setMsg('')
    try {
      const q = await supabase.from('quiz_results').select('*').limit(5000)
      const board = computeBoard({
        members: all,
        att: ad.att,
        quiz: q.error ? [] : q.data || [],
        attPts: num(S, 'ft_board_att', 10),
        quizMul: num(S, 'ft_board_quiz', 1),
        top: num(S, 'ft_board_top', 5),
      })
      await saveBoard(board)
      cacheFlag('board_cache', JSON.stringify(board))
      setMsg(`اتحدّث ترتيب الشهر — ${board.rows.length} اسم ✓`)
    } catch (e) {
      setMsg(e.message || 'تعذر تحديث الترتيب')
    }
    setBusy('')
  }

  // أعداد المسجلين في الرحلات: الأعضاء مش عندهم صلاحية يقرأوا الردود، فبنحسبها هنا
  async function refreshTrips() {
    setBusy('trips')
    setMsg('')
    try {
      const cfg = readTrips(S)
      const out = {}
      for (const id of Object.keys(cfg)) out[id] = await countSignups(id)
      const val = JSON.stringify(out)
      await save([{ key: TRIP_COUNT_KEY, value: val }])
      cacheFlag(TRIP_COUNT_KEY, val)
      setMsg('اتحدّثت أعداد الرحلات ✓')
    } catch (e) {
      setMsg(e.message || 'تعذر التحديث')
    }
    setBusy('')
  }

  async function allCerts() {
    setBusy('certs')
    setMsg('')
    try {
      const entries = []
      for (const m of all) {
        const s = attStats(memberRows(ad.events, ad.cfg, ad.att, m.id))
        if (s.total < 1) continue
        const blob = await attCertBlob({
          name: m.full_name,
          pct: s.pct,
          pres: s.pres,
          total: s.total,
          label: 'آخر السنة',
          dateText: new Date().toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'long', day: 'numeric' }),
        })
        if (!blob) continue
        entries.push({ name: String(m.full_name || 'member').replace(/[\\/:*?"<>|]+/g, '_') + '.jpg', data: new Uint8Array(await blob.arrayBuffer()) })
      }
      if (!entries.length) throw new Error('مفيش أعضاء عندهم حضور')
      const zip = makeZip(entries)
      const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'شهادات-الحضور.zip'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 20000)
      setMsg(`اتجهّز ${entries.length} شهادة ✓`)
    } catch (e) {
      setMsg(e.message || 'تعذر التجهيز')
    }
    setBusy('')
  }

  return (
    <div className="stack gap12">
      <div className="num-grid">
        <Tile big={all.length} label="عضو في الأسرة" />
        <Tile big={activeToday} label="نشطين النهاردة" sub="فاتحين التطبيق" tone="lime" />
        <Tile big={lastMeeting ? lastMeeting.pct + '%' : '—'} label="حضور آخر اجتماع" sub={lastMeeting ? `${lastMeeting.pres} من ${lastMeeting.total}` : 'مفيش اجتماع متتبع'} />
        <Tile big={liveComps.length} label="مسابقات شغالة" sub={liveComps[0]?.title || 'مفيش مسابقة'} />
        <Tile big={miss3} label={`غايبين ${missN} مرات`} sub="ورا بعض" tone={miss3 ? 'bad' : ''} />
        <Tile big={all.filter((m) => !m.photo_path).length} label="من غير صورة" />
      </div>

      {lastMeeting && (
        <div className="card stack gap8" style={{ padding: 12 }}>
          <b className="small">آخر اجتماع: {lastMeeting.e.title}</b>
          <div className="num-bar" aria-hidden="true"><span style={{ width: lastMeeting.pct + '%' }} /></div>
          <span className="small muted">{new Date(lastMeeting.e.event_date + 'T12:00:00').toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long' })}</span>
        </div>
      )}

      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        <Btn onClick={() => go('att')}>الحضور والغياب</Btn>
        <Btn onClick={() => go('asg')}>تعيين الافتقاد</Btn>
        <Btn onClick={() => go('bd')}>أعياد الميلاد</Btn>
        <Btn onClick={() => go('qz')}>المسابقات</Btn>
      </div>

      <section className="card stack gap8" style={{ padding: 12 }}>
        <div className="row between" style={{ alignItems: 'center' }}>
          <b>🎂 أعياد الميلاد بكرة</b>
          <Tag>{dueBd.length}</Tag>
        </div>
        {!dueBd.length && <p className="small muted" style={{ margin: 0 }}>مفيش عيد ميلاد بكرة.</p>}
        {dueBd.map(({ m, b }) => (
          <div key={m.id} className="stack gap8" style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
            <div className="row between" style={{ alignItems: 'center' }}>
              <span className="small"><b>{m.full_name}</b> · {b.d} {MN[b.mo - 1]} · هيكمّل {b.age}</span>
              <span className="row gap8">
                <Btn kind="p" disabled={busy === m.id} onClick={() => makePoster(m)}>{busy === m.id ? '...' : 'جهّز البوستر'}</Btn>
                <a className="btn btn-soft btn-sm" href={waLink(m.phone, `كل سنة وانت طيب يا ${String(m.full_name || '').split(' ')[0]} 🎂\nأسرة آڤا مينا بتحبك وبتتمنالك سنة سعيدة.`)} target="_blank" rel="noopener noreferrer">💬 تهنئة</a>
              </span>
            </div>
            {poster[m.id] && (
              <div className="stack gap8">
                <img src={poster[m.id]} alt={'بوستر عيد ميلاد ' + m.full_name} style={{ width: '100%', maxWidth: 220, borderRadius: 12 }} />
                <a className="btn btn-soft btn-sm" href={poster[m.id]} download={'bday-' + m.id + '.jpg'} style={{ alignSelf: 'flex-start' }}>حفظ البوستر</a>
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="card stack gap8" style={{ padding: 12 }}>
        <b>🔄 تحديث اللي بيظهر للأعضاء</b>
        <p className="small muted" style={{ margin: 0 }}>ترتيب الشهر وأعداد الرحلات بيتحسبوا هنا وبيتحفظوا في إعدادات الموقع، عشان كل الأعضاء يشوفوهم.</p>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <Btn kind="p" disabled={busy === 'board'} onClick={refreshBoard}>{busy === 'board' ? '...' : 'حدّث ترتيب الشهر'}</Btn>
          <Btn disabled={busy === 'trips'} onClick={refreshTrips}>{busy === 'trips' ? '...' : 'حدّث أعداد الرحلات'}</Btn>
        </div>
      </section>

      <section className="card stack gap8" style={{ padding: 12 }}>
        <b>🏅 شهادات الحضور</b>
        <p className="small muted" style={{ margin: 0 }}>بتتولد لكل عضو عنده حضور، بنسبة حضوره، وتنزل في ملف واحد.</p>
        <Btn kind="p" disabled={busy === 'certs'} onClick={allCerts}>{busy === 'certs' ? 'بيجهّز…' : 'حمّل كل الشهادات'}</Btn>
      </section>

      {msg && <p className="small" role="status" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
    </div>
  )
}
