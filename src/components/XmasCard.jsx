// كارت الكريسماس بتاع العضو: بيتولد في المتصفح بصورته واسمه، ويتفرج عليه بالحجم الكامل
// ويتحمّل ويتشارك، ويقدر يظبط صوته جوه البرواز ويحفظ الضبط.
import { useEffect, useRef, useState } from 'react'
import { renderXmasCard, cardFileName, DEFAULT_FIT } from '../lib/xmasCard.js'
import { saveBlob } from '../lib/memberData.js'
import { shareImage } from '../lib/shareImage.js'
import { supabase, isConfigured } from '../lib/supabase.js'
import CardPhotoEditor from './CardPhotoEditor.jsx'

export default function XmasCard({ name, photo, text, fit: fitProp }) {
  const [url, setUrl] = useState('')
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState(false)
  const [note, setNote] = useState('')
  const [fit, setFit] = useState({ ...DEFAULT_FIT, ...(fitProp || {}) })
  const blob = useRef(null)
  const made = useRef('')

  // ضبط الصورة المحفوظ للعضو (لو مش متبعت في الخصائص)
  useEffect(() => {
    if (fitProp || !isConfigured || !supabase) return undefined
    let alive = true
    supabase.rpc('my_card_fit').then(
      ({ data }) => {
        if (!alive || !data) return
        const r = Array.isArray(data) ? data[0] : data
        if (!r) return
        setFit({ zoom: Number(r.zoom) || 1, x: Number(r.offset_x) || 0, y: Number(r.offset_y) || 0 })
      },
      () => {},
    )
    return () => {
      alive = false
    }
  }, [fitProp])

  useEffect(() => {
    let alive = true
    const key = `${name || ''}|${photo || ''}|${fit.zoom}|${fit.x}|${fit.y}`
    if (made.current === key) return undefined
    made.current = key
    setUrl('')
    renderXmasCard({ name, photo, fit })
      .then((b) => {
        if (!alive || !b) return
        blob.current = b
        setUrl(URL.createObjectURL(b))
      })
      .catch(() => {
        if (alive) setNote('مقدرناش نجهّز الكارت، جرّب تحدّث الصفحة')
      })
    return () => {
      alive = false
    }
  }, [name, photo, fit])

  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  const saveFit = async (next) => {
    if (isConfigured && supabase) {
      const { error } = await supabase.rpc('card_fit_save', {
        p_zoom: Number(next.zoom) || 1,
        p_offset_x: Number(next.x) || 0,
        p_offset_y: Number(next.y) || 0,
      })
      if (error) throw error
    }
    setFit({ zoom: next.zoom, x: next.x, y: next.y })
    setNote('اتحفظ ضبط الصورة ✅')
  }

  const download = () => {
    if (!blob.current) return
    saveBlob(blob.current, cardFileName(name))
    setNote('اتحمّل في التنزيلات ✅')
  }
  const share = async () => {
    if (!blob.current) return
    const r = await shareImage(blob.current, cardFileName(name), 'كل سنة وانت طيب 🎄 — أسرة آڤا مينا')
    if (r === 'saved') setNote('اتحمّل، وتقدر تبعته زي ما تحب')
  }

  return (
    <>
      <button
        type="button"
        onClick={() => url && setOpen(true)}
        aria-label="افتح الكارت بالحجم الكامل"
        style={{ display: 'block', width: '100%', padding: 0, border: 0, background: 'none', cursor: url ? 'zoom-in' : 'default' }}
      >
        {url ? (
          <img src={url} alt="كارت الكريسماس بتاعك" style={{ width: '100%', display: 'block', borderRadius: 14 }} />
        ) : (
          <div className="card" style={{ padding: 30, textAlign: 'center' }}><span className="small muted">بنجهّز الكارت…</span></div>
        )}
      </button>
      {text ? <p className="small" style={{ whiteSpace: 'pre-line', margin: '10px 0 0' }}>{text}</p> : null}
      <div style={{ display: 'grid', gridTemplateColumns: photo ? '1fr 1fr 1.3fr' : '1fr 1fr', gap: 8, marginTop: 10 }}>
        <button type="button" className="btn btn-p btn-sm" style={{ whiteSpace: 'nowrap', padding: '9px 4px' }} disabled={!url} onClick={download}>⬇️ تحميل</button>
        <button type="button" className="btn btn-sm" style={{ whiteSpace: 'nowrap', padding: '9px 4px' }} disabled={!url} onClick={share}>📤 مشاركة</button>
        {photo ? <button type="button" className="btn btn-sm" style={{ whiteSpace: 'nowrap', padding: '9px 4px' }} disabled={!url} onClick={() => setEdit(true)}>✏️ تعديل الصورة</button> : null}
      </div>
      {note && <p className="small muted" style={{ margin: '6px 0 0' }}>{note}</p>}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="كارت الكريسماس"
          onClick={() => setOpen(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(8,6,4,.92)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 14, gap: 12 }}
        >
          <img src={url} alt="كارت الكريسماس بتاعك" style={{ maxWidth: '100%', maxHeight: '76vh', borderRadius: 12 }} />
          <div className="row gap8" onClick={(e) => e.stopPropagation()} style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-p" onClick={download}>⬇️ تحميل</button>
            <button type="button" className="btn" onClick={share}>📤 مشاركة</button>
            {photo ? <button type="button" className="btn" onClick={() => { setOpen(false); setEdit(true) }}>✏️ تعديل الصورة</button> : null}
            <button type="button" className="btn" onClick={() => setOpen(false)}>إغلاق</button>
          </div>
        </div>
      )}

      {edit && (
        <CardPhotoEditor photo={photo} name={name} fit={fit} onClose={() => setEdit(false)} onSave={saveFit} />
      )}
    </>
  )
}
