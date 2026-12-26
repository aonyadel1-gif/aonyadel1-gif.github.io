// مسجّل صوت صغير بيتنقل بين الأمين والعضو: بيسجّل لحد عدد ثواني معيّن،
// بيعرض المدة، وبيسلّم Blob جاهز للرفع. مفيش أي مكتبة صوت — MediaRecorder بتاعة المتصفح.
import { useEffect, useRef, useState } from 'react'

function pickMime() {
  const opts = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
  if (typeof window === 'undefined' || !window.MediaRecorder) return ''
  for (const m of opts) {
    try { if (MediaRecorder.isTypeSupported(m)) return m } catch { /* تجاهل */ }
  }
  return ''
}

export default function Recorder({ maxSec = 20, onSave, busy = false, label = 'ابدأ التسجيل' }) {
  const [rec, setRec] = useState(false)
  const [secs, setSecs] = useState(0)
  const [blob, setBlob] = useState(null)
  const [prev, setPrev] = useState('')
  const [err, setErr] = useState('')
  const mr = useRef(null)
  const chunks = useRef([])
  const timer = useRef(null)
  const started = useRef(0)

  useEffect(() => () => {
    clearInterval(timer.current)
    try { mr.current && mr.current.state !== 'inactive' && mr.current.stop() } catch { /* تجاهل */ }
    if (prev) URL.revokeObjectURL(prev)
  }, [prev])

  async function start() {
    setErr('')
    if (prev) { URL.revokeObjectURL(prev); setPrev('') }
    setBlob(null)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      setErr('المتصفح ده مش بيدعم التسجيل. جرّب من كروم أو من تطبيق الأندرويد.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = pickMime()
      const r = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      chunks.current = []
      started.current = Date.now()
      r.ondataavailable = (e) => { if (e.data && e.data.size) chunks.current.push(e.data) }
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        clearInterval(timer.current)
        setRec(false)
        const dur = Math.max(1, Math.round((Date.now() - started.current) / 1000))
        const type = String(r.mimeType || mimeType || 'audio/webm').split(';')[0]
        const b = new Blob(chunks.current, { type })
        if (b.size > 0) {
          setBlob(b)
          setPrev(URL.createObjectURL(b))
          setSecs(dur)
        }
      }
      mr.current = r
      r.start()
      setSecs(0)
      setRec(true)
      timer.current = setInterval(() => {
        const s = Math.round((Date.now() - started.current) / 1000)
        setSecs(s)
        if (s >= maxSec) { try { r.stop() } catch { /* تجاهل */ } }
      }, 250)
    } catch (e) {
      setErr(e && e.name === 'NotAllowedError'
        ? 'لازم تسمح للتطبيق بالميكروفون عشان التسجيل يشتغل (من إعدادات المتصفح).'
        : 'مقدرتش أفتح الميكروفون. اتأكد إن مفيش تطبيق تاني شغّال عليه وجرّب تاني.')
    }
  }

  function stop() {
    clearInterval(timer.current)
    try { if (mr.current && mr.current.state !== 'inactive') mr.current.stop() } catch { /* تجاهل */ }
  }

  function clear() {
    if (prev) URL.revokeObjectURL(prev)
    setPrev('')
    setBlob(null)
    setSecs(0)
  }

  return (
    <div className="rec">
      {!rec && !blob && (
        <button type="button" className="btn btn-soft btn-sm rec-go" onClick={start} disabled={busy}>
          🎙️ {label} (لحد {maxSec} ثانية)
        </button>
      )}

      {rec && (
        <button type="button" className="btn btn-sm rec-stop" onClick={stop}>
          <span className="rec-dot" aria-hidden="true" /> وقف التسجيل — {secs} / {maxSec}
        </button>
      )}

      {blob && !rec && (
        <div className="rec-done">
          <audio src={prev} controls preload="metadata" className="rec-audio" />
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-p btn-sm" disabled={busy} onClick={() => onSave && onSave(blob, secs)}>
              {busy ? 'بيرفع…' : 'احفظ التسجيل'}
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={clear} disabled={busy}>امسح وأعد التسجيل</button>
          </div>
        </div>
      )}

      {err && <p className="small" style={{ color: 'var(--danger)', margin: '6px 0 0' }}>{err}</p>}
    </div>
  )
}
