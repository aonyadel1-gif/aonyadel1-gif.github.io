import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAttendance, memberRows, attStats } from '../../lib/attendance.js'
import { FormDialog, Modal, Item, Btn, Tag, Loading, ask, dt, waLink, shrinkImg } from './kit.jsx'
import { GraduateDialog, ExportDialog, DeleteDialog, BulkBar } from './graduates.jsx'
import { ungraduateOne } from '../../lib/memberData.js'
import '../../styles/live.css'
import { CountUp } from '../../components/ui.jsx'
import { useStore } from '../../lib/store.jsx'
import { FollowSheet } from './followBlocks.jsx'
import MemberPage from '../../components/MemberPage.jsx'
import Recorder from '../../components/Recorder.jsx'
import { NoAssignedNote, useStaffOnly } from '../../components/NoAssigned.jsx'
import { FT, isOn } from '../../lib/features.js'
import { memberCardBlob, memberCardBackBlob, cardNumber, cardJoined, cardStatus, CARD_LINK, CARD_YEAR } from '../../lib/cards.js'
import { cardsPdfBlob, CARDS_PER_PAGE } from '../../lib/cardsPdf.js'
import { pubUrl } from './kit.jsx'

const MN = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const KINDS = { call: '📞 اتصال', wa: '💬 واتساب', visit: '🏠 زيارة', meet: '🤝 لقاء', other: '📝 أخرى' }
export const YEARS = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة']
const nk = (s) => (s || '').trim().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ')

function agoLive(iso) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 2) return 'دلوقتي'
  if (mins < 60) return `من ${mins} دقيقة`
  const h = Math.round(mins / 60)
  if (h < 24) return `من ${h} ساعة`
  return `من ${Math.round(h / 24)} يوم`
}
function devName(ua) {
  const u = ua || ''
  const os = /iPhone|iPad/.test(u) ? 'آيفون' : /Android/.test(u) ? 'أندرويد' : /Windows|Macintosh|Linux/.test(u) ? 'كمبيوتر' : ''
  return os
}

// أرقام عربية للعرض جوه كارت «نشطين دلوقت» (نفس شكل الكارت)
const arNum = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])
const LIVE_MS = 5 * 60 * 1000
const cairoDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
const cairoHM = (t) => new Date(t).toLocaleTimeString('ar-EG', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false })

function ActiveNow() {
  const { all, act, linked } = useMembers()
  const [open, setOpen] = useState(false)
  const now = Date.now()
  const today = cairoDay(now)
  const rows = useMemo(() => {
    const out = []
    for (const m of all) {
      const a = act[m.id]
      if (!a || !linked.has(m.id)) continue
      const t = a.last_ping ? new Date(a.last_ping).getTime() : 0
      if (!t) continue
      out.push({ m, a, t, live: !a.away && now - t <= LIVE_MS })
    }
    out.sort((x, y) => Number(y.live) - Number(x.live) || y.t - x.t)
    return out
  }, [all, act, linked, now])
  const live = rows.filter((r) => r.live)
  const shown = open ? live : live.slice(0, 5)
  const todayCount = rows.filter((r) => cairoDay(r.t) === today).length
  const lastExit = rows.filter((r) => !r.live && cairoDay(r.t) === today).sort((x, y) => y.t - x.t)[0]
  const stamp = cairoHM(now)
  return (
    <div className="livecard">
      <div className="livecard-top">
        <div className="row gap8" style={{ alignItems: 'center' }}>
          <span className="livecard-pulse" aria-hidden="true"><b /></span>
          <span className="livecard-lbl">نشطين دلوقت</span>
        </div>
        <span className="livecard-upd" key={stamp}><i /> محدّث {stamp}</span>
      </div>
      {live.length ? (
        <>
          <div className="livecard-big">
            <b><CountUp to={live.length} k="live" fmt={arNum} /></b>
            <div>
              <div className="t1">فاتحين التطبيق حالًا</div>
              <div className="t2">من {arNum(todayCount)} دخلوا التطبيق النهاردة</div>
            </div>
          </div>
          <div className="livecard-rows">
            {shown.map((r, i) => (
              <div className={'livecard-r' + (i === 0 ? ' isnew' : '')} key={r.m.id}>
                <span className="livecard-ava">{String(r.m.full_name || '؟').trim().charAt(0) || '؟'}</span>
                <div className="livecard-nm">
                  <b>{r.m.full_name}</b>
                  <span>{[devName(r.a.device), r.m.year].filter(Boolean).join(' · ')}</span>
                </div>
                <span className="livecard-badge">فاتح دلوقت</span>
              </div>
            ))}
          </div>
          {live.length > shown.length && (
            <button className="livecard-more" type="button" onClick={() => setOpen(true)}>عرض الكل ({arNum(live.length)})</button>
          )}
        </>
      ) : (
        <div className="livecard-empty">
          <b>مفيش حد فاتح التطبيق دلوقت</b>
          <span>{lastExit ? 'آخر واحد خرج الساعة ' + cairoHM(lastExit.t) : 'لسه محدش دخل التطبيق النهاردة'}</span>
        </div>
      )}
    </div>
  )
}

export function bdi(m) {
  if (!m.birth_date) return null
  const p = m.birth_date.split('-')
  const mo = +p[1], d = +p[2]
  const t = new Date(), y = t.getFullYear()
  const td = new Date(y, t.getMonth(), t.getDate())
  let n = new Date(y, mo - 1, d)
  if (n < td) n = new Date(y + 1, mo - 1, d)
  return { mo, d, days: Math.round((n - td) / 864e5), age: n.getFullYear() - +p[0] }
}

const Ctx = createContext(null)
export const useMembers = () => useContext(Ctx)

export function MembersProvider({ children }) {
  const [all, setAll] = useState([])
  const [grads, setGrads] = useState([])
  const [notes, setNotes] = useState([])
  const [urls, setUrls] = useState({})
  const [pending, setPending] = useState(() => new Set())
  const [devReqs, setDevReqs] = useState([])
  const [linked, setLinked] = useState(() => new Set())
  const [act, setAct] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    const r = await supabase.from('members').select('*').order('created_at', { ascending: false }).limit(2000)
    if (r.error) {
      setError(r.error.message)
      setLoading(false)
      return
    }
    setError('')
    const mem = r.data || []
    setGrads(mem.filter((m) => !!m.graduated_year))
    setAll(mem.filter((m) => !m.graduated_year))
    const rq = await supabase.rpc('staff_entry_requests')
    setPending(new Set(rq.data || []))
    const lk = await supabase.rpc('staff_linked_members')
    setLinked(new Set(lk.data || []))
    const ac = await supabase.rpc('staff_member_activity_v2')
    const am = {}
    ;(ac.data || []).forEach((x) => { am[x.member_id] = x })
    setAct(am)
    const dv = await supabase.rpc('staff_device_requests')
    setDevReqs(dv.data || [])
    const n = await supabase.from('notes').select('*').order('created_at', { ascending: false }).limit(5000)
    setNotes(n.data || [])
    const paths = mem.map((m) => m.photo_path).filter(Boolean)
    if (paths.length) {
      const s = await supabase.storage.from('member-photos').createSignedUrls(paths, 3600)
      const o = {}
      ;(s.data || []).forEach((x) => {
        if (x.path) o[x.path] = x.signedUrl
      })
      setUrls(o)
    }
    setLoading(false)
  }, [])
  useEffect(() => {
    reload()
  }, [reload])
  // حالة "نشط" تتحدث كل 30 ثانية وانت فاتح الصفحة
  useEffect(() => {
    const iv = setInterval(async () => {
      if (document.visibilityState !== 'visible') return
      const ac = await supabase.rpc('staff_member_activity_v2')
      if (!ac.data) return
      const am = {}
      ac.data.forEach((x) => { am[x.member_id] = x })
      setAct(am)
    }, 30000)
    return () => clearInterval(iv)
  }, [])

  return <Ctx.Provider value={{ all, grads, notes, urls, loading, error, reload, pending, devReqs, linked, act }}>{children}</Ctx.Provider>
}

