import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { demo, load, eventFromRow } from '../lib/data.js'
import { isConfigured } from '../lib/supabase.js'
import { Icon, Skeleton, EmptyState, ErrorState } from '../components/ui.jsx'
import { readCache, writeCache } from '../lib/net.js'

// هوك تحميل موحد: بيعرض آخر نسخة محفوظة فوراً، وبيحدّثها من الشبكة في الخلفية.
// لو مفيش نت بنفضل على النسخة المحفوظة، ولو مفيش حاجة محفوظة بنعرض البيانات التجريبية.
export function useData(fetcher, fallback, cacheKey) {
  const [tick, setTick] = useState(0)
  const [state, setState] = useState(() => {
    const saved = cacheKey ? readCache(cacheKey) : null
    return saved ? { status: 'ok', data: saved } : { status: 'loading', data: [] }
  })
  useEffect(() => {
    let alive = true
    if (tick) setState((s) => ({ ...s, status: 'loading' }))
    load(fetcher, fallback).then(({ data, error, live }) => {
      if (!alive) return
      if (live) {
        if (cacheKey) writeCache(cacheKey, data)
        setState({ status: 'ok', data: data || [] })
        return
      }
      const saved = cacheKey ? readCache(cacheKey) : null
      setState({ status: error ? 'error' : 'ok', data: saved || data || [] })
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick])
  return { ...state, reload: () => setTick((n) => n + 1) }
}

export function Head({ title, eyebrow, onBack }) {
  const { t, lang } = useStore()
  return (
    <header className="row between reveal" style={{ padding: '18px 0 14px', gap: 12 }}>
      {onBack ? (
        <button type="button" className="ibtn" onClick={onBack} aria-label={t('back')}>
          <span style={{ display: 'inline-flex', transform: lang === 'en' ? 'scaleX(-1)' : 'none' }}>
            <Icon name="back" />
          </span>
        </button>
      ) : (
        <span />
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        {eyebrow && <p className="eyebrow" style={{ margin: 0 }}>{eyebrow}</p>}
        <h1 className="title" style={{ fontSize: 26, margin: 0 }}>{title}</h1>
      </div>
    </header>
  )
}

// قايمة موحدة: تحميل، خطأ، فاضي، أو العناصر
export function List({ status, data, onRetry, empty, icon, render }) {
  const { t } = useStore()
  if (status === 'loading') return <Skeleton rows={3} />
  return (
    <div className="stack gap12">
      {status === 'error' && (
        <ErrorState text={t('loadError')} onRetry={onRetry} retryLabel={t('retry')} />
      )}
      {data.length === 0 ? (
        <EmptyState icon={icon} text={empty} />
      ) : (
        data.map((it, i) => (
          <article key={it.id} className={`card reveal d${Math.min(i + 1, 3)}`} style={{ padding: 16 }}>
            {render(it)}
          </article>
        ))
      )}
    </div>
  )
}

// ---------- المسابقات (سؤال اليوم) ----------
// TODO: الإجابة الحقيقية بتتحفظ بدالة daily_answer، وده محتاج اسم وتليفون العضو.
// لحد ما نراجع ده، الشاشة بتعرض السؤال التجريبي بس.
export function Quiz({ onNotify }) {
  const { t } = useStore()
  const q = demo.daily
  const [choice, setChoice] = useState(null)
  if (isConfigured) {
    return (
      <div className="scroll">
        <Head eyebrow={t('questionOfDay')} title={t('quizTitle')} />
        <EmptyState icon="calendar" text="المسابقات لسه مش متاحة في التطبيق الجديد. هتتفعل قريب." />
      </div>
    )
  }

  function pick(i) {
    if (choice !== null) return
    setChoice(i)
    onNotify?.(i === q.correct ? '+10 نقاط · إجابة صح' : `الصح: ${q.options[q.correct]}`)
  }

  return (
    <div className="scroll">
      <Head eyebrow={t('questionOfDay')} title={t('quizTitle')} />
      <section className="card reveal d1" style={{ padding: 20 }}>
        <p className="h3" style={{ margin: '0 0 16px', lineHeight: 1.8 }}>{q.question}</p>
        <div className="stack gap12">
          {q.options.map((opt, i) => {
            const right = choice !== null && i === q.correct
            const wrong = choice === i && i !== q.correct
            return (
              <button
                key={opt}
                type="button"
                className="card press"
                disabled={choice !== null}
                onClick={() => pick(i)}
                style={{
                  padding: '14px 16px',
                  textAlign: 'start',
                  cursor: choice === null ? 'pointer' : 'default',
                  borderColor: right ? 'var(--gold)' : wrong ? 'var(--danger)' : undefined,
                  background: right ? 'var(--gold-soft)' : undefined,
                }}
              >
                {opt}
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

// ---------- الفعاليات ----------
export function Events({ onBack }) {
  const { t } = useStore()
  const { status, data, reload } = useData(async (sb) => {
    const today = new Date().toISOString().slice(0, 10)
    const { data, error } = await sb
      .from('events')
      .select('id,title,kind,event_date,event_time,place')
      .gte('event_date', today)
      .order('event_date')
    if (error) throw error
    return data.map(eventFromRow)
  }, demo.events, 'events')

  return (
    <div className="scroll">
      <Head onBack={onBack} title={t('upcoming')} />
      <List
        status={status}
        data={data}
        onRetry={reload}
        empty={t('empty')}
        icon="calendar"
        render={(e) => (
          <>
            <span className={`tag ${e.tone || ''}`}>{e.when}</span>
            <p className="h3" style={{ margin: '8px 0 0' }}>{e.title}</p>
            <p className="small muted" style={{ margin: '4px 0 0' }}>{e.where}</p>
          </>
        )}
      />
    </div>
  )
}

// ---------- المكتبة ----------
const LIB_CATS = [
  ['all', 'الكل'],
  ['notes', 'ملخصات'],
  ['pdf', 'PDF'],
  ['courses', 'كورسات'],
  ['spiritual', 'روحيات'],
  ['videos', 'فيديوهات'],
]

export function Library() {
  const { t } = useStore()
  const [cat, setCat] = useState('all')
  const { status, data, reload } = useData(async (sb) => {
    const { data, error } = await sb
      .from('resource_items')
      .select('id,category,title,description,url,path')
      .order('created_at', { ascending: false })
    if (error) throw error
    return data
  }, demo.library, 'library')

  const shown = cat === 'all' ? data : data.filter((r) => r.category === cat)

  return (
    <div className="scroll">
      <Head eyebrow={t('libraryTitle')} title={t('libraryTitle')} />
      <div className="row gap8" style={{ overflowX: 'auto', paddingBottom: 12 }}>
        {LIB_CATS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`chip ${cat === id ? 'on' : ''}`}
            aria-pressed={cat === id}
            onClick={() => setCat(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <List
        status={status}
        data={shown}
        onRetry={reload}
        empty={t('empty')}
        icon="library"
        render={(r) => (
          <>
            <p className="h3" style={{ margin: 0 }}>{r.title}</p>
            <p className="small muted" style={{ margin: '4px 0 0' }}>{r.description || r.meta}</p>
            {r.url ? (
              <a className="btn btn-soft btn-sm" style={{ marginTop: 12 }} href={r.url} target="_blank" rel="noopener noreferrer">
                <Icon name="play" size="sm" /> فتح
              </a>
            ) : null}
          </>
        )}
      />
    </div>
  )
}

// ---------- الأرشيف ----------
export function Archive() {
  const { t } = useStore()
  const { status, data, reload } = useData(async (sb) => {
    const { data, error } = await sb
      .from('archive_items')
      .select('id,title,year,description')
      .order('year', { ascending: false })
    if (error) throw error
    return data
  }, demo.archive, 'archive')

  return (
    <div className="scroll">
      <Head eyebrow={t('archiveTitle')} title={t('archiveTitle')} />
      <List
        status={status}
        data={data}
        onRetry={reload}
        empty={t('empty')}
        icon="archive"
        render={(a) => (
          <>
            {a.year && <span className="tag">{a.year}</span>}
            <p className="h3" style={{ margin: '8px 0 0' }}>{a.title}</p>
            <p className="small muted" style={{ margin: '4px 0 0' }}>{a.description || a.meta}</p>
          </>
        )}
      />
    </div>
  )
}

// ---------- البحث ----------
function searchDemo(needle) {
  const n = needle.toLowerCase()
  const hit = (s) => (s || '').toLowerCase().includes(n)
  return [
    ...demo.events.filter((e) => hit(e.title)).map((e) => ({ id: 'e' + e.id, kind: 'فعالية', title: e.title, meta: e.where })),
    ...demo.library.filter((l) => hit(l.title)).map((l) => ({ id: 'l' + l.id, kind: 'مكتبة', title: l.title, meta: l.meta })),
    ...demo.archive.filter((a) => hit(a.title)).map((a) => ({ id: 'a' + a.id, kind: 'أرشيف', title: a.title, meta: a.meta })),
  ]
}

export function Search({ onBack }) {
  const { t } = useStore()
  const [q, setQ] = useState('')
  const [res, setRes] = useState({ status: 'idle', data: [] })

  useEffect(() => {
    // بننظف الحروف اللي بتكسر فلتر الداتابيز
    const needle = q.trim().replace(/[%_,()]/g, ' ').trim()
    if (!needle) {
      setRes({ status: 'idle', data: [] })
      return
    }
    let alive = true
    const timer = setTimeout(() => {
      setRes((s) => ({ ...s, status: 'loading' }))
      const pat = `%${needle}%`
      load(async (sb) => {
        const [ev, lib, arc] = await Promise.all([
          sb.from('events').select('id,title,place').ilike('title', pat).limit(10),
          sb.from('resource_items').select('id,title,description').ilike('title', pat).limit(10),
          sb.from('archive_items').select('id,title,year').ilike('title', pat).limit(10),
        ])
        const err = ev.error || lib.error || arc.error
        if (err) throw err
        return [
          ...ev.data.map((r) => ({ id: 'e' + r.id, kind: 'فعالية', title: r.title, meta: r.place })),
          ...lib.data.map((r) => ({ id: 'l' + r.id, kind: 'مكتبة', title: r.title, meta: r.description })),
          ...arc.data.map((r) => ({ id: 'a' + r.id, kind: 'أرشيف', title: r.title, meta: String(r.year) })),
        ]
      }, isConfigured ? [] : searchDemo(needle)).then(({ data, error }) => {
        if (!alive) return
        setRes({ status: error ? 'error' : 'ok', data: data || [] })
      })
    }, 300)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [q])

  return (
    <div className="scroll">
      <Head onBack={onBack} title={t('search')} />
      <input
        className="input"
        type="search"
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('searchPlaceholder')}
        aria-label={t('search')}
      />
      <div className="stack gap12" style={{ marginTop: 16 }}>
        {res.status === 'loading' && <Skeleton rows={2} />}
        {res.status === 'error' && <ErrorState text={t('loadError')} />}
        {res.status === 'ok' && q.trim() && res.data.length === 0 && <EmptyState icon="search" text={t('empty')} />}
        {res.data.map((it) => (
          <article key={it.id} className="card reveal" style={{ padding: 14 }}>
            <span className="tag">{it.kind}</span>
            <p className="h3" style={{ margin: '8px 0 0' }}>{it.title}</p>
            {it.meta && <p className="small muted" style={{ margin: '4px 0 0' }}>{it.meta}</p>}
          </article>
        ))}
      </div>
    </div>
  )
}
