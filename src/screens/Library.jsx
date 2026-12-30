import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { supabase, isConfigured } from '../lib/supabase.js'
import { media } from '../lib/settings.js'
import { safeHref } from '../lib/href.js'
import { useMe } from '../lib/member.js'
import { Icon, Skeleton, EmptyState } from '../components/ui.jsx'

const KIND_ICO = { file: '📄', link: '🔗', video: '🎬', audio: '🎧' }
const WEEK = 7 * 864e5
const CACHE = 'ava-lib-offline'

function fmtDur(s) {
  const n = Math.round(+s || 0)
  if (!n) return ''
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`
}
const isNew = (r) => Date.now() - new Date(r.created_at).getTime() < WEEK
const urlOf = (r) => r.url || (r.path ? media(r.path) : '')
const isListen = (r) => r.kind === 'audio' || r.section_key === 'hymns' || r.section_key === 'melodies'
const isWatch = (r) => r.kind === 'video' && !isListen(r)
const verb = (r) => (isListen(r) ? 'اسمعه' : isWatch(r) ? 'شوفه' : 'اقرأه')
const isPdf = (r) => /\.pdf($|\?)/i.test(r.path || r.url || '')

async function offlineHas(u) {
  try { return !!(await (await caches.open(CACHE)).match(u)) } catch { return false }
}

function Stars({ value = 0, onPick, size = 22 }) {
  return (
    <span style={{ display: 'inline-flex', gap: 2, direction: 'ltr' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onPick} onClick={() => onPick?.(n)} aria-label={`${n}`}
          style={{ background: 'none', border: 0, padding: 0, fontSize: size, lineHeight: 1, color: n <= Math.round(value) ? '#b8893a' : '#d8cfbd', cursor: onPick ? 'pointer' : 'default' }}>★</button>
      ))}
    </span>
  )
}

function ItemCard({ r, onOpen, rating, secLabel, prog }) {
  return (
    <button type="button" className="card" onClick={() => onOpen(r)} style={{ padding: 14, textAlign: 'start', width: '100%', display: 'block' }}>
      <div className="row" style={{ gap: 12, alignItems: 'center' }}>
        <span style={{ fontSize: 26 }}>{KIND_ICO[r.kind] || '📄'}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="h3" style={{ margin: 0 }}>
            {r.title} {isNew(r) && <span className="tag" style={{ marginInlineStart: 6 }}>جديد</span>}
          </p>
          <p className="small muted" style={{ margin: '3px 0 0' }}>
            {[secLabel, r.speaker, fmtDur(r.duration_sec)].filter(Boolean).join(' · ')}
            {rating ? ` · ★ ${rating.avg} (${rating.n})` : ''}
            {prog?.page > 1 ? ` · وقفت عند صفحة ${prog.page}` : prog?.pos_sec > 5 ? ` · وقفت عند ${fmtDur(prog.pos_sec)}` : ''}
          </p>
        </div>
      </div>
    </button>
  )
}

function ItemSheet({ r, onClose, uid, me, marks, toggleMark, prog, saveProg, secLabel, subLabel }) {
  const { isAdmin } = useStore()
  const [reviews, setReviews] = useState([])
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const [msg, setMsg] = useState('')
  const [off, setOff] = useState(false)
  const [busy, setBusy] = useState(false)
  const [page, setPage] = useState(prog?.page || 0)
  const [blobUrl, setBlobUrl] = useState('')
  const audioRef = useRef(null)
  const lastSave = useRef(0)
  const u = urlOf(r)
  const canOffline = !!r.path && r.offline_ok !== false

  const loadReviews = useCallback(async () => {
    const { data } = await supabase.from('lib_reviews').select('user_id,stars,comment,author,created_at,hidden').eq('item_id', r.id).order('created_at', { ascending: false })
    setReviews(data || [])
    const mine = (data || []).find((x) => x.user_id === uid)
    if (mine) { setStars(mine.stars || 0); setComment(mine.comment || '') }
  }, [r.id, uid])

  useEffect(() => {
    loadReviews()
    offlineHas(u).then((h) => { setOff(h); if (h && (r.kind === 'audio' || r.kind === 'video') && !navigator.onLine) caches.open(CACHE).then((c) => c.match(u)).then((m) => m && m.blob()).then((b) => b && setBlobUrl(URL.createObjectURL(b))).catch(() => {}) })
    // تسجيل المشاهدة (للإحصائيات + الأكثر قراءة)
    supabase.from('lib_views').insert({ item_id: r.id, user_id: uid || null }).then(() => {})
    if (uid) saveProg(r.id, { page: prog?.page || 0, pos_sec: prog?.pos_sec || 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.id])

  const download = async () => {
    setBusy(true); setMsg('')
    try {
      const c = await caches.open(CACHE)
      const res = await fetch(u)
      if (!res.ok) throw new Error('x')
      await c.put(u, res)
      setOff(true); setMsg('اتحمّل — هتقدر تفتحه من غير نت')
    } catch { setMsg('التحميل فشل، جرّب تاني') }
    setBusy(false)
  }
  const rmOffline = async () => { try { await (await caches.open(CACHE)).delete(u) } catch { /* */ } setOff(false); setBlobUrl(''); setMsg('اتمسح من الجهاز') }
  const openOffline = async () => {
    try {
      const m = await (await caches.open(CACHE)).match(u)
      if (!m) return
      setBlobUrl(URL.createObjectURL(await m.blob()))
    } catch { /* */ }
  }

  const sendReview = async () => {
    if (!uid) return setMsg('سجّل دخول الأول')
    if (!stars && !comment.trim()) return setMsg('اختار نجوم أو اكتب تعليق')
    const author = (me?.full_name || '').split(' ').slice(0, 3).join(' ') || 'عضو'
    const row = { user_id: uid, item_id: r.id, stars: stars || null, comment: comment.trim() || null, author, hidden: false }
    const { error } = await supabase.from('lib_reviews').upsert(row, { onConflict: 'user_id,item_id' })
    setMsg(error ? 'مقدرناش نحفظ، جرّب تاني' : 'شكرًا على رأيك 🌿')
    if (!error) loadReviews()
  }
  const hideReview = async (x) => {
    await supabase.from('lib_reviews').update({ hidden: !x.hidden }).eq('item_id', r.id).eq('user_id', x.user_id)
    loadReviews()
  }

  const onTime = () => {
    const el = audioRef.current
    if (!el || !uid) return
    const now = Date.now()
    if (now - lastSave.current < 5000) return
    lastSave.current = now
    saveProg(r.id, { page: 0, pos_sec: Math.floor(el.currentTime) })
  }
  const onMeta = () => { if (audioRef.current && prog?.pos_sec > 5) audioRef.current.currentTime = prog.pos_sec }

  const savePage = (n) => { setPage(n); if (uid) saveProg(r.id, { page: n, pos_sec: 0 }) }
  const safeU = safeHref(u)
  const href = safeU && isPdf(r) && page > 1 ? `${safeU}#page=${page}` : safeU
  const isFav = marks.some((m) => m.item_id === r.id && m.kind === 'fav')
  const isLater = marks.some((m) => m.item_id === r.id && m.kind === 'later')
  const media_ = blobUrl || u

  return (
    <>
      <div className="sheet-back" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={r.title} style={{ maxHeight: '88%', overflowY: 'auto', paddingBottom: 110 }}>
        <div className="sheet-grip" />
        <p className="eyebrow" style={{ margin: 0 }}>{[secLabel, subLabel].filter(Boolean).join(' · ')}</p>
        <h2 className="h3" style={{ margin: '4px 0 6px', fontSize: 19 }}>{r.title}</h2>
        {r.description && <p className="small muted" style={{ margin: '0 0 10px' }}>{r.description}</p>}
        {r.audience !== 'all' && <p className="small" style={{ margin: '0 0 8px' }}><span className="tag">{r.audience === 'servants' ? 'للخدام فقط' : 'للأعضاء فقط'}</span></p>}

        {r.kind === 'audio' && r.path && (
          <audio ref={audioRef} controls preload="metadata" src={media_} onTimeUpdate={onTime} onLoadedMetadata={onMeta} style={{ width: '100%', margin: '6px 0 10px' }} />
        )}
        {r.kind === 'video' && r.path && (
          <video controls preload="metadata" src={media_} style={{ width: '100%', borderRadius: 12, margin: '6px 0 10px' }} onTimeUpdate={(e) => { const n = Date.now(); if (uid && n - lastSave.current > 5000) { lastSave.current = n; saveProg(r.id, { page: 0, pos_sec: Math.floor(e.currentTarget.currentTime) }) } }} onLoadedMetadata={(e) => { if (prog?.pos_sec > 5) e.currentTarget.currentTime = prog.pos_sec }} />
        )}

        <div className="row gap8" style={{ flexWrap: 'wrap', margin: '6px 0' }}>
          {(r.kind === 'file' || r.kind === 'link' || !r.kind || (r.kind === 'video' && !r.path)) && safeU && (
            <a className="btn btn-p btn-sm" href={href} target="_blank" rel="noopener noreferrer">{prog?.page > 1 && isPdf(r) ? `كمّل من صفحة ${page}` : 'فتح'}</a>
          )}
          {off && !blobUrl && r.kind !== 'audio' && r.kind !== 'video' && <button type="button" className="btn btn-soft btn-sm" onClick={openOffline}>فتح النسخة المحمّلة</button>}
          {blobUrl && <a className="btn btn-p btn-sm" href={blobUrl} target="_blank" rel="noopener noreferrer">افتح الملف</a>}
          {canOffline && !off && <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={download}>{busy ? '...' : isListen(r) ? '⬇ تحميل للسماع بدون نت' : '⬇ تحميل للقراءة بدون نت'}</button>}
          {canOffline && off && <button type="button" className="btn btn-ghost btn-sm" onClick={rmOffline}>مسح من الجهاز</button>}
        </div>

        {isPdf(r) && uid && (
          <div className="row gap8" style={{ alignItems: 'center', margin: '8px 0' }}>
            <span className="small muted">وقفت عند صفحة</span>
            <input className="input" type="number" min="0" inputMode="numeric" dir="ltr" style={{ width: 80, padding: '6px 10px' }} value={page || ''} onChange={(e) => setPage(+e.target.value || 0)} onBlur={() => savePage(page)} />
          </div>
        )}

        <div className="row gap8" style={{ margin: '8px 0' }}>
          <button type="button" className={`chip ${isFav ? 'on' : ''}`} onClick={() => toggleMark(r.id, 'fav')}>{isFav ? '♥ في المفضلة' : '♡ مفضلة'}</button>
          <button type="button" className={`chip ${isLater ? 'on' : ''}`} onClick={() => toggleMark(r.id, 'later')}>{isLater ? `🔖 ${isListen(r) ? 'هسمعه' : isWatch(r) ? 'هشوفه' : 'هقراه'} بعدين` : `🔖 ${verb(r)} بعدين`}</button>
        </div>

        <div className="card" style={{ padding: 12, margin: '10px 0' }}>
          <p className="small" style={{ margin: '0 0 6px', fontWeight: 700 }}>تقييمك وتعليقك</p>
          <Stars value={stars} onPick={setStars} />
          <textarea className="input" rows={2} maxLength={500} placeholder="اكتب تعليقك (اختياري)" value={comment} onChange={(e) => setComment(e.target.value)} style={{ marginTop: 8 }} />
          <button type="button" className="btn btn-p btn-sm" style={{ marginTop: 8 }} onClick={sendReview}>إرسال</button>
        </div>
        {msg && <p className="small" style={{ margin: '4px 0' }}>{msg}</p>}
        {reviews.filter((x) => x.comment && (!x.hidden || isAdmin)).map((x) => (
          <div key={x.user_id} className="small" style={{ padding: '8px 0', borderTop: '1px solid var(--line, #e7dfcf)', opacity: x.hidden ? 0.5 : 1 }}>
            <b>{x.author || 'عضو'}</b> <Stars value={x.stars || 0} size={13} />
            <div>{x.comment}</div>
            {isAdmin && <button type="button" className="btn btn-ghost btn-sm" onClick={() => hideReview(x)}>{x.hidden ? 'إظهار' : 'إخفاء'}</button>}
          </div>
        ))}
        <button type="button" className="btn btn-soft" style={{ width: '100%', marginTop: 12 }} onClick={onClose}>إغلاق</button>
      </div>
    </>
  )
}

