// صفحة المخدوم: كل حاجة عن العضو في مكان واحد — حضوره ونسبته، حالة افتقاده وآخر مرة
// اتكلمنا معاه، ملاحظاته، عيد ميلاده، ورقمه بزرار اتصال وواتساب.
// الخادم بيفتحها من ورقة الافتقاد أو من شاشة الحضور (القوايم هناك مفلترة على مخدومينه)،
// والأمين بيفتح أي حد. الميزة ليها مفتاح تشغيل في «مميزات الأسرة».
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAttendance, memberRows, attStats, monthRows } from '../lib/attendance.js'
import { useStore } from '../lib/store.jsx'
import { FT, isOn } from '../lib/features.js'
import { Modal, waLink, dt } from '../screens/admin/kit.jsx'
import '../styles/family4.css'

const KINDS = { call: '📞 اتصال', wa: '💬 واتساب', visit: '🏠 زيارة', meet: '🤝 لقاء', other: '📝 أخرى', talked: '✅ اتكلمنا', no_answer: '📵 مردش', needs_follow: '⚠️ محتاج متابعة', voice: '🎙️ ملاحظة صوتية' }
const FST = { talked: ['✅ اتكلمنا', 'ok'], no_answer: ['📵 مردش', ''], needs_follow: ['⚠️ محتاج متابعة', 'bad'] }
const dayMs = 864e5
const MN = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const ago = (t) => {
  if (!t) return ''
  const d = Math.floor((Date.now() - new Date(t).getTime()) / dayMs)
  return d <= 0 ? 'النهاردة' : d === 1 ? 'من يوم' : d <= 10 ? `من ${d} أيام` : `من ${d} يوم`
}
const fd = (d) => {
  const day = String(d || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return String(d || '')
  return new Date(day + 'T12:00:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })
}
function bday(m) {
  if (!m?.birth_date) return null
  const p = String(m.birth_date).split('-')
  const mo = +p[1]
  const d = +p[2]
  if (!mo || !d) return null
  const t = new Date()
  const td = new Date(t.getFullYear(), t.getMonth(), t.getDate())
  let n = new Date(t.getFullYear(), mo - 1, d)
  if (n < td) n = new Date(t.getFullYear() + 1, mo - 1, d)
  return { d, mo, days: Math.round((n - td) / dayMs), age: n.getFullYear() - +p[0] }
}


// تشغيل الملاحظة الصوتية من الـ bucket الخاص (family-audio) بلينك موقّع قصير الأجل.
function VoiceNote({ path }) {
  const [url, setUrl] = useState('')
  const [bad, setBad] = useState(false)
  useEffect(() => {
    let alive = true
    if (!path) { setBad(true); return () => { alive = false } }
    supabase.storage.from('family-audio').createSignedUrl(path, 3600).then((r) => {
      if (!alive) return
      const u = r && r.data && r.data.signedUrl
      if (u) setUrl(u)
      else setBad(true)
    }).catch(() => { if (alive) setBad(true) })
    return () => { alive = false }
  }, [path])
  if (bad) return <p className="small muted" style={{ margin: '6px 0 0' }}>التسجيل مش متاح دلوقتي.</p>
  if (!url) return <p className="small muted" style={{ margin: '6px 0 0' }}>بيحمّل التسجيل…</p>
  return <audio src={url} controls preload="metadata" className="rec-audio" style={{ width: '100%', marginTop: 6 }} />
}

export default function MemberPage({ memberId, name = '', onClose }) {
  const { S } = useStore()
  const on = isOn(S, FT.member)
  const [m, setM] = useState(null)
  const [fs, setFs] = useState(null)
  const [notes, setNotes] = useState([])
  const [photo, setPhoto] = useState('')
  const [err, setErr] = useState('')
  const ad = useAttendance()

  useEffect(() => {
    if (!memberId || !on) return
    let alive = true
    ;(async () => {
      try {
        const r = await supabase.from('members').select('*').eq('id', memberId).maybeSingle()
        if (!alive) return
        if (r.error) setErr(r.error.message)
        setM(r.data || null)
        const p = r.data?.photo_path
        if (p) {
          const s = await supabase.storage.from('member-photos').createSignedUrls([p], 3600)
          const u = (s.data || [])[0]?.signedUrl
          if (alive && u) setPhoto(u)
        }
        const f = await supabase.from('follow_state').select('*').eq('member_id', memberId).maybeSingle()
        if (alive) setFs(f.data || null)
        const n = await supabase.from('notes').select('*').eq('member_id', memberId).order('created_at', { ascending: false }).limit(30)
        if (alive) setNotes(n.data || [])
      } catch (e) {
        if (alive) setErr(e.message || 'تعذر التحميل')
      }
    })()
    return () => { alive = false }
  }, [memberId, on])

  const rows = useMemo(() => (m ? memberRows(ad.events, ad.cfg, ad.att, m.id) : []), [m, ad])
  const s = useMemo(() => attStats(rows), [rows])
  const month = useMemo(() => monthRows(rows), [rows])
  const b = useMemo(() => bday(m), [m])
  const lastAt = notes[0]?.created_at || null
  const st = fs?.status ? FST[fs.status] || [fs.status, ''] : null
  const tel = String(m?.phone || '').replace(/[^\d+]/g, '')
  const wa = m?.phone
    ? waLink(m.phone, `سلام ونعمة يا ${String(m.full_name || '').split(' ')[0]} 🌿\nعامل إيه؟ كنا حابين نطمن عليك ونسمع أخبارك.\nأسرة آڤا مينا`)
    : ''

  if (!on) return null

  return (
    <Modal title={'👤 ' + (m?.full_name || name || 'المخدوم')} onClose={onClose}>
      {err && <p className="small" style={{ color: 'var(--danger)' }}>{err}</p>}
      {!m && !err && <p className="small muted">بيحمّل…</p>}

      {m && (
        <>
          <div className="mp-head">
            {photo ? <img className="mp-photo" src={photo} alt="" /> : <span className="mp-photo none" aria-hidden="true">👤</span>}
            <div style={{ minWidth: 0 }}>
              <div className="mp-name">{m.full_name}</div>
              <div className="mp-meta">{[m.year, m.department, m.section].filter(Boolean).join(' · ') || 'من غير فرقة'}</div>
              {m.phone && <div className="mp-meta" dir="ltr">{m.phone}</div>}
            </div>
          </div>

          <div className="mp-stamps">
            <span className="mp-stamp ok">حضور {s.pct}%</span>
            <span className="mp-stamp">حضر {s.pres}</span>
            <span className="mp-stamp">غاب {s.missed}</span>
            {!!s.streak && <span className="mp-stamp">🔥 {s.streak} ورا بعض</span>}
            {!!s.missRun && s.missRun >= 2 && <span className="mp-stamp bad">🚪 غايب {s.missRun} مرات</span>}
          </div>

          <div className="mp-sec">
            <b>📋 الافتقاد</b>
            <div className="mp-stamps" style={{ margin: 0 }}>
              <span className={'mp-stamp ' + (st ? st[1] : '')}>{st ? st[0] : lastAt ? '✅ اتكلمنا' : '⬜ لسه'}</span>
              <span className="mp-stamp">{lastAt ? 'آخر افتقاد ' + ago(lastAt) : 'لم يُفتقد بعد'}</span>
              {fs?.next_at && <span className="mp-stamp">⏰ متابعة {fd(fs.next_at)}</span>}
            </div>
          </div>

          {b && (
            <div className="mp-sec">
              <b>🎂 عيد الميلاد</b>
              <p className="small" style={{ margin: 0 }}>
                {b.d} {MN[b.mo - 1]} · يكمّل {b.age} سنة {b.days === 0 ? '· 🎉 النهاردة' : b.days <= 60 ? `· بعد ${b.days} يوم` : ''}
              </p>
            </div>
          )}

          <div className="mp-sec">
            <b>✅ سجل الشهر</b>
            {!month.length && <p className="small muted" style={{ margin: 0 }}>مفيش اجتماعات متتبعة الشهر ده.</p>}
            <div className="mp-log">
              {month.map((r, i) => (
                <div key={r.event_date + i} className="mp-log-row">
                  <span>{fd(r.event_date)}</span>
                  <span className={r.status === 'present' ? '' : 'muted'}>{r.status === 'present' ? 'حضر ✅' : r.status === 'excused' ? 'بعذر' : r.status ? 'غاب ❌' : '—'}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mp-sec">
            <b>📝 الملاحظات ({notes.length})</b>
            {!notes.length && <p className="small muted" style={{ margin: 0 }}>مفيش ملاحظات لسه.</p>}
            {notes.slice(0, 6).map((n) => (
              <div key={n.id} className="mp-note">
                <div className="small"><b>{KINDS[n.kind] || n.kind}</b> · <span className="muted">{dt(n.created_at)}</span></div>
                {n.kind === 'voice' ? <VoiceNote path={n.note} /> : n.note && <p>{n.note}</p>}
              </div>
            ))}
            {notes.length > 6 && <p className="small muted" style={{ margin: 0 }}>وفيه {notes.length - 6} ملاحظة أقدم.</p>}
          </div>

          <div className="mp-acts">
            {tel && <a className="btn btn-soft btn-sm" href={'tel:' + tel}>📞 اتصال</a>}
            {wa && <a className="btn btn-p btn-sm" href={wa} target="_blank" rel="noopener noreferrer">💬 واتساب</a>}
          </div>
        </>
      )}
    </Modal>
  )
}
