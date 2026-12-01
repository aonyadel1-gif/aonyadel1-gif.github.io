import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase, isConfigured } from '../lib/supabase.js'
import { useBackClose } from '../lib/backnav.js'
import { scripture } from '../lib/verses.js'

const cairoDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
const T = (s) => String(s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا')

const R = ({ t }) => { const m = /^(.*?)\s+(\d[\d:\-]*)$/.exec(t || ''); return m ? <>{m[1]} <bdi dir="ltr">{m[2]}</bdi></> : t }

function Shell({ title, onClose, children }) {
  useBackClose(onClose)
  return createPortal(
    <>
      <div className="dlg-back" onClick={onClose} />
      <div className="dlg" role="dialog" aria-label={title}>
        <div className="row between" style={{ marginBottom: 12 }}>
          <button type="button" className="btn btn-sm btn-soft" onClick={onClose}>رجوع</button>
          <h3 style={{ margin: 0, fontSize: 18, flex: 1, paddingInline: 12 }}>{title}</h3>
        </div>
        {children}
      </div>
    </>,
    document.querySelector('.shell') || document.body,
  )
}

function Reader({ s, onClose }) {
  const [vs, setVs] = useState(null)
  useEffect(() => {
    let on = true
    supabase.rpc('story_text', { p_id: s.id }).then((r) => { if (on) setVs(r.data || []) }, () => on && setVs([]))
    return () => { on = false }
  }, [s.id])
  const copy = async () => {
    const body = (vs || []).map((v) => v.text).join(' ')
    const txt = `${s.title} (${s.ref})\n\n${s.summary || ''}\n\n${body}`
    try { if (navigator.share) await navigator.share({ text: txt }); else await navigator.clipboard.writeText(txt) } catch { /* ignore */ }
  }
  return (
    <Shell title={s.title} onClose={onClose}>
      <div className="stack gap12">
        <p className="small muted" style={{ margin: 0 }}>{<R t={s.ref} />}</p>
        {s.summary && <p style={{ margin: 0, fontWeight: 600 }}>{s.summary}</p>}
        {s.lesson && <div className="card" style={{ padding: 12, background: 'var(--surface2)' }}><span className="small">💡 الدرس: <b>{s.lesson}</b></span></div>}
        {vs === null && <p className="small muted">جاري التحميل…</p>}
        {vs && vs.length > 0 && (
          <div style={{ lineHeight: 2, fontSize: 17 }}>
            {vs.map((v, i) => (
              <span key={i}><sup style={{ color: 'var(--gold, #a67c2e)', fontSize: 11, marginInline: 3 }}>{v.verse.toLocaleString('ar-EG')}</sup>{scripture(v.text).replace(/\n/g, ' ')} </span>
            ))}
          </div>
        )}
        <button type="button" className="btn btn-sm btn-soft" onClick={copy}>مشاركة القصة</button>
      </div>
    </Shell>
  )
}

function AllStories({ onClose, onOpen }) {
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    supabase.from('bible_stories').select('id,title,ref,summary,lesson,sort').eq('hidden', false).order('sort').limit(1000).then((r) => setRows(r.data || []), () => setRows([]))
  }, [])
  const f = (rows || []).filter((r) => !q || T(r.title + ' ' + r.ref).includes(T(q)))
  return (
    <Shell title="كل القصص" onClose={onClose}>
      <input className="input" placeholder="ابحث في القصص…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 10 }} />
      {rows === null && <p className="small muted">جاري التحميل…</p>}
      <div className="stack gap8">
        {f.map((r) => (
          <button key={r.id} type="button" className="card" onClick={() => onOpen(r)} style={{ textAlign: 'start', padding: 12, border: 0, width: '100%' }}>
            <b>{r.title}</b>
            <div className="small muted"><R t={r.ref} /></div>
          </button>
        ))}
        {rows && !f.length && <p className="small muted">مفيش نتائج</p>}
      </div>
    </Shell>
  )
}

export default function StoryCard() {
  const [s, setS] = useState(() => {
    // بدون نت: آخر قصة اتحمّلت (حتى لو من يوم فات) أحسن من شاشة فاضية
    try { const c = JSON.parse(localStorage.getItem('ava_sod') || 'null'); if (c && c.s && (c.day === cairoDay() || !navigator.onLine)) return c.s } catch { /* ignore */ }
    return null
  })
  const [open, setOpen] = useState(null)
  const [all, setAll] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!isConfigured || !supabase) return
    let on = true
    // لو السيرفر اتأخر أو مفيش قصة النهاردة: ما نفضلش على "جاري التحميل" للأبد
    const timer = setTimeout(() => { if (on) setDone(true) }, 8000)
    supabase.rpc('story_of_day').then((r) => {
      const row = r.data && r.data[0]
      if (!on) return
      setDone(true)
      if (!row) return
      setS(row)
      try { localStorage.setItem('ava_sod', JSON.stringify({ day: cairoDay(), s: row })) } catch { /* ignore */ }
    }, () => {
      if (on) setDone(true)
      try { const c = JSON.parse(localStorage.getItem('ava_sod') || 'null'); if (on && c && c.s) setS((p) => p || c.s) } catch { /* ignore */ }
    })
    return () => { on = false; clearTimeout(timer) }
  }, [])
  if (!s && (!isConfigured || done)) return null
  return (
    <section className="card reveal d1" style={{ padding: 16 }}>
      <p className="small" style={{ margin: '0 0 6px', opacity: 0.75 }}>📜 قصة اليوم من الكتاب المقدس</p>
      {s ? (
        <>
          <h3 style={{ margin: '0 0 4px', fontFamily: 'var(--f-disp)' }}>{s.title}</h3>
          <p className="small muted" style={{ margin: '0 0 8px' }}>{<R t={s.ref} />}</p>
          <p style={{ margin: '0 0 12px' }}>{s.summary}</p>
          <div className="row gap8">
            <button type="button" className="btn btn-sm" onClick={() => setOpen(s)}>اقرأ القصة</button>
            <button type="button" className="btn btn-sm btn-soft" onClick={() => setAll(true)}>كل القصص</button>
          </div>
        </>
      ) : <p className="small muted">جاري التحميل…</p>}
      {open && <Reader s={open} onClose={() => setOpen(null)} />}
      {all && <AllStories onClose={() => setAll(false)} onOpen={(r) => { setAll(false); setTimeout(() => setOpen(r), 50) }} />}
    </section>
  )
}