export function Library({ onBack }) {
  const { session, lang } = useStore()
  const { me } = useMe()
  const uid = session?.user?.id || null
  const [loading, setLoading] = useState(true)
  const [secs, setSecs] = useState([])
  const [subs, setSubs] = useState([])
  const [items, setItems] = useState([])
  const [marks, setMarks] = useState([])
  const [progs, setProgs] = useState([])
  const [ratings, setRatings] = useState({})
  const [top, setTop] = useState([])
  const [stack, setStack] = useState([]) // {t:'teams'} | {t:'sec',key} | {t:'list',k}
  const [sub, setSub] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const itemsRef = useRef([])
  itemsRef.current = items
  useEffect(() => {
    const h = () => setTimeout(() => { try { const gid = sessionStorage.getItem('ava_go_item'); const hit = gid && itemsRef.current.find((r) => r.id === gid); if (hit) { sessionStorage.removeItem('ava_go_item'); setOpen(hit) } } catch { /* ignore */ } }, 300)
    window.addEventListener('ava-go', h)
    return () => window.removeEventListener('ava-go', h)
  }, [])

  useEffect(() => {
    const h = () => { try { const k = sessionStorage.getItem('ava_go_sec'); if (k) { sessionStorage.removeItem('ava_go_sec'); setQ(''); setSub(''); setStack([{ t: 'sec', key: k }]) } } catch { /* ignore */ } }
    h()
    window.addEventListener('ava-go-sec', h)
    return () => window.removeEventListener('ava-go-sec', h)
  }, [])

  const load = useCallback(async () => {
    if (!isConfigured || !supabase) { setLoading(false); return }
    const [a, b, c, d, e, f, g] = await Promise.all([
      supabase.from('lib_sections').select('*').order('sort'),
      supabase.from('resource_items').select('*').order('created_at', { ascending: false }),
      uid ? supabase.from('lib_marks').select('item_id,kind') : { data: [] },
      uid ? supabase.from('lib_progress').select('item_id,page,pos_sec,updated_at').order('updated_at', { ascending: false }) : { data: [] },
      supabase.rpc('lib_ratings'),
      supabase.rpc('lib_top', { p_days: 30 }),
      supabase.from('lib_subs').select('*').order('sort'),
    ])
    setSubs(g.data || [])
    setSecs(a.data || [])
    setItems((b.data || []).filter((r) => !r.hidden))
    try { const gid = sessionStorage.getItem('ava_go_item'); if (gid) { sessionStorage.removeItem('ava_go_item'); const hit = (b.data || []).find((r) => r.id === gid); if (hit) setOpen(hit) } } catch { /* ignore */ }
    setMarks(c.data || [])
    setProgs(d.data || [])
    setRatings(Object.fromEntries((e.data || []).map((x) => [x.item_id, x])))
    setTop(f.data || [])
    setLoading(false)
  }, [uid])
  useEffect(() => { load() }, [load])

  const secBy = useMemo(() => Object.fromEntries(secs.map((s) => [s.key, s])), [secs])
  const label = (s) => (lang === 'en' && s?.label_en ? s.label_en : s?.label)
  const secLabel = (r) => label(secBy[r.section_key])
  const progBy = useMemo(() => Object.fromEntries(progs.map((p) => [p.item_id, p])), [progs])
  const itemBy = useMemo(() => Object.fromEntries(items.map((r) => [r.id, r])), [items])

  const toggleMark = async (id, kind) => {
    if (!uid) return window.alert('سجّل دخول الأول')
    const has = marks.some((m) => m.item_id === id && m.kind === kind)
    setMarks((m) => (has ? m.filter((x) => !(x.item_id === id && x.kind === kind)) : [...m, { item_id: id, kind }]))
    if (has) await supabase.from('lib_marks').delete().eq('item_id', id).eq('kind', kind).eq('user_id', uid)
    else await supabase.from('lib_marks').insert({ item_id: id, kind, user_id: uid })
  }
  const saveProg = async (id, v) => {
    if (!uid) return
    const row = { user_id: uid, item_id: id, page: v.page || 0, pos_sec: v.pos_sec || 0, updated_at: new Date().toISOString() }
    setProgs((p) => [row, ...p.filter((x) => x.item_id !== id)])
    await supabase.from('lib_progress').upsert(row, { onConflict: 'user_id,item_id' })
  }

  const cur = stack[stack.length - 1]
  const back = () => (stack.length ? setStack((s) => s.slice(0, -1)) : onBack())
  const go = (n) => { setQ(''); setSub(''); setStack((s) => [...s, n]) }
  const card = (r) => <ItemCard key={r.id} r={r} onOpen={setOpen} rating={ratings[r.id]} secLabel={secLabel(r)} prog={progBy[r.id]} />
  const count = (k) => items.filter((r) => r.section_key === k).length
  const teams = secs.filter((s) => s.grp === 'teams')
  const others = secs.filter((s) => !s.grp)
  const teamCount = items.filter((r) => teams.some((s) => s.key === r.section_key)).length

  const ql = q.trim().toLowerCase()
  const searching = ql.length > 0
  const hits = searching ? items.filter((r) => `${r.title} ${r.description || ''} ${r.speaker || ''}`.toLowerCase().includes(ql)) : []

  const continueItems = progs.map((p) => itemBy[p.item_id]).filter(Boolean).filter((r) => { const p = progBy[r.id]; return p.page > 1 || p.pos_sec > 5 }).slice(0, 4)
  const newItems = items.filter(isNew).slice(0, 6)
  const topItems = top.map((t) => itemBy[t.item_id]).filter(Boolean).slice(0, 5)

  let title = 'المكتبة'
  if (cur?.t === 'teams') title = 'الفرق'
  if (cur?.t === 'sec') title = label(secBy[cur.key]) || 'المكتبة'
  if (cur?.t === 'list') title = { fav: 'المفضلة', later: 'بعدين (اقرأ / اسمع)', new: 'جديد هذا الأسبوع', top: 'الأكثر اطلاعاً', cont: 'كمّل من حيث وقفت' }[cur.k]

  const Tile = ({ s, n, onClick }) => (
    <button type="button" className="card" onClick={onClick} style={{ padding: 14, textAlign: 'center' }}>
      <div style={{ fontSize: 26 }}>{s.icon && s.icon.length < 3 && /\d/.test(s.icon) ? <b>{s.icon}</b> : s.icon || '📁'}</div>
      <p className="h3" style={{ margin: '4px 0 0', fontSize: 15 }}>{label(s)}</p>
      <p className="small muted" style={{ margin: 0 }}>{n} عنصر</p>
    </button>
  )
  const grid = { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }
  const H = ({ children }) => <p className="h3" style={{ margin: '18px 0 8px' }}>{children}</p>

  let body
  if (loading) body = <Skeleton rows={3} />
  else if (searching) body = hits.length ? <div className="stack gap12">{hits.map(card)}</div> : <EmptyState icon="search" text="مفيش نتايج" />
  else if (!cur) {
    body = (
      <>
        {continueItems.length > 0 && <><H>كمّل من حيث وقفت</H><div className="stack gap8">{continueItems.map(card)}</div></>}
        {newItems.length > 0 && <><H>جديد هذا الأسبوع</H><div className="stack gap8">{newItems.map(card)}</div></>}
        {topItems.length > 0 && <><H>الأكثر اطلاعاً</H><div className="stack gap8">{topItems.map(card)}</div></>}
        {uid && (
          <div className="row gap8" style={{ margin: '14px 0 0' }}>
            <button type="button" className="chip" onClick={() => go({ t: 'list', k: 'fav' })}>♥ المفضلة ({marks.filter((m) => m.kind === 'fav' && itemBy[m.item_id]).length})</button>
            <button type="button" className="chip" onClick={() => go({ t: 'list', k: 'later' })}>🔖 بعدين ({marks.filter((m) => m.kind === 'later' && itemBy[m.item_id]).length})</button>
          </div>
        )}
        <H>الأقسام</H>
        <div style={grid}>
          <Tile s={{ icon: '🎓', label: 'الفرق', label_en: 'Teams' }} n={teamCount} onClick={() => go({ t: 'teams' })} />
          {others.map((s) => <Tile key={s.key} s={s} n={count(s.key)} onClick={() => go({ t: 'sec', key: s.key })} />)}
        </div>
      </>
    )
  } else if (cur.t === 'teams') {
    body = (
      <>
        <p className="small muted">كل فرقة فيها ملخصات وبنوك أسئلة.</p>
        <div style={grid}>{teams.map((s) => <Tile key={s.key} s={s} n={count(s.key)} onClick={() => go({ t: 'sec', key: s.key })} />)}</div>
      </>
    )
  } else if (cur.t === 'sec') {
    const mine = subs.filter((x) => x.section_key === cur.key)
    const inSec = items.filter((r) => r.section_key === cur.key)
    const known = new Set(mine.map((x) => x.key))
    const loose = inSec.filter((r) => !r.sub || !known.has(r.sub))
    const tabs = mine.map((x) => [x.key, lang === 'en' && x.label_en ? x.label_en : x.label])
    if (loose.length && tabs.length) tabs.push(['__other', 'أخرى'])
    const act = tabs.length ? (tabs.some((t) => t[0] === sub) ? sub : tabs[0][0]) : ''
    const list = !tabs.length ? inSec : act === '__other' ? loose : inSec.filter((r) => r.sub === act)
    const cnt = (k) => (k === '__other' ? loose.length : inSec.filter((r) => r.sub === k).length)
    body = (
      <>
        {tabs.length > 0 && (
          <div className="row gap8" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
            {tabs.map(([k, l]) => <button key={k} type="button" className={`chip ${act === k ? 'on' : ''}`} onClick={() => setSub(k)}>{l} ({cnt(k)})</button>)}
          </div>
        )}
        {list.length ? <div className="stack gap12">{list.map(card)}</div> : <EmptyState icon="library" text="لسه مفيش محتوى هنا" />}
      </>
    )
  } else {
    const k = cur.k
    let list = []
    if (k === 'fav' || k === 'later') list = marks.filter((m) => m.kind === k).map((m) => itemBy[m.item_id]).filter(Boolean)
    if (k === 'new') list = items.filter(isNew)
    if (k === 'top') list = topItems
    if (k === 'cont') list = continueItems
    body = list.length ? <div className="stack gap12">{list.map(card)}</div> : <EmptyState icon="library" text="فاضي" />
  }

  return (
    <div className="scroll">
      <header className="row between reveal" style={{ padding: '18px 0 10px', gap: 12 }}>
        <button type="button" className="ibtn" onClick={back} aria-label="رجوع"><span style={{ display: 'inline-flex', transform: lang === 'en' ? 'scaleX(-1)' : 'none' }}><Icon name="back" /></span></button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="eyebrow" style={{ margin: 0 }}>{cur ? 'المكتبة' : 'اقرأ واتعلم'}</p>
          <h1 className="title" style={{ fontSize: 26, margin: 0 }}>{title}</h1>
        </div>
      </header>
      <input className="input" type="search" placeholder="ابحث في المكتبة..." value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 8 }} />
      {body}
      {open && <ItemSheet r={open} onClose={() => setOpen(null)} uid={uid} me={me} marks={marks} toggleMark={toggleMark} prog={progBy[open.id]} saveProg={saveProg} secLabel={secLabel(open)} subLabel={subs.find((x) => x.section_key === open.section_key && x.key === open.sub)?.label || ''} />}
    </div>
  )
}
