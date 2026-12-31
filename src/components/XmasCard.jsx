// كارت الكريسماس بتاع العضو: بيتولد في المتصفح بصورته واسمه، ويتفرج عليه بالحجم الكامل
// ويتحمّل ويتشارك من غير ما يخرج من التطبيق.
import { useEffect, useRef, useState } from 'react'
import { renderXmasCard, cardFileName } from '../lib/xmasCard.js'
import { saveBlob } from '../lib/memberData.js'
import { shareImage } from '../lib/shareImage.js'

export default function XmasCard({ name, photo, text }) {
  const [url, setUrl] = useState('')
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const blob = useRef(null)
  const made = useRef('')

  useEffect(() => {
    let alive = true
    const key = `${name || ''}|${photo || ''}`
    if (made.current === key) return undefined
    made.current = key
    setUrl('')
    renderXmasCard({ name, photo })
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
  }, [name, photo])

  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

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
      <div className="row gap8" style={{ marginTop: 10 }}>
        <button type="button" className="btn btn-p btn-sm" disabled={!url} onClick={download}>⬇️ تحميل</button>
        <button type="button" className="btn btn-sm" disabled={!url} onClick={share}>📤 مشاركة</button>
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
          <div className="row gap8" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn btn-p" onClick={download}>⬇️ تحميل</button>
            <button type="button" className="btn" onClick={share}>📤 مشاركة</button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>إغلاق</button>
          </div>
        </div>
      )}
    </>
  )
}