function Ava({ m, size = 44 }) {
  const { urls } = useMembers()
  const u = urls[m.photo_path]
  return u ? (
    <img src={u} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flex: 'none' }} loading="lazy" />
  ) : (
    <span style={{ width: size, height: size, borderRadius: '50%', background: 'var(--gold-soft)', display: 'grid', placeItems: 'center', flex: 'none' }}>👤</span>
  )
}

const MEMBER_FIELDS = [
  { name: 'full_name', label: 'الاسم', required: true },
  { name: 'phone', label: 'الهاتف', required: true, dir: 'ltr' },
  { name: 'gender', label: 'النوع', type: 'select', options: [['', '-'], ['بنت', 'بنت'], ['ولد', 'ولد']] },
  { name: 'email', label: 'الإيميل', type: 'email', dir: 'ltr' },
  { name: 'year', label: 'الفرقة', type: 'select', options: YEARS.map((y) => [y, y]) },
  { name: 'department', label: 'القسم' },
  { name: 'section', label: 'الشعبة' },
  { name: 'birth_date', label: 'تاريخ الميلاد', type: 'date' },
  { name: 'joined_year', label: 'سنة الانضمام', type: 'number' },
  { name: 'skills', label: 'مهارات', type: 'textarea' },
  { name: 'denomination', label: 'الطائفة' },
  { name: 'governorate', label: 'المحافظة' },
  { name: 'district', label: 'المركز / الحي' },
  { name: 'village', label: 'القرية' },
  { name: 'housing_name', label: 'السكن' },
  { name: 'housing_desc', label: 'وصف السكن' },
  { name: 'landlord_name', label: 'اسم صاحب السكن' },
  { name: 'landlord_phone', label: 'هاتف صاحب السكن', dir: 'ltr' },
  { name: 'confessor_name', label: 'أب الاعتراف' },
  { name: 'confessor_phone', label: 'هاتف أب الاعتراف', dir: 'ltr' },
  { name: 'guardian_type', label: 'ولي الأمر' },
  { name: 'guardian_phone', label: 'هاتف ولي الأمر', dir: 'ltr' },
  { name: 'photo_path', label: 'الصورة الشخصية', type: 'image' },
]

function Notes({ m, onClose }) {
  const { notes, reload } = useMembers()
  const list = notes.filter((n) => n.member_id === m.id)
  const [kind, setKind] = useState('call')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  async function add(e) {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    const { error } = await supabase.from('notes').insert({ member_id: m.id, kind, note: text.trim() })
    setBusy(false)
    if (error) return window.alert(error.message)
    setText('')
    reload()
  }
  return (
    <Modal title={'📝 متابعة: ' + m.full_name} onClose={onClose}>
      <form onSubmit={add} className="stack gap8">
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <textarea className="input" rows={3} style={{ height: 'auto', padding: 12 }} placeholder="تم الاتصال به، ظروفه..." value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-p btn-sm" disabled={busy}>حفظ الملاحظة</button>
      </form>
      <div className="stack gap8" style={{ marginTop: 14 }}>
        {!list.length && <p className="small muted">لا توجد متابعات بعد.</p>}
        {list.map((n) => (
          <div key={n.id} className="card" style={{ padding: 10 }}>
            <div className="small"><b>{KINDS[n.kind] || n.kind}</b> · <span className="muted">{dt(n.created_at)}</span></div>
            <div className="small" style={{ whiteSpace: 'pre-wrap' }}>{n.note}</div>
            <Btn onClick={async () => { if (await ask('حذف الملاحظة؟')) { await supabase.from('notes').delete().eq('id', n.id); reload() } }}>حذف</Btn>
          </div>
        ))}
      </div>
    </Modal>
  )
}

function Details({ m, onClose }) {
  const rows = [
    ['الهاتف', m.phone], ['الإيميل', m.email], ['الفرقة / القسم', [m.year, m.department, m.section].filter(Boolean).join(' / ')], ['الميلاد', m.birth_date],
    ['الطائفة', m.denomination], ['المحافظة', m.governorate], ['المركز / الحي', m.district], ['القرية', m.village],
    ['السكن', m.housing_name], ['وصف السكن', m.housing_desc], ['صاحب السكن', [m.landlord_name, m.landlord_phone].filter(Boolean).join(' - ')],
    ['أب الاعتراف', [m.confessor_name, m.confessor_phone].filter(Boolean).join(' - ')], ['ولي الأمر', [m.guardian_type, m.guardian_phone].filter(Boolean).join(' - ')],
    ['سنة الانضمام', m.joined_year], ['مهارات', m.skills], ['خدمة سابقة', m.prev_service ? 'نعم' : 'لا'], ['السنة الدراسية', m.academic_year],
  ]
  return (
    <Modal title={'👁️ ' + m.full_name} onClose={onClose}>
      <div className="row gap12" style={{ marginBottom: 10 }}><Ava m={m} size={72} /></div>
      <div className="stack gap8">
        {rows.filter((r) => r[1]).map(([k, v]) => (
          <div key={k} className="row between small" style={{ gap: 10, borderBottom: '1px solid var(--line)', paddingBottom: 6 }}>
            <b>{k}</b>
            <span style={{ overflowWrap: 'anywhere', textAlign: 'end' }}>{v}</span>
          </div>
        ))}
      </div>
    </Modal>
  )
}

