// أدواتي: كارت العضوية، صورة اليوم، الخلوة والرحلات، شهادة الحضور، وألبوم الفعاليات.
// كلها بتظهر حسب مفاتيح لوحة الأمين، وبتفتح في شيت ورق من تحت.
import { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { supabase } from '../lib/supabase.js'
import { useStore } from '../lib/store.jsx'
import { useMe } from '../lib/member.js'
import { useVerseOfDay } from '../lib/verses.js'
import { attStats, fullAttendance } from '../lib/attendance.js'
import { FT, isOn } from '../lib/features.js'
import { memberCardBlob, memberCardBackBlob, dailyCardBlob, attCertBlob, cardNumber, cardJoined, cardStatus, CARD_LINK } from '../lib/cards.js'

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 15000)
}

async function shareBlob(blob, name, text, onNotify, okMsg) {
  try {
    const file = new File([blob], name, { type: 'image/jpeg' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text })
      return
    }
  } catch {
    /* نكمل بالحفظ */
  }
  saveBlob(blob, name)
  onNotify && onNotify(okMsg)
}

function Sheet({ title, onClose, children }) {
  return (
    <>
      <div className="sheet-back" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={title} style={{ maxHeight: '92%', overflowY: 'auto', paddingBottom: 110 }}>
        <div className="sheet-grip" />
        <div className="row between" style={{ alignItems: 'center', marginBottom: 10 }}>
          <p className="h3" style={{ margin: 0 }}>{title}</p>
          <button type="button" className="btn btn-soft btn-sm" onClick={onClose}>إغلاق</button>
        </div>
        {children}
      </div>
    </>
  )
}

/* ---------- كارت العضوية ---------- */
// ضبط صورة العضو على الكارت: بيتحفظ على جهازه هو (مفيش أي تخزين على السيرفر)
const fitKey = (id) => 'ava.card.fit.' + (id || 'me')
function readFit(id) {
  try {
    const o = JSON.parse(localStorage.getItem(fitKey(id)) || 'null')
    if (o && typeof o === 'object') {
      return {
        zoom: Math.min(3, Math.max(0.5, Number(o.zoom) || 1)),
        dx: Math.min(1, Math.max(-1, Number(o.dx) || 0)),
        dy: Math.min(1, Math.max(-1, Number(o.dy) || 0)),
        flip: !!o.flip,
      }
    }
  } catch { /* أول مرة */ }
  return { zoom: 1, dx: 0, dy: 0, flip: false }
}
const clampFit = (v) => Math.min(1, Math.max(-1, v))

