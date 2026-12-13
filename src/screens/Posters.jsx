import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { supabase, isConfigured } from '../lib/supabase.js'
import { Head } from './Main.jsx'
import { EmptyState, Skeleton } from '../components/ui.jsx'

// تاريخ مختصر بالعربي
function arDate(iso) {
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return ''
    return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })
  } catch {
    return ''
  }
}

// أول سطر من الكابشن = اسم الشهادة أو البوستر
function firstLine(s) {
  const rows = String(s || '').split('\n').map((x) => x.trim()).filter(Boolean)
  return rows[0] || ''
}

// كل الشهادات والبوسترات اللي وصلت للعضو في قايمة واحدة مدمجة:
// سطر لكل واحدة (صورة صغيرة + الاسم + التاريخ)، والضغط بيفتحها كبيرة مع تنزيل ومشاركة.
export default function Posters({ onBack, onNotify }) {
  const { t } = useStore()
  const [rows, setRows] = useState(null)
  const [open, setOpen] = useState(-1)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isConfigured) {
      setRows([])
      return
    }
    let alive = true
    ;(async () => {
      try {
        const { data, error } = await supabase.rpc('my_posters')
        const list = (error ? [] : data || []).filter((x) => x.image_path)
        if (!list.length) {
          if (alive) setRows([])
          return
        }
        // لو الدالة رجّعت من غير تاريخ: نجيبه من الجدول نفسه (سطر واحد لكل الصفوف)
        let withDate = list
        if (list.some((x) => !x.created_at)) {
          try {
            const { data: extra } = await supabase.from('member_posters').select('id,created_at').in('id', list.map((x) => x.id))
            const byId = {}
            for (const e of extra || []) byId[e.id] = e.created_at
            withDate = list.map((x) => ({ ...x, created_at: x.created_at || byId[x.id] }))
          } catch {
            /* من غير تاريخ: بنعرض الاسم بس */
          }
        }
        const { data: signed } = await supabase.storage.from('member-posters').createSignedUrls(list.map((x) => x.image_path), 3600)
        const byPath = {}
        for (const s of signed || []) if (s && s.path && s.signedUrl) byPath[s.path] = s.signedUrl
        const withUrls = withDate.map((x) => ({ ...x, url: byPath[x.image_path] || '' })).filter((x) => x.url)
        if (alive) setRows(withUrls)
      } catch {
        if (alive) setRows([])
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  async function blobOf(rw) {
    const res = await fetch(rw.url)
    return await res.blob()
  }

  async function download(rw) {
    setBusy(true)
    try {
      const blob = await blobOf(rw)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'شهادة.jpg'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      onNotify?.(t('تم حفظ الصورة، يمكنك مشاركتها على وسائل التواصل'))
    } catch {
      onNotify?.(t('تعذر تنزيل الصورة. جرّب تاني.'))
    }
    setBusy(false)
  }

  async function share(rw) {
    setBusy(true)
    try {
      const blob = await blobOf(rw)
      const file = new File([blob], 'certificate.jpg', { type: blob.type || 'image/jpeg' })
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: rw.caption || '' })
      } else {
        await download(rw)
      }
    } catch {
      /* المستخدم لغى المشاركة */
    }
    setBusy(false)
  }

  if (rows === null) {
    return (
      <div className="scroll">
        <Head eyebrow={t('حسابي')} title={t('الشهادات والبوسترات')} onBack={onBack} />
        <Skeleton rows={4} />
      </div>
    )
  }

  if (!rows.length) {
    return (
      <div className="scroll">
        <Head eyebrow={t('حسابي')} title={t('الشهادات والبوسترات')} onBack={onBack} />
        <EmptyState icon="sparkle" text={t('لسه مفيش شهادات أو بوسترات وصلتلك')} />
      </div>
    )
  }

  const cur = open >= 0 ? rows[open] : null

  return (
    <div className="scroll">
      <Head eyebrow={t('حسابي')} title={t('الشهادات والبوسترات')} onBack={onBack} />
      <p className="small muted" style={{ margin: '0 0 10px' }}>
        {rows.length.toLocaleString('ar-EG')} {t('شهادة أو بوستر — اضغط على أي سطر يفتحه كبير')}
      </p>

      <div className="stack gap8" style={{ paddingBottom: 24 }}>
        {rows.map((rw, i) => {
          const title = firstLine(rw.caption) || t('شهادة أو بوستر')
          const date = arDate(rw.created_at)
          return (
            <button
              key={rw.id || rw.image_path}
              type="button"
              className="card row between"
              onClick={() => setOpen(i)}
              style={{ padding: 10, gap: 10, alignItems: 'center', width: '100%', textAlign: 'start', border: open === i ? '1px solid var(--gold)' : undefined }}
            >
              <span className="row" style={{ gap: 10, alignItems: 'center', flex: 1, minWidth: 0 }}>
                <img
                  src={rw.url}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  style={{ width: 46, height: 46, borderRadius: 10, objectFit: 'cover', flex: '0 0 auto', background: 'var(--gold-soft)' }}
                />
                <span style={{ minWidth: 0, flex: 1 }}>
                  <b className="small" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</b>
                  {date && <span className="small muted" style={{ display: 'block' }}>{date}</span>}
                </span>
              </span>
              <span aria-hidden="true" style={{ color: 'var(--muted)', fontSize: 18, flex: '0 0 auto' }}>‹</span>
            </button>
          )
        })}
      </div>

      {cur && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={firstLine(cur.caption) || t('شهادة أو بوستر')}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.92)', zIndex: 60, display: 'flex', flexDirection: 'column' }}
        >
          <div className="row between" style={{ padding: '10px 12px', alignItems: 'center' }}>
            <button type="button" className="ibtn" onClick={() => setOpen(-1)} aria-label={t('إغلاق')} style={{ color: '#fff', fontSize: 22 }}>
              ✕
            </button>
            <span className="small" dir="ltr" style={{ color: '#fff', opacity: 0.8 }}>
              {open + 1} / {rows.length}
            </span>
          </div>

          <div style={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', padding: '0 10px' }}>
            <img
              src={cur.url}
              alt={firstLine(cur.caption) || ''}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 12, userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
            />
          </div>

          {!!cur.caption && (
            <p className="small" style={{ color: '#fff', opacity: 0.85, whiteSpace: 'pre-line', margin: '8px 14px 0', maxHeight: '22vh', overflow: 'auto' }}>
              {cur.caption}
            </p>
          )}

          <div className="row gap8" style={{ padding: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-gold btn-sm" disabled={busy} onClick={() => download(cur)}>
              ⬇️ {t('تنزيل')}
            </button>
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => share(cur)} style={{ background: 'rgba(255,255,255,.14)', color: '#fff', border: 0 }}>
              📤 {t('مشاركة')}
            </button>
          </div>

          <div className="row between" style={{ padding: '0 12px 14px' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={rows.length < 2}
              onClick={() => setOpen((open + rows.length - 1) % rows.length)}
              style={{ background: 'rgba(255,255,255,.14)', color: '#fff', border: 0 }}
            >
              ‹ {t('السابقة')}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={rows.length < 2}
              onClick={() => setOpen((open + 1) % rows.length)}
              style={{ background: 'rgba(255,255,255,.14)', color: '#fff', border: 0 }}
            >
              {t('التالية')} ›
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