export function MemberCard({ m, selected, onSelect }) {
  const { reload, notes, pending, linked, act } = useMembers()
  const a = act?.[m.id]
  const [dlg, setDlg] = useState(null)
  const nc = notes.filter((n) => n.member_id === m.id).length

  async function save(v) {
    const row = {}
    MEMBER_FIELDS.forEach((f) => {
      if (f.type === 'image') return
      const x = (v[f.name] ?? '').toString().trim()
      row[f.name] = f.name === 'joined_year' ? (x ? +x : null) : x || null
    })
    row.full_name = v.full_name.trim()
    row.phone = v.phone.trim()
    row.year = v.year || m.year
    const file = v.photo_path__file
    if (file) {
      const b = await shrinkImg(file, 900)
      if (!b) throw new Error('الصورة غير مقروءة')
      const path = `${m.id}-${Date.now()}.jpg`
      const up = await supabase.storage.from('member-photos').upload(path, b, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      row.photo_path = path
    }
    const r = await supabase.from('members').update(row).eq('id', m.id).select()
    if (r.error) throw r.error
    if (!r.data?.length) throw new Error('ماتحفظش: صلاحيات الأمين')
    if (file && m.photo_path) await supabase.storage.from('member-photos').remove([m.photo_path])
    await reload()
  }

  return (
    <>
      <div className="card stack gap8" style={{ padding: 14 }}>
        <div className="row gap12" style={{ alignItems: 'center' }}>
          {onSelect && <input type="checkbox" checked={!!selected} onChange={() => onSelect(m.id)} aria-label={'تحديد ' + m.full_name} style={{ width: 20, height: 20, flex: 'none' }} />}
          <Ava m={m} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <b style={{ overflowWrap: 'anywhere' }}>{m.full_name}</b> {pending.has(m.id) ? <Tag>{m.status === 'accepted' ? 'طلب دخول' : 'جديد'}</Tag> : <Tag tone="ok">تم القبول</Tag>}
            <div className="small muted">{[m.year, m.department, m.section].filter(Boolean).join(' / ')}</div>
            {(linked.has(m.id) || !!a) && (() => {
              const live = a && a.last_ping && !a.away && Date.now() - new Date(a.last_ping).getTime() < LIVE_MS
              const seen = (a && (a.last_ping || a.last_active)) || null
              return (
                <div className="small" style={{ marginTop: 2 }}>
                  {live ? <Tag tone="ok">🟢 نشط الآن</Tag> : <Tag>⚪ مش نشط</Tag>}{' '}
                  <span className="muted">{live ? '' : seen ? 'آخر ظهور ' + agoLive(seen) : 'مسجّل دخول'}{a?.device ? (live ? '' : ' · ') + devName(a.device) : ''}</span>
                </div>
              )
            })()}
            <a className="small" dir="ltr" href={waLink(m.phone)} target="_blank" rel="noopener noreferrer">{m.phone}</a>
          </div>
        </div>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          {pending.has(m.id) && <Btn kind="p" onClick={async () => { const { error } = await supabase.rpc('staff_approve_member', { p_id: m.id }); if (error) return window.alert(error.message); reload() }}>قبول</Btn>}
          <Btn onClick={() => setDlg('d')}>👁️ تفاصيل</Btn>
          <Btn onClick={() => setDlg('e')}>تعديل</Btn>
          <Btn onClick={() => setDlg('n')}>📝 متابعة{nc ? ` (${nc})` : ''}</Btn>
          {linked.has(m.id) && <Btn onClick={async () => {
            if (!(await ask(`تسجيل خروج ${m.full_name} من التطبيق؟ هيتفصل فوراً وهيدخل تاني بالاسم والرقم. بياناته كلها بتفضل زي ما هي.`))) return
            const { error } = await supabase.rpc('staff_logout_member', { p_id: m.id })
            if (error) return window.alert(error.message)
            reload()
          }}>🚪 تسجيل خروج</Btn>}
          {linked.has(m.id) && <Btn onClick={async () => {
            if (!(await ask(`فك ربط جهاز ${m.full_name}؟ الجهاز بس هيتفصل. العضو وكل بياناته بتفضل زي ما هي، وتقدر تدخل من أي جهاز بالاسم والرقم.`))) return
            const { error } = await supabase.rpc('staff_release_device', { p_id: m.id })
            if (error) return window.alert(error.message)
            reload()
          }}>{pending.has(m.id) ? 'إلغاء الطلب (من غير حذف العضو)' : 'فك ربط الجهاز'}</Btn>}
          <Btn onClick={() => setDlg('grad')}>🎓 تخريج</Btn>
          <Btn onClick={() => setDlg('exp')}>⬇️ نسخة من بياناته</Btn>
          <Btn onClick={() => setDlg('del')}>🗑 حذف بياناته</Btn>
        </div>
      </div>
      {dlg === 'grad' && <GraduateDialog members={[m]} onClose={() => setDlg(null)} onDone={reload} />}
      {dlg === 'exp' && <ExportDialog members={[m]} onClose={() => setDlg(null)} />}
      {dlg === 'del' && <DeleteDialog members={[m]} onClose={() => setDlg(null)} onDone={reload} />}
      {dlg === 'd' && <Details m={m} onClose={() => setDlg(null)} />}
      {dlg === 'n' && <Notes m={m} onClose={() => setDlg(null)} />}
      {dlg === 'e' && <FormDialog title="✏️ تعديل بيانات العضو" fields={MEMBER_FIELDS} initial={m} onSave={save} onClose={() => setDlg(null)} />}
    </>
  )
}

function Gate({ children }) {
  const { loading, error } = useMembers()
  if (error || loading) return <Loading loading={loading} error={error} />
  return children
}

function Chips({ items, cur, onPick }) {
  return (
    <div className="row gap8" style={{ flexWrap: 'wrap' }}>
      {items.map(([k, l, n]) => (
        <button key={k} type="button" className={'chip' + (cur === k ? ' on' : '')} onClick={() => onPick(k)}>{l} ({n})</button>
      ))}
    </div>
  )
}

function AllInner() {
  const { all, pending, reload, devReqs, linked, act } = useMembers()
  const [q, setQ] = useState('')
  const [st, setSt] = useState('all')
  const [yr, setYr] = useState('')
  const [sel, setSel] = useState(() => new Set())
  const staffOnly = useStaffOnly()
  const toggle = (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  // آخر دخول: نفس بيانات كارت «نشطين دلوقت» (نبضة العضو كل ٤٥ ثانية) — مفيش أي تغيير في الجداول
  const seenOf = (id) => {
    const a = act?.[id]
    if (!a) return 0
    const t = new Date(a.last_ping || a.last_active || 0).getTime()
    return Number.isFinite(t) ? t : 0
  }
  const seenN = all.filter((m) => seenOf(m.id) > 0).length
  const list = all
    .filter((m) => {
      if (st === 'all') return true
      if (st === 'in') return linked.has(m.id)
      if (st === 'new') return pending.has(m.id)
      if (st === 'seen') return seenOf(m.id) > 0
      return !pending.has(m.id)
    })
    .filter((m) => !yr || nk(m.year) === nk(yr))
    .filter((m) => !q.trim() || [m.full_name, m.phone, m.email].some((x) => (x || '').includes(q.trim())))
  if (st === 'seen') list.sort((a, b) => seenOf(b.id) - seenOf(a.id))
  const selMembers = list.filter((m) => sel.has(m.id))
  const allOn = list.length > 0 && selMembers.length === list.length
  return (
    <div className="stack gap12">
      <ActiveNow />
      <CardPdfExport members={all} />
      <input className="input" type="search" placeholder="ابحث بالاسم أو الهاتف أو الإيميل" value={q} onChange={(e) => setQ(e.target.value)} />
      <Chips cur={st} onPick={setSt} items={[['all', 'الكل', all.length], ['seen', '🕒 آخر دخول', seenN], ['new', 'طلبات المراجعة', all.filter((m) => pending.has(m.id)).length], ['ok', 'مقبول', all.filter((m) => !pending.has(m.id)).length], ['in', 'داخلين التطبيق', all.filter((m) => linked.has(m.id)).length]]} />
      {st === 'seen' && (
        <p className="small muted" style={{ margin: 0 }}>
          مرتبين من الأحدث للأقدم — «آخر ظهور» بيتحدّث لوحده كل ٣٠ ثانية. اللي مدخلش التطبيق ولا مرة: {all.length - seenN}
        </p>
      )}
      <Chips cur={yr} onPick={(k) => setYr(yr === k ? '' : k)} items={YEARS.map((y) => [y, y, all.filter((m) => nk(m.year) === nk(y)).length])} />
      {st === 'new' && devReqs.map((d) => (
        <div key={d.id} className="card stack gap8" style={{ padding: 14 }}>
          <div><b>{d.full_name}</b> <Tag>جهاز جديد</Tag></div>
          <div className="small muted">طلب الدخول من موبايل تاني ({dt(d.created_at)})</div>
          <div className="row gap8">
            <Btn kind="p" onClick={async () => { if (!(await ask(`السماح لـ ${d.full_name} بالدخول من الجهاز الجديد؟ الجهاز القديم هيتفصل.`))) return; const { error } = await supabase.rpc('staff_decide_device', { p_id: d.id, p_allow: true }); if (error) return window.alert(error.message); reload() }}>سماح</Btn>
            <Btn onClick={async () => { const { error } = await supabase.rpc('staff_decide_device', { p_id: d.id, p_allow: false }); if (error) return window.alert(error.message); reload() }}>رفض</Btn>
          </div>
        </div>
      ))}
      {st === 'new' && (
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          {!!list.length && <Btn kind="p" onClick={async () => { if (!(await ask(`قبول كل الطلبات المعروضة (${pending.size})؟`))) return; const { error } = await supabase.rpc('staff_approve_requests'); if (error) return window.alert(error.message); reload() }}>قبول الكل ({pending.size})</Btn>}
          <Btn onClick={async () => { if (!(await ask('اعتماد دخول كل الأعضاء المقبولين حالياً مرة واحدة؟'))) return; const { error } = await supabase.rpc('staff_approve_all_members'); if (error) return window.alert(error.message); reload() }}>اعتماد كل الأعضاء الحاليين</Btn>
        </div>
      )}
      {!list.length && (staffOnly && !all.length ? <NoAssignedNote /> : <p className="small muted">لا يوجد أعضاء هنا بعد.</p>)}
      {!!list.length && (
        <label className="row gap8 small" style={{ alignItems: 'center' }}>
          <input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set(list.map((m) => m.id)))} style={{ width: 20, height: 20 }} />
          تحديد الكل ({list.length}) — للتخريج أو النسخة أو الحذف بالجملة
        </label>
      )}
      {!!selMembers.length && <BulkBar members={selMembers} onClear={() => setSel(new Set())} onDone={reload} />}
      {list.map((m) => <MemberCard key={m.id} m={m} selected={sel.has(m.id)} onSelect={toggle} />)}
    </div>
  )
}

