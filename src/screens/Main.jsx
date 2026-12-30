import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { demo, load, eventFromRow } from '../lib/data.js'
import { isConfigured } from '../lib/supabase.js'
import { Icon, Skeleton, EmptyState, ErrorState } from '../components/ui.jsx'
import { readCache, writeCache } from '../lib/net.js'
import { media } from '../lib/settings.js'
import { safeHref } from '../lib/href.js'
import { useMe } from '../lib/member.js'
import Countdown from '../components/Countdown.jsx'
import { DQ_CAT, dqWho, dqSave, dqForget, dqDigits, dqToday, dqOpen, dqAnswer, dqStats, dqErrText } from '../lib/daily.js'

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
// الوقت والتصحيح على السيرفر (daily_open / daily_answer)، والمتصفح بيعرض بس.
// العضو المربوط بيجاوب باسمه ورقمه المحفوظين، والزائر بيكتبهم مرة واحدة على الجهاز.
const DQ_LET = ['أ', 'ب', 'ج', 'د']

export function Quiz({ onNotify, onBack }) {
  const { t } = useStore()
  const { me, loading: meLoading } = useMe()
  const [st, setSt] = useState({ phase: 'loading' })
  const timer = useRef(null)

  // الوضع التجريبي (مفيش Supabase): سؤال تفاعلي محلي
  const q = demo.daily
  const [choice, setChoice] = useState(null)

  const who =
    me?.full_name && me?.phone ? { name: me.full_name, phone: me.phone } : dqWho()

  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (!isConfigured || meLoading) return undefined
    let alive = true
    dqToday()
      .then((qq) => {
        if (!alive) return
        if (!qq) setSt({ phase: 'empty' })
        else setSt((s) => (s.phase === 'loading' ? { phase: 'intro', q: qq } : s))
      })
      .catch(() => alive && setSt({ phase: 'error' }))
    return () => {
      alive = false
    }
  }, [meLoading, tries])

  useEffect(() => () => clearInterval(timer.current), [])

  function startTick(end, off) {
    clearInterval(timer.current)
    const step = () => {
      const left = Math.max(0, Math.ceil((end - (Date.now() + off)) / 1000))
      setSt((s) => (s.phase === 'run' ? { ...s, left } : s))
      if (left <= 0) {
        clearInterval(timer.current)
        setSt((s) => (s.phase === 'run' ? { ...s, phase: 'done', expired: true } : s))
      }
    }
    step()
    timer.current = setInterval(step, 200)
  }

  async function start(name, phone) {
    const w = who || { name: (name || '').trim().replace(/\s+/g, ' '), phone: dqDigits(phone) }
    if (!who) {
      if (w.name.split(' ').length < 2) {
        setSt((s) => ({ ...s, msg: t('dqNeedName') }))
        return
      }
      if (!/^01[0-9]{9}$/.test(w.phone)) {
        setSt((s) => ({ ...s, msg: t('dqNeedPhone') }))
        return
      }
    }
    setSt((s) => ({ ...s, busy: true, msg: '' }))
    try {
      const d = await dqOpen(st.q, w)
      dqSave(w)
      const off = new Date(d.now).getTime() - Date.now()
      const end = new Date(d.expires_at).getTime()
      const qq = { ...st.q, question: d.question, options: d.options, kind: d.kind || st.q.kind, category: d.category || st.q.category }
      if (d.status === 'answered') {
        setSt({ phase: 'done', q: qq, result: { ...d, stored: true }, who: w })
        loadStats(w)
      } else if (d.status === 'expired') {
        setSt({ phase: 'done', q: qq, expired: true, result: d, who: w })
      } else {
        setSt({ phase: 'run', q: qq, qpoints: d.qpoints, who: w, left: 30, end, off })
        startTick(end, off)
      }
    } catch (e) {
      const kind = dqErrText(e)
      setSt((s) => ({ ...s, busy: false, msg: kind === 'not_member' ? t('dqNotMember') : kind === 'account' ? t('هذه العضوية مربوطة بحساب آخر. ادخل من الجهاز أو الحساب المربوط بها، أو اطلب من الأمين فك الربط.') : kind === 'locked' ? t('محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.') : t('loadError') }))
    }
  }

  async function pickLive(i) {
    if (st.phase !== 'run') return
    clearInterval(timer.current)
    setSt((s) => ({ ...s, phase: 'run', busy: true, picked: i }))
    try {
      const d = await dqAnswer(st.q, st.who, i)
      setSt((s) => ({ ...s, phase: 'done', picked: i, result: d }))
      loadStats(st.who)
    } catch (e) {
      const kind = dqErrText(e)
      if (kind === 'expired') {
        setSt((s) => ({ ...s, phase: 'done', expired: true }))
      } else if (kind === 'already') {
        // جاوب قبل كده من جهاز تاني: نحدّث الحالة من السيرفر
        try {
          const d = await dqOpen(st.q, st.who)
          const qq = { ...st.q, question: d.question, options: d.options }
          setSt({ phase: 'done', q: qq, result: { ...d, stored: true }, who: st.who })
          loadStats(st.who)
        } catch {
          setSt((s) => ({ ...s, phase: 'error' }))
        }
      } else {
        setSt((s) => ({ ...s, busy: false, picked: undefined, msg: t('dqRetry') }))
        startTick(st.end, st.off)
      }
    }
  }

  async function loadStats(w) {
    try {
      const s = await dqStats(w)
      setSt((prev) => ({ ...prev, stats: s }))
    } catch {
      /* الإحصائيات مش متاحة: منعرضهاش */
    }
  }

  if (!isConfigured) {
    function pick(i) {
      if (choice !== null) return
      setChoice(i)
      onNotify?.(i === q.correct ? t('+10 نقاط · إجابة صح') : `${t('الصح: ')}${q.options[q.correct]}`)
    }

    return (
      <div className="scroll">
        <Head onBack={onBack} eyebrow={t('questionOfDay')} title={t('quizTitle')} />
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

  const cat = (st.q && (DQ_CAT[st.q.category] || [t('سؤال'), '❓'])) || [t('سؤال'), '❓']
  const opts = st.q?.options || []
  const res = st.result

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow={t('questionOfDay')} title={t('quizTitle')} />

      {st.phase === 'loading' && <Skeleton rows={3} />}
      {st.phase === 'error' && <ErrorState text={t('loadError')} onRetry={() => { setSt({ phase: 'loading' }); setTries((n) => n + 1) }} retryLabel={t('retry')} />}
      {st.phase === 'empty' && (
        <EmptyState icon="quiz" text={t('dqEmpty')} />
      )}

      {st.phase === 'intro' && st.q && (
        <section className="card reveal d1 stack gap12" style={{ padding: 20 }}>
          <div className="row gap8">
            <span className="tag">{cat[1]} {t(cat[0])}</span>
            <span className="tag">{st.q.kind === 'tf' ? t('dqKindTf') : t('dqKindMcq')}</span>
          </div>
          <p className="small muted" style={{ margin: 0 }}>{t('dqRule')}</p>
          {!who && (
            <div className="stack gap12">
              <label className="stack gap8">
                <span className="small">{t('fullName')}</span>
                <input className="input" id="dqN" maxLength={80} autoComplete="name" placeholder={t('dqNamePh')} />
              </label>
              <label className="stack gap8">
                <span className="small">{t('dqPhone')}</span>
                <input className="input" id="dqP" inputMode="numeric" maxLength={14} autoComplete="tel" placeholder="01xxxxxxxxx" style={{ direction: 'ltr', textAlign: 'start' }} />
              </label>
              <p className="small muted" style={{ margin: 0 }}>{t('dqWhoNote')}</p>
            </div>
          )}
          {who && (
            <p className="small" style={{ margin: 0 }}>
              {t('dqReady')} <b>{who.name}</b>{' '}
              {!me?.phone && (
                <button type="button" className="btn-ghost btn-sm" style={{ background: 'none', border: 'none', color: 'var(--gold-text)', fontWeight: 600 }} onClick={() => { dqForget(); setSt({ phase: 'intro', q: st.q }) }}>
                  {t('dqNotYou')}
                </button>
              )}
            </p>
          )}
          {st.msg ? <p className="small" style={{ margin: 0, color: 'var(--danger)' }}>{st.msg}</p> : null}
          <button
            type="button"
            className="btn btn-p"
            disabled={st.busy}
            onClick={() => start(document.getElementById('dqN')?.value, document.getElementById('dqP')?.value)}
          >
            {st.busy ? t('dqChecking') : t('dqStart')}
          </button>
        </section>
      )}

      {st.phase === 'run' && st.q && (
        <section className="card reveal d1 stack gap16" style={{ padding: 20 }}>
          <div className="row between">
            <span className="tag">{cat[1]} {t(cat[0])}</span>
            <span className="tag" style={st.left <= 5 ? { background: 'var(--danger)', color: 'var(--on-danger)' } : undefined}>
              ⏱ {st.left}
            </span>
          </div>
          <div style={{ height: 6, borderRadius: 999, background: 'var(--gold-soft)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${Math.min(30, st.left ?? 30) / 30 * 100}%`, background: 'var(--gold)', transition: 'width .2s linear' }} />
          </div>
          <p className="h3" style={{ margin: 0, lineHeight: 1.8 }}>{st.q.question}</p>
          <p className="small muted" style={{ margin: 0 }}>{t('dqPoints', st.qpoints ?? 10)}</p>
          <div className="stack gap12" role="group" aria-label={t('quizTitle')}>
            {opts.map((opt, i) => (
              <button
                key={i}
                type="button"
                className="card press"
                disabled={st.busy}
                onClick={() => pickLive(i)}
                style={{ padding: '14px 16px', textAlign: 'start', display: 'flex', gap: 10, alignItems: 'center' }}
              >
                {st.q.kind !== 'tf' && <span className="tag">{t(DQ_LET[i])}</span>}
                <span>{opt}</span>
              </button>
            ))}
          </div>
          {st.msg ? <p className="small" style={{ margin: 0, color: 'var(--danger)' }}>{st.msg}</p> : null}
        </section>
      )}

      {st.phase === 'done' && st.q && (
        <section className="card reveal d1 stack gap16" style={{ padding: 20 }}>
          <div className="row gap8">
            <span className="tag">{cat[1]} {t(cat[0])}</span>
          </div>
          <p className="h3" style={{ margin: 0, lineHeight: 1.8 }}>{st.q.question}</p>
          <div className="stack gap12">
            {opts.map((opt, i) => {
              const right = res?.correct != null && i === res.correct
              const wrong = st.picked === i && res && !res.is_correct
              return (
                <div
                  key={i}
                  className="card"
                  style={{
                    padding: '14px 16px',
                    display: 'flex',
                    gap: 10,
                    alignItems: 'center',
                    borderColor: right ? 'var(--gold)' : wrong ? 'var(--danger)' : undefined,
                    background: right ? 'var(--gold-soft)' : undefined,
                    opacity: right || wrong ? 1 : 0.6,
                  }}
                >
                  {st.q.kind !== 'tf' && <span className="tag">{t(DQ_LET[i])}</span>}
                  <span>{opt}</span>
                  {right && <span style={{ marginInlineStart: 'auto' }}>✓</span>}
                  {wrong && <span style={{ marginInlineStart: 'auto' }}>✗</span>}
                </div>
              )
            })}
          </div>
          {st.expired ? (
            <p className="h3" style={{ margin: 0 }}>{t('dqExpired')}</p>
          ) : res ? (
            <>
              <p className="h3" style={{ margin: 0 }}>
                {res.stored ? t('dqStoredBefore') + ' ' : ''}
                {res.is_correct ? t('dqCorrect') : t('dqWrong')}
              </p>
              <p className="small muted" style={{ margin: 0 }}>
                +{res.points || 0} {t('dqPts')}
                {res.seconds != null ? ` · ${t('dqSecs', res.seconds)}` : ''}
              </p>
            </>
          ) : null}
          {st.stats && (
            <p className="small" style={{ margin: 0 }}>
              {t('dqStats', st.stats.total, st.stats.rank, st.stats.players)}
            </p>
          )}
        </section>
      )}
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
            <Countdown date={e.date} time={e.time} />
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

export function Library({ onBack }) {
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
      <Head onBack={onBack} eyebrow={t('libraryTitle')} title={t('libraryTitle')} />
      <div className="row gap8" style={{ overflowX: 'auto', paddingBottom: 12 }}>
        {LIB_CATS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`chip ${cat === id ? 'on' : ''}`}
            aria-pressed={cat === id}
            onClick={() => setCat(id)}
          >
            {t(label)}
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
            {r.url || r.path ? (
              <a
                className="btn btn-soft btn-sm"
                style={{ marginTop: 12 }}
                href={safeHref(r.url) || media(r.path)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="play" size="sm" /> {t('فتح')}
              </a>
            ) : null}
          </>
        )}
      />
    </div>
  )
}

// ---------- مكتبة الصوتيات ----------
function fmtDur(s) {
  const n = Math.round(+s || 0)
  if (!n) return ''
  const m = Math.floor(n / 60)
  const ss = String(n % 60).padStart(2, '0')
  return `${m}:${ss}`
}

export function Audio({ onBack }) {
  const { t } = useStore()
  const [playing, setPlaying] = useState(null) // id المقطع الشغال
  const elRef = useRef(null)
  const { status, data, reload } = useData(async (sb) => {
    const { data, error } = await sb
      .from('audio_items')
      .select('id,title,kind,speaker,duration_sec,path')
      .order('created_at', { ascending: false })
    if (error) throw error
    return data
  }, [], 'audio')

  const stop = useCallback(() => {
    elRef.current?.pause()
    setPlaying(null)
  }, [])
  useEffect(() => stop, [stop]) // نقفل الصوت لما الشخص يطلع من الشاشة

  const toggle = (a) => {
    if (playing === a.id) {
      stop()
      return
    }
    if (!elRef.current) elRef.current = new window.Audio()
    const el = elRef.current
    el.src = media(a.path)
    el.play().catch(() => {})
    el.onended = () => setPlaying(null)
    setPlaying(a.id)
  }

  return (
    <div className="scroll">
      <Head eyebrow={t('audioTitle')} title={t('audioTitle')} onBack={onBack} />
      <List
        status={status}
        data={data}
        onRetry={reload}
        empty={t('empty')}
        icon="audio"
        render={(a) => (
          <div className="row" style={{ alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className={`btn ${playing === a.id ? 'btn-gold' : 'btn-soft'} btn-sm`}
              aria-label={a.title}
              onClick={() => toggle(a)}
            >
              <Icon name={playing === a.id ? 'pause' : 'play'} size="sm" />
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p className="h3" style={{ margin: 0 }}>{a.title}</p>
              <p className="small muted" style={{ margin: '2px 0 0' }}>
                {[a.kind, a.speaker, fmtDur(a.duration_sec)].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
        )}
      />
    </div>
  )
}

// ---------- الأرشيف ----------
export function Archive({ onBack }) {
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
      <Head onBack={onBack} eyebrow={t('archiveTitle')} title={t('archiveTitle')} />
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
            <span className="tag">{t(it.kind)}</span>
            <p className="h3" style={{ margin: '8px 0 0' }}>{it.title}</p>
            {it.meta && <p className="small muted" style={{ margin: '4px 0 0' }}>{it.meta}</p>}
          </article>
        ))}
      </div>
    </div>
  )
}
