import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase, isConfigured } from '../lib/supabase.js'
import { listStories, storyUrl, markSeen, toggleHeart, sendReply, sinceText, myStoryStats, storyPeople } from '../lib/stories.js'
import { useStore } from '../lib/store.jsx'
import { CountUp } from './ui.jsx'
import { readCache, writeCache } from '../lib/net.js'

// دواير الستوري في أول الرئيسية + شاشة العرض (صورة / فيديو / كلام على خلفية غامقة)
const RING = 'conic-gradient(from 210deg, #f7d774, #d8a13a, #8a5cc7, #f7d774)'
const IMG_MS = 5200

function StoryMedia({ row, onEnded, videoRef, onTime }) {
  if (row.kind === 'video') {    return (
      <video
        ref={videoRef}
        src={storyUrl(row.media_path)}
        playsInline
        autoPlay
        controls={false}
        onEnded={onEnded}
        onTimeUpdate={onTime}
        style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#000', pointerEvents: 'none', WebkitTouchCallout: 'none', userSelect: 'none' }}
      />
    )
  }
  if (row.kind === 'image') {
    return <img src={storyUrl(row.media_path)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none', WebkitTouchCallout: 'none', userSelect: 'none' }} draggable={false} onContextMenu={(e) => e.preventDefault()} />
  }
  return (
    <div style={{ width: '100%', height: '100%', background: row.bg || '#1b1035', display: 'grid', placeItems: 'center', padding: 28 }}>
      <div style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
        <p style={{ margin: 0, color: '#fff', fontSize: 26, lineHeight: 1.7, textAlign: 'center', fontFamily: 'var(--f-disp)', whiteSpace: 'pre-line' }}>{row.text_body}</p>
        {row.caption ? <p style={{ margin: 0, color: 'rgba(255,255,255,.92)', fontSize: 16, lineHeight: 1.6, textAlign: 'center', whiteSpace: 'pre-line' }}>{row.caption}</p> : null}
      </div>
    </div>
  )
}

export function StoryViewer({ rows, start, onClose, onChanged, autoPeople }) {
  const { t, theme } = useStore()
  const collage = theme === 'collage' || theme === 'collage-night'
  const [i, setI] = useState(start)
  const [ppl, setPpl] = useState(null)
  const [pplOpen, setPplOpen] = useState(false)
  const [pplBusy, setPplBusy] = useState(false)
  const [prog, setProg] = useState(0)
  const [hearts, setHearts] = useState(() => rows[start]?.hearts || 0)
  const [mine, setMine] = useState(() => !!rows[start]?.mine)
  const [reply, setReply] = useState('')
  const [sent, setSent] = useState('')
  const [paused, setPaused] = useState(false)
  const [hold, setHold] = useState(false)
  const [hint, setHint] = useState(true)
  const [vv, setVv] = useState(() => ({ h: typeof window !== 'undefined' ? window.innerHeight : 0, t: 0 }))
  const videoRef = useRef(null)
  const elapsed = useRef(0)
  const row = rows[i]
  // واقف طول ما بيكتب رد أو ماسك صبعه على الستوري أو الكيبورد مفتوح
  const typing = paused || hold || !!reply.trim()

  const goNext = useCallback(() => {
    setI((k) => {
      if (k + 1 >= rows.length) {
        onClose()
        return k
      }
      return k + 1
    })
  }, [rows.length, onClose])

  // سجّل المشاهدة + صفّر العدّاد لكل ستوري جديدة
  useEffect(() => {
    if (!row) return
    elapsed.current = 0
    setProg(0)
    setHearts(row.hearts || 0)
    setMine(!!row.mine)
    setSent('')
    setPpl(null)
    setPplOpen(false)
    markSeen(row.id)
  }, [row])

  // لو دخلنا من العين اللي في الشريط: افتح قائمة المشاهدين على طول
  useEffect(() => {
    if (autoPeople && rows[start] && rows[start].own) setPplOpen(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openPeople = async () => {
    if (!row || !row.own) return
    setPplOpen(true)
    if (ppl && ppl.id === row.id) return
    setPplBusy(true)
    try {
      const d = await storyPeople(row.id)
      setPpl({ ...d, id: row.id })
    } catch {
      setPpl({ id: row.id, views: row.views || 0, hearts: row.hearts || 0, people: [] })
    }
    setPplBusy(false)
  }

  // عدّاد الصورة/الكلام: بيتوقف تماماً وهو بيكتب رد أو ماسك، وبيكمل من نفس المكان
  useEffect(() => {
    if (!row || row.kind === 'video' || typing) return
    let last = Date.now()
    const iv = setInterval(() => {
      const now = Date.now()
      elapsed.current += now - last
      last = now
      const p = Math.min(1, elapsed.current / IMG_MS)
      setProg(p)
      if (p >= 1) {
        clearInterval(iv)
        goNext()
      }
    }, 60)
    return () => clearInterval(iv)
  }, [row, typing, goNext])

  // أي ستوري جديدة بتبدأ شغالة، مش واقفة
  useEffect(() => { setHold(false) }, [i])

  // الفيديو كمان بيقف وقت الكتابة
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (typing) v.pause()
    else v.play().catch(() => {})
  }, [typing, i])

  useEffect(() => {
    const t = setTimeout(() => setHint(false), 5000)
    return () => clearTimeout(t)
  }, [])

  // الارتفاع بيتظبط مع لوحة المفاتيح والـ safe area عشان خانة الرد والقلب ما يتغطوش
  useEffect(() => {
    const v = window.visualViewport
    if (!v) return
    const on = () => setVv({ h: v.height, t: v.offsetTop })
    on()
    v.addEventListener('resize', on)
    v.addEventListener('scroll', on)
    return () => { v.removeEventListener('resize', on); v.removeEventListener('scroll', on) }
  }, [])

  if (!row) return null

  const heart = async () => {
    const next = !mine
    setMine(next)
    setHearts((n) => Math.max(0, n + (next ? 1 : -1)))
    try {
      const n = await toggleHeart(row.id, next)
      setHearts(n)
      if (onChanged) onChanged()
    } catch {
      setMine(!next)
      setHearts((n) => Math.max(0, n + (next ? -1 : 1)))
    }
  }

  const submitReply = async () => {
    const body = reply.trim()
    if (!body) return
    setReply('')
    try {
      await sendReply(row.id, body)
      setSent('تم إرسال الرد ✓')
      if (onChanged) onChanged()
    } catch {
      setSent('مقدرتش أبعت، جرّب تاني')
    }
    setTimeout(() => setSent(''), 2500)
  }

  return createPortal((
    <div style={{ position: 'fixed', left: 0, right: 0, top: vv.t, height: vv.h || '100dvh', zIndex: 2147483000, background: '#07070d', display: 'flex', flexDirection: 'column', isolation: 'isolate' }} role="dialog" aria-label="ستوري" aria-modal="true">
      <div style={{ display: 'flex', gap: 4, padding: '10px 10px 6px' }}>
        {rows.map((r, k) => (
          <div key={r.id} style={{ flex: 1, height: 3, borderRadius: 3, background: 'rgba(255,255,255,.22)', overflow: 'hidden' }}>
            <div style={{ width: k < i ? '100%' : k === i ? `${Math.round(prog * 100)}%` : '0%', height: '100%', background: '#fff', transition: 'width .08s linear' }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px 8px', color: '#fff' }}>
        <div style={collage ? { width: 30, height: 30, borderRadius: '8px 10px 8px 11px', background: 'var(--c-lime, #c9f24d)', border: '2px solid #fbf7ea', display: 'grid', placeItems: 'center', color: '#1b1a13', fontWeight: 800, fontSize: 13 } : { width: 30, height: 30, borderRadius: '50%', background: 'linear-gradient(135deg,#f7d774,#8a5cc7)', display: 'grid', placeItems: 'center', color: '#141428', fontWeight: 800, fontSize: 13 }}>آ</div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <b style={{ fontSize: 13 }}>أسرة آڤا مينا</b>
          <div style={{ fontSize: 11, opacity: 0.65 }}>{sinceText(row.created_at)}</div>
        </div>
        <button type="button" onClick={onClose} aria-label="إغلاق" style={{ background: 'none', border: 0, color: '#fff', fontSize: 22, padding: 6, cursor: 'pointer' }}>×</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, padding: '0 14px', minWidth: 0, display: 'flex' }}>
        <div
          style={{ flex: 1, minHeight: 0, position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#000', touchAction: 'manipulation', WebkitTouchCallout: 'none', userSelect: 'none' }}
          onClick={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={() => setHold(true)}
          onPointerUp={() => setHold(false)}
          onPointerCancel={() => setHold(false)}
          onPointerLeave={() => setHold(false)}
        >
          <StoryMedia row={row} onEnded={goNext} videoRef={videoRef} onTime={(e) => { const v = e.currentTarget; if (v.duration) setProg(Math.min(1, v.currentTime / v.duration)) }} />
          {row.caption && row.kind !== 'text' ? (
            <div style={{ position: 'absolute', left: 14, right: 14, bottom: 14, maxHeight: '26%', overflowY: 'auto', pointerEvents: 'none' }}>
              <p style={{ margin: 0, textAlign: 'center', color: '#fff', fontSize: 13, fontWeight: 600, lineHeight: 1.6, fontFamily: 'var(--f-disp)', whiteSpace: 'pre-line', textShadow: '0 1px 3px rgba(0,0,0,.95), 0 2px 12px rgba(0,0,0,.8)' }}>{row.caption}</p>
            </div>
          ) : null}
        </div>
      </div>
      {hint && (
        <div style={{ position: 'absolute', top: 84, left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 2 }}>
          <span style={{ background: 'rgba(20,16,31,.82)', border: '1px solid rgba(247,215,116,.35)', color: '#fff', borderRadius: 999, padding: '7px 14px', fontSize: 12, fontWeight: 600, boxShadow: '0 6px 18px rgba(0,0,0,.35)' }}>❤️ اعمل قلب أو اكتب رد تحت</span>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px calc(10px + env(safe-area-inset-bottom))' }}>
        <input
          className="input"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onKeyDown={(e) => { if (e.key === 'Enter') submitReply() }}
          placeholder="اكتب رد على الستوري…"
          style={{ flex: 1, background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.16)', color: '#fff' }}
        />
        <button type="button" className="btn btn-sm" onClick={submitReply} style={collage ? { background: 'var(--c-lime, #c9f24d)', color: '#1b1a13', border: '2px solid #fbf7ea', fontWeight: 800 } : { background: 'rgba(247,215,116,.92)', color: '#141428', border: 0, fontWeight: 800 }}>رد</button>
        {row.own && (
          <button type="button" onClick={openPeople} aria-label={t('مين شاف الستوري')} style={{ background: pplOpen ? 'rgba(247,215,116,.2)' : 'rgba(255,255,255,.08)', border: '1px solid ' + (pplOpen ? 'rgba(247,215,116,.7)' : 'rgba(255,255,255,.2)'), borderRadius: 999, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, color: pplOpen ? '#f7d774' : '#fff', fontSize: 16, padding: '6px 11px' }}>
            <span aria-hidden="true">👁</span>
            <span style={{ fontSize: 12, fontWeight: 800 }}>{ppl ? ppl.views : (row.ownViews != null ? row.ownViews : row.views)}</span>
          </button>
        )}
        <button type="button" onClick={heart} aria-label="قلب" style={{ background: mine ? 'rgba(255,93,115,.18)' : 'rgba(255,255,255,.08)', border: '1px solid ' + (mine ? 'rgba(255,93,115,.65)' : 'rgba(255,255,255,.2)'), borderRadius: 999, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, color: mine ? '#ff8fa0' : '#fff', fontSize: 16, padding: '6px 11px' }}>
          <span style={{ filter: mine ? 'none' : 'grayscale(1) brightness(2)' }}>{mine ? '❤️' : '🤍'}</span>
          <span style={{ fontSize: 12, fontWeight: 800 }}>{hearts}</span>
        </button>
      </div>
      {sent ? <div style={{ position: 'absolute', bottom: 84, left: 0, right: 0, textAlign: 'center', color: '#fff', fontSize: 13 }}>{sent}</div> : null}
      {pplOpen && row.own && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setPplOpen(false) }}
          style={{ position: 'absolute', inset: 0, background: 'rgba(7,7,13,.72)', zIndex: 6, display: 'flex', alignItems: 'flex-end' }}
        >
          <div style={{ width: '100%', maxHeight: '72%', background: collage ? '#17150f' : '#14101f', borderTopLeftRadius: 20, borderTopRightRadius: 20, border: '1px solid rgba(247,215,116,.22)', borderBottom: 'none', display: 'flex', flexDirection: 'column', paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px 8px' }}>
              <div>
                <b style={{ color: collage ? '#d8f583' : '#f7d774', fontSize: 14 }}>{t('مين شاف وعمل قلب')}</b>
                <div style={{ color: 'rgba(255,255,255,.6)', fontSize: 11, marginTop: 3 }}>
                  👁 {ppl ? ppl.views : '…'} {t('مشاهدة')} · ❤️ {ppl ? ppl.hearts : '…'} {t('قلوب')}
                </div>
              </div>
              <button type="button" onClick={() => setPplOpen(false)} aria-label={t('إغلاق')} style={{ background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.18)', color: '#fff', borderRadius: 999, width: 30, height: 30, cursor: 'pointer', fontSize: 15 }}>×</button>
            </div>
            <div style={{ overflowY: 'auto', padding: '0 8px 10px' }}>
              {pplBusy && !ppl ? <div style={{ color: 'rgba(255,255,255,.6)', fontSize: 12, padding: '10px 8px' }}>{t('بجيب الأسماء…')}</div> : null}
              {ppl && !ppl.people.length ? <div style={{ color: 'rgba(255,255,255,.6)', fontSize: 12, padding: '10px 8px' }}>{t('لسه محدش شاف.')}</div> : null}
              {(ppl ? ppl.people : []).map((p, k) => {
                const both = !!(p.view_at && p.heart_at)
                const last = both ? (new Date(p.view_at) > new Date(p.heart_at) ? p.view_at : p.heart_at) : (p.heart_at || p.view_at)
                const name = p.name || t('عضو')
                return (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 6px', borderBottom: '1px solid rgba(255,255,255,.07)' }}>
                    <span style={collage ? { width: 32, height: 32, borderRadius: '8px 10px 8px 11px', background: 'var(--c-lime, #c9f24d)', border: '2px solid #fbf7ea', color: '#1b1a13', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, flex: 'none' } : { width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg,#f7d774,#8a5cc7)', color: '#141428', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, flex: 'none' }}>{String(name).trim().charAt(0)}</span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ color: '#fff', fontSize: 13, fontWeight: 700, lineHeight: 1.35, overflowWrap: 'anywhere' }}>{name}</div>
                      <div style={{ color: 'rgba(255,255,255,.55)', fontSize: 11, marginTop: 2 }}>{last ? sinceText(last) : ''}</div>
                    </div>
                    <span style={{ display: 'flex', gap: 4, flex: 'none' }}>
                      {p.view_at ? <span style={{ fontSize: 10, fontWeight: 800, color: '#cfe3ff', background: 'rgba(120,170,255,.16)', border: '1px solid rgba(120,170,255,.45)', borderRadius: 999, padding: '2px 7px' }}>👁 {t('شاف')}</span> : null}
                      {p.heart_at ? <span style={{ fontSize: 10, fontWeight: 800, color: '#ff8fa0', background: 'rgba(255,93,115,.16)', border: '1px solid rgba(255,93,115,.5)', borderRadius: 999, padding: '2px 7px' }}>❤️ {t('قلب')}</span> : null}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  ), document.body)
}

export default function StoriesBar() {
  const { t, theme } = useStore()
  // كولاج: الكارت ورقة، والدواير مرسومة بإيد مش توهج نيون
  const collage = theme === 'collage' || theme === 'collage-night'
  const [rows, setRows] = useState(() => readCache('stories') || [])
  const [open, setOpen] = useState(-1)
  const [autoPeople, setAutoPeople] = useState(false)
  const load = useCallback(() => {
    if (!isConfigured || !supabase) return
    listStories().then(async (r) => {
      setRows(r)
      writeCache('stories', r)
      const st = await myStoryStats()
      setRows((cur) => cur.map((x) => ({ ...x, own: !!st[x.id], ownViews: st[x.id] ? st[x.id].views : x.views })))
    }, () => {})
  }, [])
  useEffect(() => {
    load()
    const onVis = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [load])
  if (!rows.length) return null
  const unseen = rows.filter((r) => !r.seen).length
  return (
    <>
      <section
        className="stories-card"
        style={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: collage ? '14px 18px 15px 20px' : 18,
          padding: '9px 10px 7px',
          background: collage ? 'var(--c-paper2, #fbf7ea)' : 'linear-gradient(155deg,#1b1533 0%,#0d0b16 52%,#1d1330 100%)',
          border: collage ? '2px solid var(--c-edge, #1b1a13)' : '1px solid rgba(247,215,116,.22)',
          boxShadow: collage ? '3px 4px 0 var(--c-shadow, #1b1a13)' : '0 10px 26px rgba(18,10,38,.26)',
        }}
      >
        <span aria-hidden="true" style={{ position: 'absolute', top: -54, left: -26, width: 168, height: 168, borderRadius: '50%', background: 'radial-gradient(circle, rgba(138,92,199,.34), transparent 70%)', pointerEvents: 'none' }} />
        <span aria-hidden="true" style={{ position: 'absolute', bottom: -70, right: -30, width: 168, height: 168, borderRadius: '50%', background: 'radial-gradient(circle, rgba(247,215,116,.18), transparent 70%)', pointerEvents: 'none' }} />
        <div className="row between" style={{ alignItems: 'center', marginBottom: 7, position: 'relative' }}>
          <div className="row gap8" style={{ alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: collage ? 'var(--ink)' : '#f7d774' }}>{t('✨ ستوري الأسرة')}</span>
            {unseen > 0 && (
              <span
                style={collage ? {
                  fontSize: 10, fontWeight: 800, color: '#1b1a13',
                  background: 'var(--c-lime, #c9f24d)',
                  border: '2px solid var(--c-edge, #1b1a13)',
                  borderRadius: 6, padding: '1px 6px',
                  transform: 'rotate(-3deg)',
                  boxShadow: '1px 2px 0 var(--c-shadow, #1b1a13)',
                  display: 'inline-block',
                } : { fontSize: 10, fontWeight: 800, color: '#141428', background: '#f7d774', borderRadius: 999, padding: '2px 7px' }}
              ><CountUp to={unseen} k="stories" /> {t('جديد')}</span>
            )}
          </div>
          <span style={{ fontSize: 10.5, color: collage ? 'var(--muted)' : 'rgba(255,255,255,.5)' }}>{t('دوس على الدايرة')}</span>
        </div>
        <div className="row gap12" style={{ overflowX: 'auto', paddingBottom: 0, position: 'relative' }}>
          {rows.map((r, k) => (
            <div
              key={r.id}
              role="button"
              tabIndex={0}
              onClick={() => { setAutoPeople(false); setOpen(k) }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAutoPeople(false); setOpen(k) } }}
              style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', flex: 'none', width: 62, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}
            >
              <span style={{ position: 'relative', width: 56, height: 56, display: 'block' }}>
                <span style={collage ? {
                  display: 'block', width: '100%', height: '100%',
                  borderRadius: '47% 53% 52% 48% / 52% 48% 53% 47%',
                  padding: 2,
                  background: 'transparent',
                  border: r.seen ? '2px dashed var(--muted)' : '2.5px solid var(--c-edge, #1b1a13)',
                  boxShadow: r.seen ? 'none' : '2px 2px 0 var(--c-lime, #c9f24d)',
                } : { display: 'block', width: '100%', height: '100%', borderRadius: '50%', padding: 2.5, background: r.seen ? 'rgba(255,255,255,.22)' : RING, boxShadow: r.seen ? 'none' : '0 0 0 1px rgba(247,215,116,.25), 0 4px 12px rgba(138,92,199,.32)' }}>
                  <span style={{
                    display: 'block', width: '100%', height: '100%',
                    borderRadius: '50%', overflow: 'hidden',
                    background: r.kind === 'text' ? r.bg || '#1b1035' : '#101018',
                    border: collage ? '2px solid var(--c-edge, #1b1a13)' : '2px solid #14101f',
                  }}>
                    {r.kind === 'text' ? (
                      <span style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', color: '#fff', fontSize: 8.5, padding: 4, lineHeight: 1.2, overflow: 'hidden', textAlign: 'center' }}>{(r.text_body || '').slice(0, 18)}</span>
                    ) : (
                      <img src={storyUrl(r.media_path)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} draggable={false} />
                    )}
                  </span>
                </span>
                {r.hearts > 0 && (
                  <span style={collage ? {
                    position: 'absolute', bottom: -3, left: -3, display: 'flex', alignItems: 'center', gap: 1,
                    background: 'var(--c-paper2, #fbf7ea)', border: '2px solid var(--c-edge, #1b1a13)',
                    borderRadius: 6, padding: '0px 4px', fontSize: 8.5, fontWeight: 800,
                    color: 'var(--c-red, #e2532f)', transform: 'rotate(-4deg)',
                  } : { position: 'absolute', bottom: -3, left: -3, display: 'flex', alignItems: 'center', gap: 1, background: '#14101f', border: '1px solid rgba(255,93,115,.55)', borderRadius: 999, padding: '0px 4px', fontSize: 8.5, fontWeight: 800, color: '#ff8fa0' }}>❤️ {r.hearts}</span>
                )}
                {r.own && (
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={t('مين شاف الستوري')}
                    onClick={(e) => { e.stopPropagation(); setAutoPeople(true); setOpen(k) }}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setAutoPeople(true); setOpen(k) } }}
                    style={collage ? {
                      position: 'absolute', bottom: -3, right: -6, display: 'flex', alignItems: 'center', gap: 1,
                      background: 'var(--c-lime, #c9f24d)', border: '2px solid var(--c-edge, #1b1a13)',
                      borderRadius: 6, padding: '0px 5px', fontSize: 8.5, fontWeight: 800,
                      color: '#1b1a13', cursor: 'pointer', transform: 'rotate(3deg)',
                    } : { position: 'absolute', bottom: -3, right: -6, display: 'flex', alignItems: 'center', gap: 1, background: '#14101f', border: '1px solid rgba(247,215,116,.6)', borderRadius: 999, padding: '0px 5px', fontSize: 8.5, fontWeight: 800, color: '#f7d774', cursor: 'pointer' }}
                  >👁 {r.ownViews}</span>
                )}
              </span>
              <span style={{ fontSize: 9.5, fontWeight: collage ? 800 : 600, color: r.seen ? 'var(--muted)' : (collage ? 'var(--ink)' : '#f7d774'), maxWidth: 62, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.seen ? sinceText(r.created_at) : 'جديد'}</span>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 7, paddingTop: 6, borderTop: collage ? '1.5px dashed var(--muted)' : '1px solid rgba(255,255,255,.08)', display: 'flex', alignItems: 'center', gap: 5, fontSize: 9.5, color: collage ? 'var(--muted)' : 'rgba(255,255,255,.6)', position: 'relative' }}>
          <span aria-hidden="true">❤️</span>
          <span>{t('تقدر تعمل قلب أو تكتب رد على أي ستوري')}</span>
        </div>
      </section>
      {open >= 0 && <StoryViewer rows={rows} start={open} autoPeople={autoPeople} onClose={() => { setOpen(-1); setAutoPeople(false); load() }} onChanged={load} />}
    </>
  )
}
