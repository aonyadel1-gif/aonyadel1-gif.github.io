// أدواتي: كارت العضوية، صورة اليوم، الخلوة والرحلات، شهادة الحضور، وألبوم الفعاليات.
// كلها بتظهر حسب مفاتيح لوحة الأمين، وبتفتح في شيت ورق من تحت.
import { useCallback, useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { supabase, isConfigured } from '../lib/supabase.js'
import { useStore } from '../lib/store.jsx'
import { useMe } from '../lib/member.js'
import { useVerseOfDay } from '../lib/verses.js'
import { attStats } from '../lib/attendance.js'
import { FT, isOn } from '../lib/features.js'
import { memberCardBlob, dailyCardBlob, attCertBlob } from '../lib/cards.js'
import { readTrips, readCounts } from '../lib/trips.js'
import { pubUrl } from '../screens/admin/kit.jsx'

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
function CardSheet({ me, photo, onClose, onNotify }) {
  const [url, setUrl] = useState('')
  const [blob, setBlob] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    let alive = true
    let made = ''
    ;(async () => {
      try {
        const qr = await QRCode.toDataURL(`${location.origin}/?member=${encodeURIComponent(me?.id || '')}`, { width: 420, margin: 1 })
        const b = await memberCardBlob({
          name: me?.full_name || '',
          sub: [me?.year, me?.department].filter(Boolean).join(' · '),
          photo: photo || null,
          qr,
        })
        if (!alive || !b) return
        made = URL.createObjectURL(b)
        setBlob(b)
        setUrl(made)
      } catch {
        if (alive) setMsg('تعذر تجهيز الكارت')
      }
    })()
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [me?.id, me?.full_name, me?.year, me?.department, photo])

  return (
    <Sheet title="كارت العضوية" onClose={onClose}>
      <div className="mt-card-wrap">
        {url ? <img src={url} alt="كارت العضوية" /> : <p className="small muted">بيجهّز…</p>}
      </div>
      {msg && <p className="small" role="alert" style={{ color: 'var(--danger)' }}>{msg}</p>}
      <p className="small muted">الكارت فيه اسمك وصورتك وكود يتأكد من عضويتك. تقدر تحفظه في صور الموبايل.</p>
      <div className="sheet-btns">
        <button type="button" className="btn btn-p" disabled={!blob} onClick={() => blob && saveBlob(blob, 'ava-member-card.jpg')}>حفظ في الصور</button>
        <button type="button" className="btn btn-soft" disabled={!blob} onClick={() => blob && shareBlob(blob, 'ava-member-card.jpg', 'كارت عضويتي في أسرة آڤا مينا', onNotify, 'اتحفظ')}>مشاركة</button>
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

/* ---------- الخلوة والرحلات ---------- */
const TRIP_KIND = { khulwa: '⛪ خلوة', trip: '🚌 رحلة', other: '🎪 فعالية' }

function TripsSheet({ S, onClose, onOpen }) {
  const [forms, setForms] = useState(null)
  const cfg = readTrips(S)
  const counts = readCounts(S)
  useEffect(() => {
    if (!isConfigured) return
    supabase
      .from('forms')
      .select('id,title,description,show_on_site,active')
      .eq('active', true)
      .then((r) => setForms((r.data || []).filter((f) => f.show_on_site === true)), () => setForms([]))
  }, [])
  const list = (forms || []).filter((f) => cfg[f.id])
  return (
    <Sheet title="الخلوة والرحلات" onClose={onClose}>
      {forms === null && <p className="small muted">بيحمّل…</p>}
      {forms && !list.length && <p className="small muted">مفيش رحلات مفتوحة للتسجيل دلوقتي.</p>}
      {list.map((f) => {
        const meta = cfg[f.id] || {}
        const n = Number(counts[f.id])
        const places = Number(meta.places) || 0
        const left = Number.isFinite(n) ? Math.max(0, places - n) : null
        const full = left !== null && left <= 0
        return (
          <article key={f.id} className="trip-card">
            <div className="row between" style={{ alignItems: 'center' }}>
              <b>{TRIP_KIND[meta.kind] || '🏕️'} {f.title}</b>
              {left !== null && <span className={'tag ' + (full ? '' : 'ok')}>{full ? 'الأماكن كملت' : `باقي ${left} مكان`}</span>}
            </div>
            {f.description && <p className="small muted" style={{ margin: '6px 0 0' }}>{String(f.description).slice(0, 160)}</p>}
            <button type="button" className="btn btn-p btn-sm" style={{ marginTop: 8 }} disabled={full} onClick={() => onOpen && onOpen('forms')}>
              {full ? 'الأماكن كملت' : 'سجّل من هنا'}
            </button>
          </article>
        )
      })}
      <p className="small muted" style={{ marginTop: 10 }}>التسجيل بيتم بنفس نموذج الأسرة، والأماكن بتتحدّث لما الأمين يفتح صفحة الرحلات.</p>
    </Sheet>
  )
}

/* ---------- ألبومات الفعاليات ---------- */
function AlbumsSheet({ onClose }) {
  const [rows, setRows] = useState(null)
  const [zoom, setZoom] = useState('')
  useEffect(() => {
    if (!isConfigured) return
    supabase
      .from('gallery_photos')
      .select('id,image_path,caption,created_at')
      .order('created_at', { ascending: false })
      .limit(400)
      .then((r) => setRows(r.error ? [] : r.data || []), () => setRows([]))
  }, [])
  const groups = useMemo(() => {
    const g = {}
    ;(rows || []).forEach((r) => {
      const k = (r.caption || 'صور الأسرة').trim() || 'صور الأسرة'
      ;(g[k] = g[k] || []).push(r)
    })
    return Object.entries(g)
  }, [rows])

  return (
    <Sheet title="ألبوم الفعاليات" onClose={onClose}>
      {rows === null && <p className="small muted">بيحمّل…</p>}
      {rows && !groups.length && <p className="small muted">مفيش صور لسه.</p>}
      {groups.map(([g, list]) => (
        <section key={g} style={{ marginBottom: 14 }}>
          <b className="small">🖼️ {g} · {list.length}</b>
          <div className="alb-grid">
            {list.map((r) => (
              <button key={r.id} type="button" className="alb-cell" onClick={() => setZoom(pubUrl(r.image_path))} aria-label="تكبير الصورة">
                <img src={pubUrl(r.image_path)} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </section>
      ))}
      {zoom && (
        <div className="alb-zoom" role="dialog" aria-label="صورة" onClick={() => setZoom('')}>
          <img src={zoom} alt="" />
        </div>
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
      return ['card', 'daily', 'trips', 'cert', 'albums'].includes(v) ? v : ''
    } catch {
      return ''
    }
  })
  const close = useCallback(() => setSheet(''), [])

  const tiles = []
  if (isOn(S, FT.card) && me) tiles.push(['card', '🪪', 'كارت العضوية'])
  if (isOn(S, FT.daily)) tiles.push(['daily', '📤', 'صورة اليوم'])
  if (isOn(S, FT.trips)) tiles.push(['trips', '🏕️', 'الخلوة والرحلات'])
  if (isOn(S, FT.cert) && me) tiles.push(['cert', '🏅', 'شهادة الحضور'])
  if (isOn(S, FT.album)) tiles.push(['albums', '🖼️', 'ألبوم الفعاليات'])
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
      {sheet === 'trips' && <TripsSheet S={S} onClose={close} onOpen={onOpen} />}
      {sheet === 'cert' && <CertSheet me={me} onClose={close} onNotify={onNotify} />}
      {sheet === 'albums' && <AlbumsSheet onClose={close} />}
    </section>
  )
}
