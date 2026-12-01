import { useCallback, useEffect, useRef, useState } from 'react'
import { Btn, Tag, ask } from './kit.jsx'
import { compressImage, prepareVideo } from '../../lib/storyMedia.js'
import { adminStories, addStory, delStory, purgeStories, storyUrl, uploadStoryFile, timeLeft, sinceText, STORY_BG } from '../../lib/stories.js'

// تبويب الأمين: نزّل ستوري (صورة / فيديو لحد 3 دقايق / كلام على خلفية غامقة) وشوف مين شاف ومين عمل قلب والردود
export function StoriesFeedTab() {
  const [rows, setRows] = useState([])
  const [kind, setKind] = useState('text')
  const [text, setText] = useState('')
  const [bg, setBg] = useState(STORY_BG[0][0])
  const [caption, setCaption] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [openId, setOpenId] = useState(null)
  const inputRef = useRef(null)

  const load = useCallback(() => {
    adminStories().then((r) => setRows(r), (e) => setMsg(e.message || 'تعذر التحميل'))
  }, [])

  useEffect(() => {
    purgeStories().then((n) => { if (n) load() })
    load()
  }, [load])

  const pick = (e) => {
    const f = e.target.files && e.target.files[0]
    if (!f) return
    setFile(f)
    setMsg('')
  }

  const publish = async () => {
    setMsg('')
    if (kind === 'text' && !text.trim()) return setMsg('اكتب الكلام الأول.')
    if (kind !== 'text' && !file) return setMsg(kind === 'image' ? 'اختار صورة.' : 'اختار فيديو.')
    try {
      let media = null
      if (kind === 'image') {
        setBusy('بضغط الصورة…')
        const blob = await compressImage(file)
        setBusy('برفع الصورة…')
        media = await uploadStoryFile(blob, 'jpg')
      } else if (kind === 'video') {
        setBusy('بجهز الفيديو…')
        let out
        try {
          out = await prepareVideo(file, (p) => setBusy(`بضغط الفيديو… ${Math.round(p * 100)}%`))
        } catch (e) {
          if (e.code === 'long') {
            setBusy('')
            return setMsg(`الفيديو ${e.duration} ثانية. أقصى حاجة 3 دقايق، اقصرّه من معرض الموبايل وجرّب تاني.`)
          }
          throw e
        }
        setBusy('برفع الفيديو…')
        media = await uploadStoryFile(out.blob, out.ext)
      }
      setBusy('بنشر…')
      await addStory({ kind, media, text: kind === 'text' ? text.trim() : null, bg: kind === 'text' ? bg : null, caption: caption.trim() })
      setText('')
      setCaption('')
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      setBusy('')
      setMsg('تم النشر ✓ هتختفي لوحدها بعد 24 ساعة.')
      load()
    } catch (e) {
      setBusy('')
      setMsg(e.message || 'حصل خطأ، جرّب تاني.')
    }
  }

  return (
    <div className="stack gap12">
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>📸 ستوري جديد</b>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
          صورة، أو فيديو لحد 3 دقايق، أو كلام على خلفية غامقة. بيظهر في أول الرئيسية لكل الأعضاء كدايرة، وبيختفي لوحده بعد 24 ساعة.
        </p>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <button type="button" className={'chip' + (kind === 'text' ? ' on' : '')} onClick={() => setKind('text')}>💬 كلام</button>
          <button type="button" className={'chip' + (kind === 'image' ? ' on' : '')} onClick={() => setKind('image')}>📷 صورة</button>
          <button type="button" className={'chip' + (kind === 'video' ? ' on' : '')} onClick={() => setKind('video')}>🎬 فيديو</button>
        </div>
        {kind === 'text' ? (
          <>
            <textarea className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب الكلام هنا" style={{ resize: 'vertical' }} />
            <div className="row gap8" style={{ flexWrap: 'wrap' }}>
              {STORY_BG.map(([c, name]) => (
                <button key={c} type="button" onClick={() => setBg(c)} aria-label={name} style={{ width: 34, height: 34, borderRadius: '50%', background: c, border: bg === c ? '3px solid var(--gold)' : '2px solid rgba(0,0,0,.15)', cursor: 'pointer' }} />
              ))}
            </div>
            <div style={{ background: bg, borderRadius: 14, padding: 18, minHeight: 90, display: 'grid', placeItems: 'center' }}>
              <span style={{ color: '#fff', fontSize: 18, lineHeight: 1.7, textAlign: 'center', whiteSpace: 'pre-line' }}>{text || 'المعاينة'}</span>
            </div>
          </>
        ) : (
          <>
            <input ref={inputRef} className="input" type="file" accept={kind === 'image' ? 'image/*' : 'video/*'} onChange={pick} />
            <span className="small muted">{kind === 'image' ? 'هنصغّر الصورة تلقائي عشان تفضل خفيفة.' : 'أقصى مدة 3 دقايق. الفيديو الأطول من دقيقة بنضغطه تلقائي عشان المساحة تفضل خفيفة.'}</span>
          </>
        )}
        <input className="input" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="كلام تحت الصورة (اختياري)" />
        <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Btn kind="p" onClick={publish} disabled={!!busy}>{busy || '🚀 انشر الستوري'}</Btn>
          {msg && <span className="small" style={{ color: msg.includes('✓') ? 'var(--ok, #157f3c)' : 'var(--danger, #b42318)' }}>{msg}</span>}
        </div>
      </section>

      <section className="stack gap8">
        <div className="row between" style={{ alignItems: 'center' }}>
          <b>الستوريهات ({rows.length})</b>
          <Btn onClick={load}>تحديث</Btn>
        </div>
        {!rows.length && <p className="small muted">مفيش ستوري منشور دلوقتي.</p>}
        {rows.map((r) => {
          const open = openId === r.id
          const expired = new Date(r.expires_at).getTime() <= Date.now()
          return (
            <div key={r.id} className="card stack gap8" style={{ padding: 12 }}>
              <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <b className="small">{r.kind === 'video' ? '🎬 فيديو' : r.kind === 'image' ? '📷 صورة' : '💬 كلام'}</b>
                  <div className="small muted">{expired ? 'خلصت' : timeLeft(r.expires_at)} · {sinceText(r.created_at)}</div>
                </div>
                <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Tag>👁 {r.views}</Tag>
                  <Tag>❤️ {r.hearts}</Tag>
                  <Tag>💬 {(r.replies || []).length}</Tag>
                </div>
              </div>
              {r.kind === 'text' ? (
                <div style={{ background: r.bg || '#1b1035', borderRadius: 12, padding: 14 }}>
                  <span style={{ color: '#fff', fontSize: 15, whiteSpace: 'pre-line' }}>{r.text_body}</span>
                </div>
              ) : r.kind === 'image' ? (
                <img src={storyUrl(r.media_path)} alt="" style={{ width: '100%', borderRadius: 12, maxHeight: 220, objectFit: 'cover' }} />
              ) : (
                <video src={storyUrl(r.media_path)} controls playsInline style={{ width: '100%', borderRadius: 12, maxHeight: 220, background: '#000' }} />
              )}
              {r.caption ? <p className="small" style={{ margin: 0 }}>{r.caption}</p> : null}
              <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                <Btn onClick={() => setOpenId(open ? null : r.id)}>{open ? 'إخفاء التفاصيل' : 'مين شاف وردّ'}</Btn>
                <Btn onClick={async () => { if (await ask('تحذف الستوري دي؟')) { try { await delStory(r.id); load() } catch (e) { setMsg(e.message || 'تعذر الحذف') } } }}>حذف</Btn>
              </div>
              {open && (
                <div className="stack gap8" style={{ borderTop: '1px solid rgba(0,0,0,.08)', paddingTop: 8 }}>
                  <div>
                    <b className="small">مين شاف ({r.views})</b>
                    <div className="small muted" style={{ lineHeight: 1.8 }}>{(r.viewers || []).length ? r.viewers.map((v) => v.name).join('، ') : 'لسه محدش شاف.'}</div>
                  </div>
                  <div>
                    <b className="small">الردود ({(r.replies || []).length})</b>
                    {(r.replies || []).length ? r.replies.map((x) => (
                      <div key={x.id} className="small" style={{ padding: '6px 0', borderBottom: '1px dashed rgba(0,0,0,.08)' }}>
                        <b>{x.name}</b> <span className="muted">· {sinceText(x.at)}</span>
                        <div style={{ lineHeight: 1.7 }}>{x.body}</div>
                      </div>
                    )) : <div className="small muted">مفيش ردود لسه.</div>}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </section>
    </div>
  )
}