// تصدير كروت كل الأعضاء في ملف PDF واحد: كل كارت صورة على ورقة A4، ٩ كروت في الصفحة.
// الكروت بتتعمل هنا في المتصفح بنفس دالة كارت العضو، فمفيش أي حاجة على السيرفر.
function imgOf(src) {
  return new Promise((res) => {
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.onload = () => res(im)
    im.onerror = () => res(null)
    im.src = src
  })
}

function CardPdfExport({ members }) {
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState(null)
  const [msg, setMsg] = useState('')

  async function run() {
    const list = (members || []).filter((m) => m.status === 'accepted')
    if (!list.length) return window.alert('مفيش أعضاء مقبولين')
    const pages = Math.ceil(list.length / CARDS_PER_PAGE)
    if (!(await ask(`تصدير كروت ${list.length} عضو في ملف PDF واحد؟\n${pages} صفحة وش + ${pages} صفحة ضهر = ${pages * 2} صفحة.\nبياخد من دقيقة لدقيقتين، ومتسيبش الصفحة.`))) return
    setBusy(true); setMsg(''); setProg({ done: 0, total: list.length })
    try {
      const QRCode = (await import('qrcode')).default
      const qrUrl = await QRCode.toDataURL(CARD_LINK, { width: 640, margin: 1, errorCorrectionLevel: 'H', color: { dark: '#2a2118', light: '#fbf7ea' } })
      const [qrImg, logoImg] = await Promise.all([imgOf(qrUrl), imgOf('/logo-192.png')])
      const cards = []
      for (let i = 0; i < list.length; i += 1) {
        const m = list[i]
        try {
          const b = await memberCardBlob({
            name: m.full_name || '',
            photo: m.photo_path ? pubUrl(m.photo_path) : null,
            qr: qrImg,
            logo: logoImg,
            number: cardNumber(m),
            joined: cardJoined(m),
            status: cardStatus(m),
          })
          if (b) cards.push({ jpeg: new Uint8Array(await b.arrayBuffer()), w: 1080, h: 680 })
        } catch { /* عضو واحد فشل مايوقفش الملف كله */ }
        setProg({ done: i + 1, total: list.length })
      }
      if (!cards.length) throw new Error('مفيش كارت اتولد')
      // ظهر واحد لكل الأعضاء — بيتولد مرة واحدة وبيتحط في كل صفحة ظهر
      let backs = null
      try {
        const bb = await memberCardBackBlob({ qr: qrImg, qrText: CARD_LINK, logo: logoImg })
        if (bb) backs = { jpeg: new Uint8Array(await bb.arrayBuffer()), w: 1080, h: 680 }
      } catch { /* لو الظهر فشل، الملف بيطلع بالوشوش بس */ }
      const pdf = cardsPdfBlob(cards, { backs })
      const url = URL.createObjectURL(pdf)
      const a = document.createElement('a')
      a.href = url
      a.download = `كروت-العضوية-${CARD_YEAR}.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 90000)
      const fp = Math.ceil(cards.length / CARDS_PER_PAGE)
      setMsg(`تم ✓ ${cards.length} كارت · ${backs ? fp * 2 : fp} صفحة${backs ? ' (وش وضهر)' : ''} · ${(pdf.size / 1048576).toFixed(1)} ميجا`)
    } catch (e) {
      setMsg('تعذر التصدير: ' + (e?.message || e))
    } finally {
      setBusy(false); setProg(null)
    }
  }

  return (
    <section className="card stack gap8" style={{ padding: 14 }}>
      <b>🪪 كروت العضوية — PDF</b>
      <span className="small muted">
        بيصدّر كارت كل عضو مقبول في ملف واحد: ورقة A4 أفقية فيها ٩ كروت بمقاس ٨٥.٦×٥٤ مم
        (مقاس كارت البنك) مع خط قص رفيع حوالين كل كارت، وكل صفحة وش وراها صفحة ضهر
        بأعمدة معكوسة عشان الطباعة على الوشين تتطابق. الكارت اللي مالوش صورة بيطلع بمونوجرام الأسرة.
      </span>
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        <Btn kind="p" disabled={busy} onClick={run}>{busy ? (prog ? `بيجهّز ${prog.done} من ${prog.total}…` : 'بيجهّز…') : 'صدّر الكروت PDF'}</Btn>
        {msg && <span className="small">{msg}</span>}
      </div>
    </section>
  )
}

export const AllTab = () => <Gate><AllInner /></Gate>

function GroupInner({ keyName }) {
  const { all } = useMembers()
  const groups = useMemo(() => {
    const g = {}
    all.forEach((m) => {
      const k = nk(m[keyName])
      if (!k) return
      ;(g[k] = g[k] || { l: m[keyName].trim(), n: [] }).n.push(m)
    })
    return g
  }, [all, keyName])
  const ks = Object.keys(groups).sort()
  const [cur, setCur] = useState('')
  const sel = cur && groups[cur] ? cur : ks[0]
  return (
    <div className="stack gap12">
      <Chips cur={sel} onPick={setCur} items={ks.map((k) => [k, groups[k].l, groups[k].n.length])} />
      {!ks.length && <p className="small muted">لا يوجد أعضاء.</p>}
      {sel && groups[sel].n.map((m) => <MemberCard key={m.id} m={m} />)}
    </div>
  )
}
export const YearsTab = () => <Gate><GroupInner keyName="year" /></Gate>
export const DeptsTab = () => <Gate><GroupInner keyName="department" /></Gate>

const FST = { talked: ['✅ اتكلمنا', 'ok'], no_answer: ['📵 مردش', ''], needs_follow: ['⚠️ محتاج متابعة', ''] }
const dayMs = 864e5
const ago = (t) => { const d = Math.floor((Date.now() - new Date(t).getTime()) / dayMs); return d <= 0 ? 'النهاردة' : d === 1 ? 'من يوم' : d === 2 ? 'من يومين' : d <= 10 ? `من ${d} أيام` : `من ${d} يوم` }
const waMsg = (m) => `سلام ونعمة يا ${(m.full_name || '').split(' ')[0]} 🌿\nوحشتنا في أسرة آڤا مينا، عامل إيه وأخبارك إيه؟ كنا حابين نطمن عليك ونسمع منك.`

function FollowRow({ x, i, miss, st, staff, amin, saveSt, reload }) {
  const { S } = useStore()
  const [vbusy, setVbusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(false)
  const [kind, setKind] = useState('call')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const m = x.m
  const tel = String(m.phone || '').replace(/[^\d+]/g, '')
  const s = st[m.id] || {}
  const days = x.l ? Math.floor((Date.now() - new Date(x.l).getTime()) / dayMs) : null
  const tone = days === null ? '#c0392b' : days > 60 ? '#c0392b' : days > 30 ? '#d68910' : 'var(--muted)'
  const due = s.next_at && s.next_at <= new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
  const sName = (e) => staff.find((p) => p.email === e)?.name || e
  async function logIt(status) {
    setBusy(true)
    if (text.trim()) {
      const { error } = await supabase.from('notes').insert({ member_id: m.id, kind, note: text.trim() })
      if (error) { setBusy(false); return window.alert(error.message) }
    }
    if (status) await saveSt(m.id, { status })
    setText('')
    setBusy(false)
    await reload()
  }
  // ملاحظة صوتية بعد الافتقاد: بتترفع على bucket «family-audio» الخاص،
  // والمسار بس بيتحفظ في صف الملاحظة (kind = voice) — مفيش أي تغيير في الجداول.
  async function saveVoice(blob, dur) {
    setVbusy(true)
    try {
      const ext = String(blob.type || '').includes('mp4') ? 'm4a' : 'webm'
      const path = 'notes/' + m.id + '-' + Date.now() + '.' + ext
      const up = await supabase.storage.from('family-audio').upload(path, blob, { contentType: blob.type || 'audio/webm' })
      if (up.error) throw up.error
      const ins = await supabase.from('notes').insert({ member_id: m.id, kind: 'voice', note: path })
      if (ins.error) throw ins.error
      await reload()
    } catch (e) {
      window.alert('مقدرتش أحفظ الملاحظة الصوتية: ' + (e && e.message ? e.message : 'اتأكد من النت وجرّب تاني'))
    }
    setVbusy(false)
  }

  return (
    <div className="card stack gap8" style={{ padding: 10 }}>
      <div className="row gap8" style={{ alignItems: 'center' }}>
        <b style={{ minWidth: 28, height: 28, borderRadius: 14, background: 'var(--gold-soft)', display: 'grid', placeItems: 'center', fontSize: 13, flex: 'none' }}>{i + 1}</b>
        <button type="button" onClick={() => setPage(true)} title="صفحة المخدوم" style={{ flex: 1, minWidth: 0, textAlign: 'start', border: 0, background: 'none', padding: 0, font: 'inherit', color: 'inherit' }}>
          <b style={{ overflowWrap: 'anywhere' }}>{m.full_name}</b>
          <div className="small" style={{ color: tone }}>{x.l ? 'آخر افتقاد ' + ago(x.l) : 'لم يُفتقد بعد'}{due ? ' · ⏰ ميعاد المتابعة' : ''}</div>
          <div className="row gap8" style={{ flexWrap: 'wrap', marginTop: 2 }}>
            {(s.status || miss) && <Tag tone={FST[s.status || 'needs_follow'][1]}>{FST[s.status || 'needs_follow'][0]}{!s.status ? ' (تلقائي)' : ''}</Tag>}
            {miss && <Tag>🚫 غاب مرتين ورا بعض</Tag>}
            {m.year && <span className="small muted">{m.year}</span>}
            {s.assigned_email && <span className="small muted">👤 {sName(s.assigned_email)}</span>}
          </div>
        </button>
        <div className="stack gap8" style={{ flex: 'none' }}>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setOpen(!open)} aria-label="سجّل افتقاد">✏️ افتقاد</button>
          {tel ? <a className="btn btn-soft btn-sm" href={'tel:' + tel} aria-label="اتصال">📞 اتصال</a> : <span className="small muted">لا رقم</span>}
          {tel ? <a className="btn btn-soft btn-sm" href={waLink(m.phone, waMsg(m))} target="_blank" rel="noopener noreferrer" aria-label="واتساب">💬 واتساب</a> : null}
        </div>
      </div>
      {open && (
        <div className="stack gap8" style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            {Object.entries(FST).map(([k, v]) => <button key={k} type="button" className={'chip' + (s.status === k ? ' on' : '')} onClick={() => saveSt(m.id, { status: s.status === k ? null : k })}>{v[0]}</button>)}
          </div>
          <div className="row gap8">
            <select className="input" style={{ width: 'auto', height: 40 }} value={kind} onChange={(e) => setKind(e.target.value)}>
              {Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <input className="input" style={{ flex: 1, height: 40 }} placeholder="ملاحظة الافتقاد..." value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {isOn(S, FT.vnote) && (
            <div className="fu-vrec">
              <Recorder maxSec={20} busy={vbusy} onSave={saveVoice} label="ملاحظة صوتية بعد الافتقاد" />
            </div>
          )}
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            <Btn kind="p" disabled={busy || !text.trim()} onClick={() => logIt(s.status || 'talked')}>سجّل الافتقاد الآن</Btn>
            <label className="small row gap8" style={{ alignItems: 'center' }}>متابعة يوم
              <input className="input" type="date" style={{ width: 'auto', height: 40 }} value={s.next_at || ''} onChange={(e) => saveSt(m.id, { next_at: e.target.value || null })} />
            </label>
          </div>
          {amin && (
            <label className="small row gap8" style={{ alignItems: 'center' }}>الخادم المسؤول
              <select className="input" style={{ width: 'auto', height: 40, flex: 1 }} value={s.assigned_email || ''} onChange={(e) => saveSt(m.id, { assigned_email: e.target.value || null })}>
                <option value="">بدون</option>
                {staff.map((p) => <option key={p.email} value={p.email}>{p.name}</option>)}
              </select>
            </label>
          )}
          <MemberCard m={m} />
        </div>
      )}
      {page && <MemberPage memberId={m.id} name={m.full_name} onClose={() => setPage(false)} />}
    </div>
  )
}

function FollowInner() {
  const { all, notes, reload } = useMembers()
  const { S } = useStore()
  const missN = Math.max(2, Number(S?.ft_miss_n) || 3)
  const [days, setDays] = useState(0)
  const [q, setQ] = useState('')
  const [yr, setYr] = useState('')
  const [sf, setSf] = useState('all')
  const [mine, setMine] = useState(false)
  const [st, setSt] = useState({})
  const [staff, setStaff] = useState([])
  const [amin, setAmin] = useState(null)
  const [me, setMe] = useState('')
  const ad = useAttendance()
  const loadSt = useCallback(async () => {
    const r = await supabase.from('follow_state').select('*')
    const o = {}
    ;(r.data || []).forEach((x) => { o[x.member_id] = x })
    setSt(o)
  }, [])
  useEffect(() => {
    loadSt()
    supabase.rpc('is_amin').then((r) => setAmin(r.data === true))
    supabase.auth.getUser().then((r) => setMe((r.data?.user?.email || '').toLowerCase()))
    ;(async () => {
      const a = await supabase.from('staff').select('email')
      const b = await supabase.from('staff_requests').select('email,full_name')
      const nm = {}
      ;(b.data || []).forEach((x) => { nm[(x.email || '').toLowerCase()] = x.full_name })
      setStaff((a.data || []).map((x) => ({ email: x.email, name: nm[(x.email || '').toLowerCase()] || x.email })))
    })()
  }, [loadSt])
  async function saveSt(id, patch) {
    const row = { member_id: id, ...patch, updated_at: new Date().toISOString(), updated_by: me }
    const { error } = await supabase.from('follow_state').upsert(row, { onConflict: 'member_id' })
    if (error) return window.alert(error.message)
    await loadSt()
  }
  const miss = (id) => attStats(memberRows(ad.events, ad.cfg, ad.att, id)).missRun >= 2
  const eff = (id) => st[id]?.status || (miss(id) ? 'needs_follow' : '')
  const lim = Date.now() - days * dayMs
  const last = (id) => notes.find((n) => n.member_id === id)?.created_at
  const isMine = (m) => (st[m.id]?.assigned_email || '').toLowerCase() === me
  const base = all.map((m) => ({ m, l: last(m.id) })).filter((x) => amin || isMine(x.m))
  const l = base
    .filter((x) => !days || !x.l || new Date(x.l).getTime() < lim)
    .filter((x) => !yr || nk(x.m.year) === nk(yr))
    .filter((x) => !mine || isMine(x.m))
    .filter((x) => sf === 'all' || (sf === 'never' ? !x.l : (sf === 'miss2' ? miss(x.m.id) : eff(x.m.id) === sf)))
    .filter((x) => !q.trim() || [x.m.full_name, x.m.phone].some((v) => (v || '').includes(q.trim())))
    .sort((a, b) => (a.l ? new Date(a.l).getTime() : 0) - (b.l ? new Date(b.l).getTime() : 0))
  const G = { 'بنت': [], 'ولد': [], none: [] }
  l.forEach((x) => (G[x.m.gender] || G.none).push(x))
  const monthAgo = Date.now() - 30 * dayMs
  const done = base.filter((x) => x.l && new Date(x.l).getTime() >= monthAgo).length
  const pct = base.length ? Math.round((done / base.length) * 100) : 0
  const dueN = base.filter((x) => st[x.m.id]?.next_at && st[x.m.id].next_at <= new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })).length
  const sec = (title, arr) => (
    <div className="stack gap8" key={title}>
      <p className="eyebrow" style={{ margin: '8px 0 0' }}>{title} ({arr.length})</p>
      {!arr.length && <p className="small muted">لا أحد هنا</p>}
      {arr.map((x, i) => <FollowRow key={x.m.id} x={x} i={i} miss={miss(x.m.id)} st={st} staff={staff} amin={amin} saveSt={saveSt} reload={reload} />)}
    </div>
  )
  return (
    <div className="stack gap12">
      <FollowSheet members={all} notes={notes} st={st} staff={staff} me={me} amin={!!amin} ad={ad} missN={missN} onDone={loadSt} />
      <div className="card stack gap8" style={{ padding: 12 }}>
        <div className="row between small"><b>افتقدنا {done} من {base.length} خلال آخر 30 يوم</b><b>{pct}%</b></div>
        <div style={{ height: 8, borderRadius: 4, background: 'var(--line)', overflow: 'hidden' }}><div style={{ width: pct + '%', height: '100%', background: 'var(--gold)' }} /></div>
        {!!dueN && <div className="small">⏰ {dueN} متابعة ميعادها جه</div>}
      </div>
      <input className="input" type="search" placeholder="ابحث بالاسم أو الرقم" value={q} onChange={(e) => setQ(e.target.value)} />
      <Chips cur={sf} onPick={setSf} items={[['all', 'الكل', base.length], ['never', 'لم يُفتقد', base.filter((x) => !x.l).length], ['miss2', 'غاب مرتين ورا بعض', base.filter((x) => miss(x.m.id)).length], ['needs_follow', 'محتاج متابعة', base.filter((x) => eff(x.m.id) === 'needs_follow').length], ['no_answer', 'مردش', base.filter((x) => st[x.m.id]?.status === 'no_answer').length], ['talked', 'اتكلمنا', base.filter((x) => st[x.m.id]?.status === 'talked').length]]} />
      <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <select className="input" style={{ width: 'auto', height: 40 }} value={yr} onChange={(e) => setYr(e.target.value)}>
          <option value="">كل الفرق</option>
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select className="input" style={{ width: 'auto', height: 40 }} value={days} onChange={(e) => setDays(+e.target.value)}>
          <option value={0}>أي مدة</option>
          {[14, 30, 60, 90].map((d) => <option key={d} value={d}>لم يُفتقد منذ {d} يوم</option>)}
        </select>
        {amin && <button type="button" className={'chip' + (mine ? ' on' : '')} onClick={() => setMine(!mine)}>أعضائي فقط</button>}
        <b className="small">{l.length} عضو</b>
      </div>
      <p className="small muted" style={{ margin: 0 }}>الأقدم افتقاداً فوق. اضغط على الاسم لتسجيل الافتقاد وتغيير الحالة{amin ? ' وتعيين خادم' : ''}.</p>
      {!amin && !base.length && <NoAssignedNote />}
      {!l.length ? (!amin && !base.length ? null : <p className="small muted">لا توجد نتائج.</p>) : <>{sec('👩 البنات', G['بنت'])}{sec('👦 الأولاد', G['ولد'])}{G.none.length ? sec('❔ النوع غير مسجل', G.none) : null}</>}
    </div>
  )
}
export const FollowTab = () => <Gate><FollowInner /></Gate>

function PhotosInner() {
  const { all, urls } = useMembers()
  const [zoom, setZoom] = useState(null)
  const by = {}
  const none = []
  all.forEach((m) => {
    if (m.birth_date) {
      const p = m.birth_date.split('-')
      ;(by[+p[1]] = by[+p[1]] || []).push({ m, d: +p[2] })
    } else none.push({ m, d: 0 })
  })
  const cell = (o) => (
    <button key={o.m.id} type="button" onClick={() => setZoom(o.m)} style={{ border: 0, background: 'none', padding: 0, width: 92, textAlign: 'center' }}>
      <Ava m={o.m} size={84} />
      <div style={{ fontWeight: 700, fontSize: 12, lineHeight: 1.3, marginTop: 4 }}>{o.m.full_name}</div>
      {o.d ? <small>{o.d}</small> : null}
    </button>
  )
  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0 }}>كل شهر لوحده حسب تاريخ الميلاد، واضغط على أي صورة تكبّرها.</p>
      {MN.map((mn, i) => {
        const l = (by[i + 1] || []).sort((a, b) => a.d - b.d)
        return (
          <div key={mn} className="card" style={{ padding: 12 }}>
            <b>شهر {i + 1} — {mn} ({l.length})</b>
            <div className="row" style={{ flexWrap: 'wrap', gap: 12, marginTop: 10 }}>{l.length ? l.map(cell) : <span className="small muted">لا يوجد أعضاء</span>}</div>
          </div>
        )
      })}
      {!!none.length && <div className="card" style={{ padding: 12 }}><b>من غير تاريخ ميلاد ({none.length})</b><div className="row" style={{ flexWrap: 'wrap', gap: 12, marginTop: 10 }}>{none.map(cell)}</div></div>}
      {zoom && (
        <Modal title={zoom.full_name} onClose={() => setZoom(null)}>
          {urls[zoom.photo_path] ? <img src={urls[zoom.photo_path]} alt="" style={{ width: '100%', maxHeight: '60vh', objectFit: 'contain', borderRadius: 12 }} /> : <p className="small muted">لا توجد صورة</p>}
          <p className="small">{[zoom.year, zoom.department, zoom.section, zoom.birth_date, zoom.phone].filter(Boolean).join(' • ')}</p>
        </Modal>
      )}
    </div>
  )
}
export const PhotosTab = () => <Gate><PhotosInner /></Gate>

const greet = (m) => `كل سنة وانت طيب يا ${m.full_name.split(' ')[0]} ❤️\nربنا يفرّح قلبك ويبارك حياتك ويحفظك قريب منه.\nأسرة آڤا مينا`

function BdInner() {
  const { all } = useMembers()
  const l = all.map((m) => ({ m, b: bdi(m) })).filter((x) => x.b).sort((a, b) => a.b.days - b.b.days)
  const no = all.length - l.length
  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0 }}>{l.length} عضو له تاريخ ميلاد{no ? `، و${no} من غير تاريخ` : ''}. مرتبين الأقرب أولاً.</p>
      {l.map(({ m, b }) => (
        <div key={m.id} className="card row gap12" style={{ padding: 12, alignItems: 'center', background: b.days === 0 ? 'var(--gold-soft)' : undefined }}>
          <div style={{ textAlign: 'center', minWidth: 46 }}><b>{b.d}</b><div className="small muted">{MN[b.mo - 1]}</div></div>
          <Ava m={m} size={40} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <b style={{ overflowWrap: 'anywhere' }}>{m.full_name}</b>
            <div className="small muted">سيُكمل {b.age} سنة {b.days === 0 ? '· 🎉 اليوم' : b.days <= 30 ? `· بعد ${b.days} يوم` : ''}</div>
          </div>
          <a className="btn btn-soft btn-sm" href={waLink(m.phone, greet(m))} target="_blank" rel="noopener noreferrer">🎂 تهنئة</a>
        </div>
      ))}
    </div>
  )
}
export const BirthdaysTab = () => <Gate><BdInner /></Gate>

function OverInner({ go }) {
  const { all, grads, notes, pending, devReqs } = useMembers()
  const [pr, setPr] = useState(0)
  useEffect(() => {
    supabase.from('prayers').select('id', { count: 'exact', head: true }).eq('status', 'new').then((r) => setPr(r.count || 0))
  }, [])
  const wk = all.map((m) => ({ m, b: bdi(m) })).filter((x) => x.b && x.b.days <= 7).sort((a, b) => a.b.days - b.b.days)
  const np = all.filter((m) => pending.has(m.id)).length
  const nop = all.filter((m) => !m.photo_path).length
  const yc = YEARS.map((y) => [y, all.filter((m) => nk(m.year) === nk(y)).length])
  const stat = (n, l) => (
    <div className="card" style={{ padding: 12, textAlign: 'center' }}><b style={{ fontSize: 22 }}>{n}</b><div className="small muted">{l}</div></div>
  )
  return (
    <div className="stack gap12">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 10 }}>
        {stat(all.length, 'أعضاء نشطين')}{stat(np, 'جدد مستنيين القبول')}{stat(grads.length, 'متخرجين')}{stat(pr, 'طلبات صلاة جديدة')}
      </div>
      <div className="card stack gap8" style={{ padding: 14 }}>
        <b>تنبيهات</b>
        {!!np && <div className="small">🆕 <b>{np}</b> عضو جديد مستني قبولك <Btn onClick={() => go('all')}>افتح</Btn></div>}
        {!!devReqs.length && <div className="small">📱 <b>{devReqs.length}</b> طلب دخول من جهاز جديد <Btn onClick={() => go('all')}>افتح</Btn></div>}
        {!!pr && <div className="small">🙏 <b>{pr}</b> طلب صلاة جديد <Btn onClick={() => go('pr')}>افتح</Btn></div>}
        {!!wk.length && <div className="small">🎂 أعياد ميلاد الأسبوع: {wk.map((x) => x.m.full_name + (x.b.days === 0 ? ' (اليوم)' : ` (بعد ${x.b.days} يوم)`)).join('، ')}</div>}
        {!!nop && <div className="small">📷 <b>{nop}</b> عضو من غير صورة</div>}
        {!np && !pr && !wk.length && !nop && !devReqs.length && <div className="small muted">لا توجد تنبيهات 👏</div>}
      </div>
      <div className="card" style={{ padding: 14 }}>
        <b>الأعضاء حسب الفرقة</b>
        <div className="small" style={{ marginTop: 6 }}>{yc.map(([y, n]) => `${y}: ${n}`).join(' · ')}</div>
      </div>
      <div className="card" style={{ padding: 14 }}><b>متابعات مسجلة</b><div className="small muted">{notes.length} ملاحظة افتقاد</div></div>
    </div>
  )
}
export const OverviewTab = (p) => <Gate><OverInner {...p} /></Gate>

const acYear = (d) => {
  const y = d.getFullYear()
  const s = d.getMonth() >= 8 ? y : y - 1
  return `${s}/${s + 1}`
}

function GradsInner() {
  const { all, grads, reload } = useMembers()
  const [y, setY] = useState(acYear(new Date()))
  const [busy, setBusy] = useState(false)
  const [sel, setSel] = useState(() => new Set())
  const [dlg, setDlg] = useState(null)
  const toggle = (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const selMembers = grads.filter((m) => sel.has(m.id))
  const selAll = grads.length > 0 && selMembers.length === grads.length
  const yrs = {}
  all.concat(grads).forEach((m) => {
    const k = m.academic_year || '—'
    yrs[k] = (yrs[k] || 0) + 1
  })
  async function promote() {
    if (!/^\d{4}\/\d{4}$/.test(y.trim())) return window.alert('اكتب السنة بالشكل 2027/2028')
    const toMove = all.filter((m) => m.academic_year && m.academic_year < y.trim()).length
    const toGrad = all.filter((m) => m.year === 'الرابعة' && m.academic_year && m.academic_year < y.trim()).length
    if (!toMove) return window.alert('لا يوجد أعضاء يحتاجون إلى ترقية للسنة ' + y + '. إما أن الترقية تمت من قبل، وإما أن السنة غير صحيحة.')
    if (!(await ask(`سيُرقّى ${toMove} عضو، ومنهم ${toGrad} سيتخرجون. لا يمكن التراجع عن الترقية. هل أنت متأكد؟`))) return
    if (window.prompt('اكتب كلمة ترقية للتأكيد:') !== 'ترقية') return
    setBusy(true)
    const r = await supabase.rpc('promote_academic_year', { p_new_year: y.trim() })
    setBusy(false)
    if (r.error) return window.alert('ماتمش الترقية: ' + r.error.message)
    window.alert(`تمت الترقية: ${r.data.promoted} عضو رُقّي، و${r.data.graduated} تخرّجوا.`)
    reload()
  }
  return (
    <div className="stack gap12">
      <div className="card stack gap8" style={{ padding: 14 }}>
        <b>🎓 ترقية السنة الدراسية</b>
        <p className="small muted" style={{ margin: 0 }}>الأعداد حسب السنة الدراسية: {Object.keys(yrs).sort().map((k) => `${k} (${yrs[k]})`).join(' · ')}</p>
        <label className="label" htmlFor="promy">السنة الدراسية التي تبدأ</label>
        <input id="promy" className="input" dir="ltr" value={y} onChange={(e) => setY(e.target.value)} placeholder="2027/2028" />
        <Btn kind="p" onClick={promote} disabled={busy}>🎓 ترقية الأعضاء</Btn>
        <p className="small muted" style={{ margin: 0 }}>نفّذها مرة واحدة في بداية السنة (سبتمبر). تصبح الأولى ثانية، والثانية ثالثة، والثالثة رابعة، ويتخرج طلاب الرابعة. خذ نسخة احتياطية قبلها.</p>
      </div>
      <b>🎓 المتخرجين ({grads.length})</b>
      {!grads.length && <p className="small muted">لا يوجد متخرجون بعد. ستظهر هنا أول ترقية للرابعة.</p>}
      {!!grads.length && (
        <label className="row gap8 small" style={{ alignItems: 'center' }}>
          <input type="checkbox" checked={selAll} onChange={() => setSel(selAll ? new Set() : new Set(grads.map((m) => m.id)))} style={{ width: 20, height: 20 }} />
          تحديد كل المتخرجين ({grads.length})
        </label>
      )}
      {!!selMembers.length && <BulkBar members={selMembers} onClear={() => setSel(new Set())} onDone={reload} />}
      {[...grads].sort((a, b) => String(a.full_name).localeCompare(String(b.full_name), 'ar')).map((m) => (
        <div key={m.id} className="card stack gap8" style={{ padding: 10 }}>
          <div className="row between small" style={{ gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={sel.has(m.id)} onChange={() => toggle(m.id)} aria-label={'تحديد ' + m.full_name} style={{ width: 20, height: 20, flex: 'none' }} />
            <span style={{ flex: 1, minWidth: 0 }}><b>{m.full_name}</b> · {m.department || ''}</span>
            <span dir="ltr" className="muted">{m.phone} · {m.graduated_year}</span>
          </div>
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            <Btn onClick={() => setDlg({ t: 'exp', m })}>⬇️ نسخة</Btn>
            <Btn onClick={() => setDlg({ t: 'del', m })}>🗑 حذف بياناته</Btn>
            <Btn onClick={async () => { if (!(await ask(`إرجاع ${m.full_name} لقائمة الأعضاء النشطين؟`))) return; try { await ungraduateOne(m.id); reload() } catch (e) { window.alert(e.message) } }}>↩️ رجّعه نشط</Btn>
          </div>
        </div>
      ))}
      {dlg?.t === 'exp' && <ExportDialog members={[dlg.m]} onClose={() => setDlg(null)} />}
      {dlg?.t === 'del' && <DeleteDialog members={[dlg.m]} onClose={() => setDlg(null)} onDone={reload} />}
    </div>
  )
}
export const GradsTab = () => <Gate><GradsInner /></Gate>