function CardSheet({ me, photo, onClose, onNotify }) {
  const [url, setUrl] = useState('')
  const [blob, setBlob] = useState(null)
  const [backUrl, setBackUrl] = useState('')
  const [backBlob, setBackBlob] = useState(null)
  const [flipped, setFlipped] = useState(false)
  const [fit, setFit] = useState(() => readFit(me?.id))
  const [edit, setEdit] = useState(false)
  const drag = useRef(null)
  const put = (patch) => setFit((f) => {
    const n = { ...f, ...patch }
    try { localStorage.setItem(fitKey(me?.id), JSON.stringify(n)) } catch { /* ignore */ }
    return n
  })
  const [msg, setMsg] = useState('')
  const [badge, setBadge] = useState('')
  const [streak, setStreak] = useState(0)
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const r = await supabase.rpc('att_mine')
        const st = attStats(r.data || [])
        if (!alive) return
        setStreak(st.streak || 0)
        if (fullAttendance(st)) setBadge('حضور كامل')
      } catch {
        /* الشارة اختيارية */
      }
    })()
    return () => { alive = false }
  }, [me?.id])
  useEffect(() => {
    let alive = true
    let made = ''
    let madeBack = ''
    ;(async () => {
      try {
        // الكود بقى بيوّدي على روابط الأسرة (لينك تري) مش على لينك العضو
        const qr = await QRCode.toDataURL(CARD_LINK, { width: 640, margin: 1, errorCorrectionLevel: 'H', color: { dark: '#2a2118', light: '#f4ecd800' } })
        const b = await memberCardBlob({
          name: me?.full_name || '',
          photo: photo || null,
          qr,
          logo: '/logo-192.png',
          number: cardNumber(me),
          joined: cardJoined(me),
          status: cardStatus(me),
          fit,
        })
        if (!alive || !b) return
        made = URL.createObjectURL(b)
        setBlob(b)
        setUrl(made)
        // ظهر الكارت (واحد لكل الأعضاء) — بيتولد مع الوش عشان القلب يبقى فوري
        try {
          const bb = await memberCardBackBlob({ qr, logo: '/logo-192.png' })
          if (alive && bb) {
            madeBack = URL.createObjectURL(bb)
            setBackBlob(bb)
            setBackUrl(madeBack)
          }
        } catch { /* لو الظهر فشل، القلب مالوش لازمة والكارت بيفضل شغال */ }
      } catch {
        if (alive) setMsg('تعذر تجهيز الكارت')
      }
    })()
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
      if (madeBack) URL.revokeObjectURL(madeBack)
    }
  }, [me?.id, me?.full_name, me?.year, me?.department, photo, badge, streak, fit.zoom, fit.dx, fit.dy, fit.flip])

  return (
    <Sheet title="كارت العضوية" onClose={onClose}>
      <div className="mt-card-wrap">
        <div
          className={'idflip' + (flipped ? ' on' : '')}
          role="button"
          tabIndex={0}
          aria-label="اقلب الكارت"
          onClick={() => { if (!edit && !flipped) setFlipped((f) => !f) }}
          onKeyDown={(e) => { if (!edit && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setFlipped((f) => !f) } }}
          onPointerDown={(e) => {
            if (!edit || flipped) return
            drag.current = { x: e.clientX, y: e.clientY, dx: fit.dx, dy: fit.dy }
            try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
          }}
          onPointerMove={(e) => {
            if (!drag.current || !edit || flipped) return
            const r = e.currentTarget.getBoundingClientRect()
            put({
              dx: clampFit(drag.current.dx + (e.clientX - drag.current.x) / (r.width * 0.55)),
              dy: clampFit(drag.current.dy + (e.clientY - drag.current.y) / (r.height * 0.55)),
            })
          }}
          onPointerUp={() => { drag.current = null }}
          onPointerCancel={() => { drag.current = null }}
        >
          <div className="idflip-in">
            <div className="idflip-face">
              {url ? <img src={url} alt="كارت العضوية" /> : <p className="small muted">بيجهّز…</p>}
            </div>
            <div className="idflip-face idflip-back">
              {backUrl ? <img src={backUrl} alt="ظهر الكارت" /> : null}
            </div>
          </div>
        </div>
      </div>
      {msg && <p className="small" role="alert" style={{ color: 'var(--danger)' }}>{msg}</p>}
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        <button type="button" className={'btn btn-sm ' + (edit ? 'btn-p' : 'btn-soft')} onClick={() => setEdit((e) => !e)}>{edit ? 'خلصت التعديل' : '✏️ عدّل صورتك'}</button>
        {edit && <button type="button" className="btn btn-sm btn-d" onClick={() => put({ zoom: 1, dx: 0, dy: 0, flip: false })}>رجّع زي الأول</button>}
      </div>
      {edit && (
        <div className="card stack gap8" style={{ padding: 12 }}>
          <label className="small row between" style={{ alignItems: 'center', gap: 8 }}>
            <span>حجم الصورة</span>
            <input type="range" min="0.5" max="2.6" step="0.02" value={fit.zoom} onChange={(e) => put({ zoom: Number(e.target.value) })} style={{ flex: 1 }} />
          </label>
          <label className="small row between" style={{ alignItems: 'center', gap: 8 }}>
            <span>يمين / شمال</span>
            <input type="range" min="-1" max="1" step="0.01" value={fit.dx} onChange={(e) => put({ dx: Number(e.target.value) })} style={{ flex: 1 }} />
          </label>
          <label className="small row between" style={{ alignItems: 'center', gap: 8 }}>
            <span>فوق / تحت</span>
            <input type="range" min="-1" max="1" step="0.01" value={fit.dy} onChange={(e) => put({ dy: Number(e.target.value) })} style={{ flex: 1 }} />
          </label>
          <button type="button" className={'btn btn-sm ' + (fit.flip ? 'btn-p' : 'btn-d')} onClick={() => put({ flip: !fit.flip })}>↔️ اقلب الصورة</button>
          <span className="small muted">تقدر كمان تسحب الصورة بإيدك على الكارت وهو في وضع التعديل. الضبط بيتحفظ على جهازك وبيتفضل زي ما هو.</span>
        </div>
      )}
      <p className="small muted">الكارت فيه اسمك وصورتك وكود يتأكد من عضويتك. دوس عليه يقلب على ظهره — وتقدر تحفظ اللي قدامك في صور الموبايل.</p>
      <div className="sheet-btns">
        <button type="button" className="btn btn-p" disabled={!(flipped ? backBlob : blob)} onClick={() => { const b = flipped ? backBlob : blob; if (b) saveBlob(b, flipped ? 'ava-member-card-back.jpg' : 'ava-member-card.jpg') }}>{flipped ? 'حفظ الضهر' : 'حفظ في الصور'}</button>
        <button type="button" className="btn btn-soft" disabled={!(flipped ? backBlob : blob)} onClick={() => { const b = flipped ? backBlob : blob; if (b) shareBlob(b, flipped ? 'ava-member-card-back.jpg' : 'ava-member-card.jpg', 'كارت عضويتي في أسرة آڤا مينا', onNotify, 'اتحفظ') }}>مشاركة</button>
        <button type="button" className="btn btn-ghost" disabled={!backUrl} onClick={() => setFlipped((f) => !f)}>{flipped ? 'اقلب على الوش' : 'اقلب الكارت'}</button>
      </div>
    </Sheet>
  )
}

