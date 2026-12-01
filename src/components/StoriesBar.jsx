import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, isConfigured } from '../lib/supabase.js'
import { listStories, storyUrl, markSeen, toggleHeart, sendReply, sinceText } from '../lib/stories.js'

// دواير الستوري في أول الرئيسية + شاشة العرض (صورة / فيديو / كلام على خلفية غامقة)
const RING = 'conic-gradient(from 210deg, #f7d774, #d8a13a, #8a5cc7, #f7d774)'
const IMG_MS = 5200

function StoryMedia({ row, onEnded, videoRef }) {
  if (row.kind === 'video') {
    return (
      <video
        ref={videoRef}
        src={storyUrl(row.media_path)}
        playsInline
        autoPlay
        controls={false}
        onEnded={onEnded}
        style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#000' }}
      />
    )
  }
  if (row.kind === 'image') {
    return <img src={storyUrl(row.media_path)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} draggable={false} />
  }
  return (
    <div style={{ width: '100%', height: '100%', background: row.bg || '#1b1035', display: 'grid', placeItems: 'center', padding: 28 }}>
      <p style={{ margin: 0, color: '#fff', fontSize: 26, lineHeight: 1.7, textAlign: 'center', fontFamily: 'var(--f-disp)', whiteSpace: 'pre-line' }}>{row.text_body}</p>
    </div>
  )
}

export function StoryViewer({ rows, start, onClose, onChanged }) {
  const [i, setI] = useState(start)
  const [prog, setProg] = useState(0)
  const [hearts, setHearts] = useState(() => rows[start]?.hearts || 0)
  const [mine, setMine] = useState(() => !!rows[start]?.mine)
  const [reply, setReply] = useState('')
  const [sent, setSent] = useState('')
  const [paused, setPaused] = useState(false)
  const videoRef = useRef(null)
  const row = rows[i]

  const goNext = useCallback(() => {
    setI((k) => {
      if (k + 1 >= rows.length) {
        onClose()
        return k
      }
      return k + 1
    })
  }, [rows.length, onClose])

  // سجّل المشاهدة + ابدأ عدّاد الصورة/الكلام
  useEffect(() => {
    if (!row) return
    setProg(0)
    setHearts(row.hearts || 0)
    setMine(!!row.mine)
    setSent('')
    markSeen(row.id)
    if (row.kind === 'video') return
    const t0 = Date.now()
    const iv = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / IMG_MS)
      setProg(p)
      if (p >= 1) {
        clearInterval(iv)
        goNext()
      }
    }, 60)
    return () => clearInterval(iv)
  }, [row, goNext])

  // إيقاف مؤقت عند الكتابة في الرد
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (paused) v.pause()
    else v.play().catch(() => {})
  }, [paused, i])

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

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 90, background: '#07070d', display: 'flex', flexDirection: 'column' }} role="dialog" aria-label="ستوري">
      <div style={{ display: 'flex', gap: 4, padding: '10px 10px 6px' }}>
        {rows.map((r, k) => (
          <div key={r.id} style={{ flex: 1, height: 3, borderRadius: 3, background: 'rgba(255,255,255,.22)', overflow: 'hidden' }}>
            <div style={{ width: k < i ? '100%' : k === i ? `${Math.round(prog * 100)}%` : '0%', height: '100%', background: '#fff', transition: 'width .08s linear' }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px 8px', color: '#fff' }}>
        <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'linear-gradient(135deg,#f7d774,#8a5cc7)', display: 'grid', placeItems: 'center', color: '#141428', fontWeight: 800, fontSize: 13 }}>آ</div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <b style={{ fontSize: 13 }}>أسرة آڤا مينا</b>
          <div style={{ fontSize: 11, opacity: 0.65 }}>{sinceText(row.created_at)} · 👁 {row.views + (row.seen ? 0 : 1)}</div>
        </div>
        <button type="button" onClick={onClose} aria-label="إغلاق" style={{ background: 'none', border: 0, color: '#fff', fontSize: 22, padding: 6, cursor: 'pointer' }}>×</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }} onClick={(e) => { if (e.target === e.currentTarget) goNext() }}>
        <StoryMedia row={row} onEnded={goNext} videoRef={videoRef} />
        {row.caption ? (
          <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, background: 'rgba(0,0,0,.45)', color: '#fff', borderRadius: 12, padding: '8px 12px', fontSize: 14, lineHeight: 1.6 }}>{row.caption}</div>
        ) : null}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px calc(10px + env(safe-area-inset-bottom))' }}>
        <input
          className="input"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onKeyDown={(e) => { if (e.key === 'Enter') submitReply() }}
          placeholder="اكتب رد…"
          style={{ flex: 1, background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.16)', color: '#fff' }}
        />
        <button type="button" className="btn btn-sm" onClick={submitReply} style={{ background: 'rgba(255,255,255,.14)', color: '#fff', border: 0 }}>إرسال</button>
        <button type="button" onClick={heart} aria-label="قلب" style={{ background: 'none', border: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, color: mine ? '#ff5d73' : '#fff', fontSize: 20, padding: 4 }}>
          <span style={{ filter: mine ? 'none' : 'grayscale(1) brightness(2)' }}>{mine ? '❤️' : '🤍'}</span>
          <span style={{ fontSize: 13, fontWeight: 700 }}>{hearts}</span>
        </button>
      </div>
      {sent ? <div style={{ position: 'absolute', bottom: 84, left: 0, right: 0, textAlign: 'center', color: '#fff', fontSize: 13 }}>{sent}</div> : null}
    </div>
  )
}

export default function StoriesBar() {
  const [rows, setRows] = useState([])
  const [open, setOpen] = useState(-1)
  const load = useCallback(() => {
    if (!isConfigured || !supabase) return
    listStories().then((r) => setRows(r), () => {})
  }, [])
  useEffect(() => {
    load()
    const onVis = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [load])
  if (!rows.length) return null
  return (
    <>
      <section className="stack gap8">
        <div className="row between" style={{ alignItems: 'center' }}>
          <b className="small">ستوري الأسرة</b>
          <span className="small muted">{rows.length}</span>
        </div>
        <div className="row gap12" style={{ overflowX: 'auto', paddingBottom: 4 }}>
          {rows.map((r, k) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setOpen(k)}
              style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', flex: 'none', width: 74, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
            >
              <span style={{ width: 66, height: 66, borderRadius: '50%', padding: 3, background: r.seen ? 'rgba(255,255,255,.25)' : RING, display: 'block' }}>
                <span style={{ display: 'block', width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', background: r.kind === 'text' ? r.bg || '#1b1035' : '#101018', border: '2px solid var(--bg, #F7F4EE)' }}>
                  {r.kind === 'text' ? (
                    <span style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', color: '#fff', fontSize: 10, padding: 5, lineHeight: 1.25, overflow: 'hidden', textAlign: 'center' }}>{(r.text_body || '').slice(0, 20)}</span>
                  ) : (
                    <img src={storyUrl(r.media_path)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} draggable={false} />
                  )}
                </span>
              </span>
              <span className="small muted" style={{ fontSize: 11, maxWidth: 74, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.kind === 'video' ? '🎬 فيديو' : r.kind === 'image' ? '📸 صورة' : '💬 كلام'}</span>
            </button>
          ))}
        </div>
      </section>
      {open >= 0 && <StoryViewer rows={rows} start={open} onClose={() => { setOpen(-1); load() }} onChanged={load} />}
    </>
  )
}