/* ---------- صورة اليوم ---------- */
function DailySheet({ verse, onClose, onNotify }) {
  const [url, setUrl] = useState('')
  const [blob, setBlob] = useState(null)
  const [story, setStory] = useState(null)
  useEffect(() => {
    let alive = true
    let made = ''
    ;(async () => {
      let s = null
      try {
        const r = await supabase.rpc('story_of_day')
        s = (r.data || [])[0] || null
      } catch {
        /* من غير قصة */
      }
      if (alive) setStory(s)
      try {
        const b = await dailyCardBlob({
          verse: verse.text,
          ref: verse.ref,
          story: s ? [s.title, s.summary].filter(Boolean).join(' — ') : '',
          storyRef: s?.ref || '',
        })
        if (!alive || !b) return
        made = URL.createObjectURL(b)
        setBlob(b)
        setUrl(made)
      } catch {
        /* تجاهل */
      }
    })()
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [verse.text, verse.ref])

  return (
    <Sheet title="صورة اليوم" onClose={onClose}>
      <div className="mt-card-wrap">
        {url ? <img src={url} alt="صورة اليوم" /> : <p className="small muted">بيجهّز…</p>}
      </div>
      <p className="small muted">الآية وقصة اليوم في صورة واحدة، جاهزة تتبعت في جروب الأسرة.</p>
      <div className="sheet-btns">
        <button
          type="button"
          className="btn btn-p"
          disabled={!blob}
          onClick={() => blob && shareBlob(blob, 'ava-day.jpg', `${verse.text}\n— ${verse.ref}`, onNotify, 'اتحفظت')}
        >
          مشاركة
        </button>
        <button type="button" className="btn btn-soft" disabled={!blob} onClick={() => blob && saveBlob(blob, 'ava-day.jpg')}>حفظ</button>
      </div>
      {story && <p className="small muted">قصة اليوم: {story.title}</p>}
    </Sheet>
  )
}

/* ---------- شهادة الحضور ---------- */
function CertSheet({ me, onClose, onNotify }) {
  const [st, setSt] = useState(null)
  const [blob, setBlob] = useState(null)
  const [url, setUrl] = useState('')
  useEffect(() => {
    let alive = true
    let made = ''
    ;(async () => {
      try {
        const r = await supabase.rpc('att_mine')
        const s = attStats(r.data || [])
        if (!alive) return
        setSt(s)
        if (s.total < 1) return
        const b = await attCertBlob({
          name: me?.full_name || '',
          pct: s.pct,
          pres: s.pres,
          total: s.total,
          label: 'آخر السنة',
          dateText: new Date().toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'long', day: 'numeric' }),
        })
        if (!alive || !b) return
        made = URL.createObjectURL(b)
        setBlob(b)
        setUrl(made)
      } catch {
        /* تجاهل */
      }
    })()
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [me?.id, me?.full_name])

  return (
    <Sheet title="شهادة الحضور" onClose={onClose}>
      {!st && <p className="small muted">بيحمّل…</p>}
      {st && st.total < 1 && <p className="small muted">لسه محضرتش اجتماع متتبع، فمفيش شهادة.</p>}
      {url && (
        <>
          <div className="mt-card-wrap">
            <img src={url} alt="شهادة الحضور" />
          </div>
          <p className="small muted">حضرت {st.pres} من {st.total} اجتماع — نسبة {st.pct}%.</p>
          <div className="sheet-btns">
            <button type="button" className="btn btn-p" disabled={!blob} onClick={() => blob && saveBlob(blob, 'ava-attendance-cert.jpg')}>حفظ في الصور</button>
            <button type="button" className="btn btn-soft" disabled={!blob} onClick={() => blob && shareBlob(blob, 'ava-attendance-cert.jpg', 'شهادة حضوري في أسرة آڤا مينا', onNotify, 'اتحفظت')}>مشاركة</button>
          </div>
        </>
      )}
    </Sheet>
  )
}

/* ---------- الشريط ---------- */
export default function MyTools({ onOpen, onNotify }) {
  const { t, S } = useStore()
  const { me, photo } = useMe()
  const verse = useVerseOfDay(false)
  // لينك مباشر لأي أداة (?sheet=card) — مفيد للمشاركة وللمعاينة
  const [sheet, setSheet] = useState(() => {
    try {
      const v = new URLSearchParams(location.search).get('sheet') || ''
      return ['card', 'daily', 'cert'].includes(v) ? v : ''
    } catch {
      return ''
    }
  })
  const close = useCallback(() => setSheet(''), [])

  const tiles = []
  if (isOn(S, FT.card) && me) tiles.push(['card', '🪪', 'كارت العضوية'])
  if (isOn(S, FT.daily)) tiles.push(['daily', '📤', 'صورة اليوم'])
  if (isOn(S, FT.cert) && me) tiles.push(['cert', '🏅', 'شهادة الحضور'])
  if (!tiles.length) return null

  return (
    <section className="mt-wrap" aria-label={t('أدواتي')}>
      <p className="eyebrow" style={{ margin: '0 0 8px' }}>{t('أدواتي')}</p>
      <div className="mt-tiles">
        {tiles.map(([k, em, label]) => (
          <button key={k} type="button" className="mt-tile" onClick={() => setSheet(k)}>
            <span className="mt-em" aria-hidden="true">{em}</span>
            <span className="mt-lbl">{t(label)}</span>
          </button>
        ))}
      </div>
      {sheet === 'card' && <CardSheet me={me} photo={photo} onClose={close} onNotify={onNotify} />}
      {sheet === 'daily' && <DailySheet verse={verse} onClose={close} onNotify={onNotify} />}
      {sheet === 'cert' && <CertSheet me={me} onClose={close} onNotify={onNotify} />}
    </section>
  )
}
