import { Cd } from '../components/Countdown.jsx'
import { startsAtOf } from '../components/Countdown.jsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { isConfigured, supabase } from '../lib/supabase.js'
import { media } from '../lib/settings.js'
import { safeHref } from '../lib/href.js'
import { Icon, BackBtn } from '../components/ui.jsx'
import { Head, useData } from './Main.jsx'
import { QZ } from '../lib/deut.js'
import { useMe } from '../lib/member.js'

// أرقام عربية للعرض (في الإنجليزي أرقام لاتينية)
const AR_D = '٠١٢٣٤٥٦٧٨٩'
const ar = (n) => {
  const s = String(n)
  try {
    if (localStorage.getItem('ava.lang') === 'en') return s
  } catch {}
  return s.replace(/\d/g, (d) => AR_D[+d])
}

// هوية الجهاز للتصويت والامتحان. نفس مفاتيح التطبيق القديم عشان حالة الناس تفضل محفوظة.
function store(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k)
    localStorage.setItem(k, v)
  } catch {
    return null
  }
  return v
}
function voterId() {
  let v = store('ava_voter')
  if (!v) {
    v = crypto.randomUUID ? crypto.randomUUID() : 'v' + Date.now() + Math.random().toString(16).slice(2)
    store('ava_voter', v)
  }
  return v
}

/* ---------- التصويت (Welcome Day) ---------- */
export function Poll({ onBack }) {
  const { t } = useStore()
  const [state, setState] = useState({ phase: 'loading', poll: null, results: {}, mode: 'vote' })
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef(null)

  const refreshResults = useCallback(async (poll) => {
    if (!poll || !isConfigured) return
    const { data, error } = await supabase.rpc('poll_results', { p_poll: poll.id })
    if (!error && data) {
      const R = {}
      data.forEach((x) => {
        R[x.option_id] = +x.votes
      })
      setState((s) => ({ ...s, results: R }))
    }
  }, [])

  const loadPoll = useCallback(async () => {
    if (!isConfigured) {
      setState({ phase: 'empty', poll: null, results: {}, mode: 'vote' })
      return
    }
    try {
      // التصويت مستقل عن المسابقات: أحدث تصويت شغال (غير امتحان المسابقة)
      const { data: ps, error } = await supabase.from('polls').select('*').or('slug.is.null,slug.neq.quiz-deuteronomy').order('created_at', { ascending: false }).limit(10)
      const p = (ps || []).find((x) => x.status === 'open' && !(x.closes_at && new Date(x.closes_at) <= new Date())) || (ps || [])[0]
      if (error || !p) {
        setState({ phase: 'empty', poll: null, results: {}, mode: 'vote' })
        return
      }
      const { data: opts, error: oe } = await supabase.from('poll_options').select('*').eq('poll_id', p.id).order('sort')
      if (oe || !opts?.length) {
        setState({ phase: 'empty', poll: null, results: {}, mode: 'vote' })
        return
      }
      const poll = { ...p, options: opts }
      setState({ phase: 'ok', poll, results: {}, mode: 'vote' })
      refreshResults(poll)
      clearInterval(timer.current)
      timer.current = setInterval(() => !document.hidden && refreshResults(poll), 20000)
    } catch {
      setState((s) => (s.phase === 'loading' ? { ...s, phase: 'error' } : s))
    }
  }, [refreshResults])

  useEffect(() => {
    loadPoll()
    return () => clearInterval(timer.current)
  }, [loadPoll])

  const poll = state.poll
  const open = poll && poll.status === 'open' && !(poll.closes_at && new Date(poll.closes_at) <= new Date())
  const mine = poll ? store('ava_vote_' + poll.id) : null
  const showRes = state.mode === 'res' || !open || !!mine
  const total = poll ? poll.options.reduce((a, o) => a + (+state.results[o.id] || 0), 0) : 0
  const max = poll ? Math.max(0, ...poll.options.map((o) => +state.results[o.id] || 0)) : 0

  const vote = async () => {
    if (!selected || busy || !poll) return
    setBusy(true)
    const { error } = await supabase.from('poll_votes').insert({ poll_id: poll.id, option_id: selected, voter_id: voterId() })
    // لو صوّت قبل كده من جهاز تاني بنحفظ إنه صوّت برضه، عشان يشوف النتيجة
    store('ava_vote_' + poll.id, error ? 'x' : selected)
    setBusy(false)
    refreshResults(poll)
  }

  return (
    <div className="scroll">
      <Head eyebrow={t('pollTitle')} title={t('pollTitle')} onBack={onBack} />
      {state.phase === 'loading' && <p className="muted small">{t('loading')}</p>}
      {state.phase === 'error' && (
        <p className="muted small">
          {t('netError')}{' '}
          <button type="button" className="btn btn-soft btn-sm" onClick={loadPoll}>
            {t('retry')}
          </button>
        </p>
      )}
      {state.phase === 'empty' && (
        <div className="card" style={{ padding: 20, textAlign: 'center' }}>
          <p className="h3" style={{ margin: 0 }}>{t('pollEmpty')}</p>
          <p className="small muted" style={{ marginTop: 6 }}>{t('pollEmptySub')}</p>
        </div>
      )}
      {poll && (
        <div className="card" style={{ padding: 18 }}>
          <div className="row between" style={{ alignItems: 'center' }}>
            <p className="h3" style={{ margin: 0 }}>{poll.question}</p>
            <span className={`tag ${open ? '' : 'off'}`}>{open ? t('pollOpen') : t('pollClosed')}</span>
          </div>
          {open && poll.closes_at && <p style={{ margin: '4px 0 0' }}><Cd to={poll.closes_at} k="polls" pre="التصويت يقفل بعد" /></p>}
          {poll.description && <p className="small muted" style={{ marginTop: 6 }}>{poll.description}</p>}
          <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
            {poll.options.map((o) => {
              const n = +state.results[o.id] || 0
              const pc = total ? Math.round((n * 100) / total) : 0
              const voted = mine === o.id
              if (showRes) {
                return (
                  <div
                    key={o.id}
                    className="card"
                    style={{ padding: '10px 12px', border: voted ? '2px solid var(--gold)' : undefined }}
                  >
                    <div className="row between">
                      <span>
                        {o.label}
                        {o.place ? <span className="small muted"> · {o.place}</span> : null}
                        {voted ? ' ✓' : ''}
                      </span>
                      <b>{ar(pc)}{t('٪')}</b>
                    </div>
                    <div style={{ height: 6, borderRadius: 6, background: 'var(--gold-soft)', marginTop: 8, overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${pc}%`,
                          background: n === max && total ? 'var(--gold)' : 'var(--gold-soft)',
                          borderRadius: 6,
                          transition: 'width .5s',
                        }}
                      />
                    </div>
                  </div>
                )
              }
              return (
                <button
                  key={o.id}
                  type="button"
                  className={`card ${selected === o.id ? 'on' : ''}`}
                  style={{
                    padding: '12px 14px',
                    textAlign: 'right',
                    border: selected === o.id ? '2px solid var(--gold)' : undefined,
                    cursor: 'pointer',
                  }}
                  onClick={() => setSelected(o.id)}
                >
                  {o.label}
                  {o.place ? <span className="small muted"> · {o.place}</span> : null}
                </button>
              )
            })}
          </div>
          <div className="row gap8" style={{ marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="small muted">{t('pollTotal')}: {ar(total)}</span>
            {mine && <span className="tag">{t('pollThanks')}</span>}
            {!showRes && (
              <button type="button" className="btn btn-gold btn-sm" disabled={!selected || busy} onClick={vote}>
                {t('pollVote')}
              </button>
            )}
            {!showRes && (
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setState((s) => ({ ...s, mode: 'res' }))}>
                {t('pollShowRes')}
              </button>
            )}
            {showRes && open && !mine && (
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setState((s) => ({ ...s, mode: 'vote' }))}>
                {t('pollBack')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- المسابقات ---------- */
const until = (d) => Math.ceil((new Date(d) - new Date()) / 86400000)
const compClosed = (c) => c.status === 'closed' || (c.deadline && until(c.deadline) < 0)

function CompCard({ c }) {
  const { t } = useStore()
  const closed = compClosed(c)
  const left = c.deadline && !closed ? until(c.deadline) : null
  const desc = c.description || ''
  return (
    <article className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ position: 'relative', background: 'var(--gold-soft)', padding: 12, display: 'grid', placeItems: 'center' }}>
        {c.image_path ? (
          <div style={{ width: 'min(100%, 220px)', aspectRatio: '1 / 1', borderRadius: 12, overflow: 'hidden', background: 'var(--surface)', display: 'grid', placeItems: 'center' }}>
            <img src={media(c.image_path)} alt={c.title || ''} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
          </div>
        ) : (
          <div style={{ width: 'min(100%, 220px)', aspectRatio: '1 / 1', display: 'grid', placeItems: 'center' }}>
            <Icon name="quiz" />
          </div>
        )}
        <span className="tag" style={{ position: 'absolute', top: 10, insetInlineStart: 10 }}>
          {closed ? t('compEnded') : t('compOpen')}
        </span>
      </div>
      <div style={{ padding: 16 }}>
        <p className="h3" style={{ margin: 0 }}>{c.title}</p>
        {desc && (
          <>
            <p className="small muted" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.9 }}>
              {desc}
            </p>
          </>
        )}
        {(c.prize || c.deadline) && (
          <div className="row gap12" style={{ marginTop: 10, flexWrap: 'wrap' }}>
            {c.prize && (
              <span className="small">
                <b>{t('compPrize')}:</b> {c.prize}
              </span>
            )}
            {c.deadline && (
              <span className="small">
                <b>{t('compDeadline')}:</b> {new Date(c.deadline).toLocaleDateString('ar-EG')}
                {left !== null && ` (${left === 0 ? t('today') : t('daysLeft').replace('{n}', ar(left))})`}
                {left !== null && <> <Cd to={startsAtOf(c.deadline, '23:59')?.ts} k="competitions" pre="تقفل بعد" /></>}
              </span>
            )}
          </div>
        )}
        {closed && c.winners && (
          <p className="small" style={{ marginTop: 10 }}>
            <b>{t('compWinners')}:</b> {c.winners}
          </p>
        )}
        {!closed && safeHref(c.link) && (
          <a className="btn btn-gold btn-sm" style={{ marginTop: 12 }} href={safeHref(c.link)} target="_blank" rel="noopener noreferrer">
            {t('compJoin')}
          </a>
        )}
      </div>
    </article>
  )
}

/* ---------- مسابقات المنشأة من لوحة الأدمن (أسئلة من قاعدة البيانات) ---------- */
function AutoQuiz({ z }) {
  const { me } = useMe()
  const [st, setSt] = useState('idle') // idle | loading | run | done | taken | err
  const [qs, setQs] = useState([])
  const [pick, setPick] = useState({})
  const [name, setName] = useState('')
  const [res, setRes] = useState(null)
  const [t0, setT0] = useState(0)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useState(null)
  const [endAt, setEndAt] = useState(0)
  const live = useRef({})
  live.current = { pick, name, qs, busy, st }
  const nowMs = Date.now()
  const notYet = z.opens_at && new Date(z.opens_at).getTime() > nowMs
  const over = z.closes_at && new Date(z.closes_at).getTime() < nowMs
  useEffect(() => { if (me?.full_name) setName(me.full_name) }, [me])
  const key = 'ava_az_' + z.id
  const prev = (() => { try { return JSON.parse(store(key) || 'null') } catch { return null } })()
  const start = async () => {
    if (name.trim().length < 3) return setMsg('اكتب اسمك بالكامل')
    setSt('loading'); setMsg('')
    const tk = await supabase.rpc('quiz_taken2', { p_quiz: z.id, p_name_key: qNorm(name), p_device: voterId() })
    if (tk.data) { setSt('taken'); return }
    const sr = await supabase.rpc('quiz_start', { p_quiz: z.id, p_device: voterId() })
    if (sr.error) { setSt('err'); setMsg(/not_open/.test(sr.error.message) ? 'المسابقة لسه ما بدأتش' : /ended/.test(sr.error.message) ? 'المسابقة انتهت' : /closed/.test(sr.error.message) ? 'المسابقة اتقفلت' : 'حصلت مشكلة، حاول تاني'); return }
    const si = Array.isArray(sr.data) ? sr.data[0] : sr.data
    const lim = si?.s_limit
    let end = 0
    if (lim) {
      const off = new Date(si.s_now).getTime() - Date.now()
      end = new Date(si.s_at).getTime() + lim * 60000 - off
      if (end <= Date.now()) { setSt('err'); setMsg('وقتك في المسابقة خلص'); return }
    }
    const { data, error } = await supabase.rpc('quiz_get', { p_quiz: z.id })
    if (error || !data?.length) { setSt('err'); setMsg('المسابقة لسه مفيهاش أسئلة'); return }
    setQs(data); setPick({}); setEndAt(end); setLeft(end ? Math.max(0, Math.round((end - Date.now()) / 1000)) : null); setT0(si?.s_at ? new Date(si.s_at).getTime() : Date.now()); setSt('run')
  }
  useEffect(() => {
    if (st !== 'run' || !endAt) return undefined
    const id = setInterval(() => {
      const r = Math.max(0, Math.round((endAt - Date.now()) / 1000))
      setLeft(r)
      if (r <= 0) { clearInterval(id); submit(true) }
    }, 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st, endAt])
  const submit = async (force) => {
    const { pick, name, qs, busy } = live.current
    if (busy) return
    const nleft = qs.filter((q) => pick[q.id] == null).length
    if (force !== true && nleft && !window.confirm(`فاضل ${nleft} سؤال من غير إجابة. تسلّم؟`)) return
    setBusy(true)
    const { data, error } = await supabase.rpc('quiz_submit', { p_quiz: z.id, p_name: name.trim(), p_device: voterId(), p_answers: pick, p_seconds: Math.round((Date.now() - t0) / 1000) })
    setBusy(false)
    if (error) { if (/taken/.test(error.message)) { setSt('taken'); return } setMsg(/time_over/.test(error.message) ? 'الوقت خلص قبل ما الإجابات توصل' : /closed|ended/.test(error.message) ? 'المسابقة اتقفلت' : 'حصلت مشكلة، حاول تاني'); if (force === true) setSt('err'); return }
    const r = Array.isArray(data) ? data[0] : data
    store(key, JSON.stringify(r))
    setRes(r); setSt('done')
  }
  return (
    <article className="card" style={{ padding: 16 }}>
      <p className="h3" style={{ margin: 0 }}>🏆 {z.title}</p>
      {z.description && <p className="small muted" style={{ marginTop: 6 }}>{z.description}</p>}
      {z.time_limit_min && st === 'idle' && !prev && <p className="small" style={{ marginTop: 8 }}>⏱️ وقت المسابقة {z.time_limit_min} دقيقة، بيبدأ لما تدوس «ابدأ» والإجابات بتتسلّم لوحدها لما الوقت يخلص.</p>}
      {notYet && st === 'idle' && !prev && <p className="small" style={{ marginTop: 8 }}>📅 بتبدأ {new Date(z.opens_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'full', timeStyle: 'short' })}</p>}
      {over && st === 'idle' && !prev && <p className="small" style={{ marginTop: 8 }}>المسابقة انتهت.</p>}
      {(st === 'idle' || st === 'err' || st === 'loading') && (prev && st === 'idle' ? <p className="small" style={{ marginTop: 10 }}>✅ شاركت: نتيجتك {prev.score} من {prev.total}</p> : (
        <div className="stack gap8" style={{ marginTop: 10 }}>
          <input className="input" placeholder="اسمك بالكامل" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" className="btn btn-gold btn-sm" disabled={st === 'loading' || notYet || over} onClick={start}>{st === 'loading' ? '...' : 'ابدأ المسابقة'}</button>
        </div>
      ))}
      {st === 'taken' && <p className="small" style={{ marginTop: 10 }}>شاركت في المسابقة دي قبل كده.</p>}
      {msg && <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>{msg}</p>}
      {st === 'run' && (
        <div className="stack gap12" style={{ marginTop: 12 }}>
          {left != null && <div className="card" style={{ position: 'sticky', top: 6, zIndex: 5, padding: '8px 12px', textAlign: 'center', fontWeight: 700, color: left <= 60 ? 'var(--danger)' : undefined }}>⏱️ {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</div>}
          {qs.map((q, i) => (
            <div key={q.id} className="stack gap8">
              <b className="small">{i + 1}. {q.question}</b>
              {(q.options || []).map((o, k) => (
                <button key={k} type="button" className={`chip ${pick[q.id] === k ? 'on' : ''}`} style={{ textAlign: 'start', justifyContent: 'flex-start' }} aria-pressed={pick[q.id] === k} onClick={() => setPick((p) => ({ ...p, [q.id]: k }))}>{o}</button>
              ))}
            </div>
          ))}
          <button type="button" className="btn btn-gold" disabled={busy} onClick={() => submit()}>{busy ? '...' : 'تسليم الإجابات'}</button>
        </div>
      )}
      {st === 'done' && res && <p className="h3" style={{ marginTop: 12 }}>🎉 نتيجتك: {res.score} من {res.total}</p>}
    </article>
  )
}

export function Competitions({ onBack }) {
  const { t } = useStore()
  const [f, setF] = useState('all')
  const { status, data, reload } = useData(async (sb) => {
    const { data, error } = await sb.from('competitions').select('*').order('created_at', { ascending: false })
    if (error) throw error
    return data
  }, [], 'comps')

  const [quizzes, setQuizzes] = useState([])
  useEffect(() => {
    if (!isConfigured) return
    supabase.from('quizzes').select('id,title,description,time_limit_min,opens_at,closes_at').eq('status', 'open').order('created_at', { ascending: false }).then(({ data: d }) => setQuizzes(d || []))
  }, [])
  const rows = (data || []).filter((c) => f === 'all' || (f === 'open' ? !compClosed(c) : compClosed(c)))

  return (
    <div className="scroll">
      <Head eyebrow={t('compsTitle')} title={t('compsTitle')} onBack={onBack} />
            {(quizzes || []).map((z) => <div key={z.id} style={{ marginBottom: 12 }}><AutoQuiz z={z} /></div>)}
      {!!(data || []).length && (
        <div className="row gap8" style={{ paddingBottom: 12 }}>
          {[
            ['all', 'compAll'],
            ['open', 'compOpenF'],
            ['closed', 'compClosedF'],
          ].map(([id, key]) => (
            <button key={id} type="button" className={`chip ${f === id ? 'on' : ''}`} aria-pressed={f === id} onClick={() => setF(id)}>
              {t(key)}
            </button>
          ))}
        </div>
      )}
      {status === 'ok' && !(data || []).length ? (
        <div className="card" style={{ padding: 20, textAlign: 'center' }}>
          <p className="h3" style={{ margin: 0 }}>{t('compsEmpty')}</p>
          <p className="small muted" style={{ marginTop: 6 }}>{t('compsEmptySub')}</p>
        </div>
      ) : status === 'ok' && !rows.length ? (
        <p className="muted small">{t('compsFilterEmpty')}</p>
      ) : (
        status === 'loading' ? <p className="muted small">…</p> : (
          <div className="stack gap12">
            {rows.map((c) => <CompCard key={c.id} c={c} />)}
          </div>
        )
      )}
    </div>
  )
}

/* ---------- امتحان سفر التثنية (مرة واحدة) ---------- */
const QPART = { mcq: 'الجزء الأول: اختيار من متعدد', tf: 'الجزء التاني: صح وغلط' }
const QKEY = 'ava_quiz_done'
const qShuffle = (a) => {
  a = a.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const qNorm = (s) =>
  String(s || '')
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .toLowerCase()
const qDone = () => {
  try {
    return JSON.parse(store(QKEY) || 'null')
  } catch {
    return null
  }
}

export function Exam({ onBack, embedded }) {
  const { t } = useStore()
  const { me } = useMe()
  const [open, setOpen] = useState(false)
  const [why, setWhy] = useState('')
  const [name, setName] = useState(() => store('ava_qname') || '')
  const [msg, setMsg] = useState('')
  const [qs, setQs] = useState(null) // {name,list,i,pick,t0}
  const [done, setDone] = useState(qDone)
  const [revFilter, setRevFilter] = useState('all')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (me?.full_name && !store('ava_qname')) setName(me.full_name)
  }, [me])

  useEffect(() => {
    if (!isConfigured) {
      setWhy(t('examWhyNoConfig'))
      return
    }
    ;(async () => {
      try {
        const { data, error } = await supabase.from('polls').select('status,closes_at').eq('slug', 'quiz-deuteronomy').maybeSingle()
        let w = ''
        if (error) w = t('examWhyErr')
        else if (!data) w = t('examWhyMissing')
        else if (data.status !== 'open') w = t('examWhyClosed')
        else if (data.closes_at && new Date(data.closes_at) <= new Date()) w = t('examWhyExpired')
        setWhy(w)
        setOpen(!w)
      } catch {
        setWhy(t('examWhyErr'))
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const start = async () => {
    const n = name.trim()
    if (n.split(/\s+/).length < 2 || n.length < 5) {
      setMsg(t('examNameShort'))
      return
    }
    setBusy(true)
    setMsg('')
    if (isConfigured) {
      try {
        const { data, error } = await supabase.rpc('quiz_taken', { p_quiz: 'deuteronomy', p_name_key: qNorm(n), p_device: voterId() })
        if (error) throw error
        if (data) {
          setMsg(t('examTakenBefore'))
          setBusy(false)
          return
        }
      } catch {
        setMsg(t('examNetErr'))
        setBusy(false)
        return
      }
    }
    store('ava_qname', n)
    let list = []
    ;['mcq', 'tf'].forEach((part) => {
      const items = QZ[part].map((q) => {
        if (part === 'tf') return { part, q: q.q, o: ['صح', 'غلط'], a: q.a ? 0 : 1, x: q.x }
        const idx = qShuffle([0, 1, 2, 3])
        return { part, q: q.q, o: idx.map((k) => q.o[k]), a: idx.indexOf(q.a), x: q.x }
      })
      list = list.concat(qShuffle(items))
    })
    setBusy(false)
    setQs({ name: n, list, i: 0, pick: list.map(() => -1), t0: Date.now() })
  }

  const finish = async () => {
    const total = qs.list.length
    const left = qs.pick.filter((x) => x < 0).length
    if (left && !window.confirm(t('examConfirmLeft').replace('{n}', ar(left)))) return
    if (!left && !window.confirm(t('examConfirmSubmit'))) return
    let sm = 0
    let st = 0
    const res = qs.list.map((q, i) => {
      const ok = qs.pick[i] === q.a
      if (ok) q.part === 'mcq' ? sm++ : st++
      return { p: q.part, q: q.q, m: qs.pick[i] >= 0 ? q.o[qs.pick[i]] : '', r: q.o[q.a], x: q.x, ok }
    })
    const d = { name: qs.name, score: sm + st, total, sm, st, secs: Math.round((Date.now() - qs.t0) / 1000), res, saved: false }
    if (isConfigured) {
      setBusy(true)
      const { error } = await supabase.from('quiz_results').insert({
        quiz: 'deuteronomy',
        part: 'all',
        name: qs.name,
        name_key: qNorm(qs.name),
        device_id: voterId(),
        score: d.score,
        total,
        score_mcq: sm,
        score_tf: st,
        seconds: d.secs,
      })
      setBusy(false)
      if (error && error.code === '23505') {
        setQs(null)
        setMsg(t('examTakenBefore'))
        return
      }
      if (error) {
        setMsg(t('examNetErr'))
        return
      }
      d.saved = true
    }
    store(QKEY, JSON.stringify(d))
    setQs(null)
    setDone(d)
  }

  /* شاشة النتيجة والمراجعة */
  if (done) {
    const pc = done.score / done.total
    const verdict =
      pc === 1 ? t('ممتاز، كل إجاباتك صح 🎉') : pc >= 0.8 ? t('جميل جداً، ربنا يباركك') : pc >= 0.5 ? t('جيد، وبالمذاكرة ستكون أفضل') : t('ولا يهمك، افتح سفر التثنية وذاكر وهتبقى أحسن')
    const wrong = done.res.filter((x) => !x.ok).length
    const shown = done.res.filter((x) => revFilter === 'all' || !x.ok)
    let last = ''
    return (
      <div className="scroll">
        {embedded ? (
          <p className="eyebrow" style={{ margin: '4px 0 10px' }}>{t('examTitle')}</p>
        ) : (
          <Head eyebrow={t('examTitle')} title={t('examTitle')} onBack={onBack} />
        )}
        <div className="card" style={{ padding: 20, textAlign: 'center' }}>
          <span className="tag">{t('examDoneTag')}</span>
          <p className="small muted" style={{ marginTop: 8 }}>{done.name}</p>
          <p className="title" style={{ fontSize: 34, margin: '6px 0' }}>
            {ar(done.score)} / {ar(done.total)}
          </p>
          <p className="h3" style={{ margin: 0 }}>{verdict}</p>
          <div className="row gap8" style={{ justifyContent: 'center', marginTop: 12, flexWrap: 'wrap' }}>
            <span className="tag">{t('اختيار من متعدد')}: {ar(done.sm)} / {ar(15)}</span>
            <span className="tag">{t('صح وغلط')}: {ar(done.st)} / {ar(15)}</span>
            <span className="tag">{t('الوقت')}: {ar(Math.floor(done.secs / 60))} {t('د')} {t('و')}{ar(done.secs % 60)} {t('ث')}</span>
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>
            {done.saved ? t('examSaved') : t('examNotSaved')}
          </p>
        </div>
        <div className="row gap8" style={{ padding: '14px 0' }}>
          <button type="button" className={`chip ${revFilter === 'all' ? 'on' : ''}`} onClick={() => setRevFilter('all')}>
            {t('examAllQ')} ({ar(done.total)})
          </button>
          <button type="button" className={`chip ${revFilter === 'bad' ? 'on' : ''}`} onClick={() => setRevFilter('bad')}>
            {t('examWrongQ')} ({ar(wrong)})
          </button>
        </div>
        <div style={{ display: 'grid', gap: 10, paddingBottom: 20 }}>
          {shown.map((x, i) => {
            const head = x.p !== last ? ((last = x.p), <p key={'h' + i} className="eyebrow" style={{ margin: '8px 0 0' }}>{t(QPART[x.p])}</p>) : null
            return (
              <div key={i}>
                {head}
                <article className="card" style={{ padding: 14, borderInlineStart: `4px solid ${x.ok ? 'var(--ok)' : 'var(--danger)'}` }}>
                  <p className="h3" style={{ margin: 0, fontSize: 15 }}>{x.q}</p>
                  <p className="small" style={{ margin: '6px 0 0' }}>
                    {t('إجابتك: ')}<b>{t(x.m || 'ما جاوبتش')}</b> {x.ok ? '✓' : '✗'}
                  </p>
                  {!x.ok && (
                    <p className="small" style={{ margin: '4px 0 0' }}>
                      {t('الإجابة الصح: ')}<b>{t(x.r)}</b>
                    </p>
                  )}
                  <p className="small muted" style={{ margin: '4px 0 0' }}>{x.x}</p>
                </article>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  /* شاشة الأسئلة */
  if (qs) {
    const q = qs.list[qs.i]
    const total = qs.list.length
    const lastQ = qs.i === total - 1
    const got = qs.pick.filter((x) => x >= 0).length
    const pick = (k) => {
      const p = qs.pick.slice()
      p[qs.i] = k
      setQs({ ...qs, pick: p })
    }
    return (
      <div className="scroll">
        <div className="row between" style={{ paddingTop: 20 }}>
          {!embedded && <BackBtn label={t('back')} onClick={() => (qs.i > 0 ? setQs({ ...qs, i: qs.i - 1 }) : onBack?.())} />}
          <span className="small muted">{t(QPART[q.part])}</span>
          <span className="small muted">
            {t('سؤال')} {ar(qs.i + 1)} {t('من')} {ar(total)}
          </span>
        </div>
        <div style={{ height: 6, borderRadius: 6, background: 'var(--gold-soft)', margin: '10px 0 18px', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${((qs.i + 1) / total) * 100}%`, background: 'var(--gold)', borderRadius: 6, transition: 'width .3s' }} />
        </div>
        <p className="h3" style={{ marginTop: 0 }}>{q.q}</p>
        <div style={{ display: 'grid', gap: 8 }}>
          {q.o.map((o, k) => (
            <button
              key={k}
              type="button"
              className="card"
              style={{
                padding: '12px 14px',
                textAlign: 'right',
                cursor: 'pointer',
                border: qs.pick[qs.i] === k ? '2px solid var(--gold)' : undefined,
              }}
              onClick={() => pick(k)}
            >
              {t(o)}
            </button>
          ))}
        </div>
        <div className="row between" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-soft btn-sm" disabled={!qs.i} onClick={() => setQs({ ...qs, i: qs.i - 1 })}>
            {t('examPrev')}
          </button>
          {lastQ ? (
            <button type="button" className="btn btn-gold" disabled={busy} onClick={finish}>
              {busy ? t('loading') : t('examSubmit')}
            </button>
          ) : (
            <button type="button" className="btn btn-gold" onClick={() => setQs({ ...qs, i: qs.i + 1 })}>
              {t('examNext')}
            </button>
          )}
        </div>
        <p className="small muted" style={{ textAlign: 'center', marginTop: 10 }}>
          {t('جاوبت على')} {ar(got)} {t('من')} {ar(total)}
        </p>
        {msg && <p className="small" style={{ textAlign: 'center', color: 'var(--danger)' }}>{msg}</p>}
      </div>
    )
  }

  /* الشاشة الافتتاحية */
  return (
    <div className={embedded ? undefined : 'scroll'}>
      {embedded ? (
        <p className="eyebrow" style={{ margin: '4px 0 10px' }}>{t('examTitle')}</p>
      ) : (
        <Head eyebrow={t('examTitle')} title={t('examTitle')} onBack={onBack} />
      )}
      <div className="card" style={embedded ? { padding: 16, width: 'min(100%, 340px)', aspectRatio: '1 / 1', margin: '0 auto 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box' } : { padding: 20 }}>
        <div>
        <span className="tag">{open ? t('examOpen') : t('examClosed')}</span>
        <p className="h3" style={{ margin: '10px 0 4px' }}>{t('examTitle')}</p>
        <p className="small muted" style={{ margin: 0 }}>{t('examSub')}</p>
        </div>
        <div className={embedded ? undefined : 'row gap12'} style={embedded ? { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, textAlign: 'center', margin: '10px 0' } : { marginTop: 14, flexWrap: 'wrap', textAlign: 'center' }}>
          {[
            [30, 'سؤال'],
            [15, 'اختيار من متعدد'],
            [15, 'صح وغلط'],
            [1, 'محاولة واحدة'],
          ].map(([b, s]) => (
            <div key={s} style={embedded ? { padding: '6px 2px', borderRadius: 10, background: 'var(--gold-soft)' } : { flex: 1, minWidth: 90, padding: 10, borderRadius: 12, background: 'var(--gold-soft)' }}>
              <b style={{ fontSize: embedded ? 16 : 20 }}>{ar(b)}</b>
              <p className="small muted" style={{ margin: 0, fontSize: embedded ? 10.5 : undefined, lineHeight: 1.4 }}>{t(s)}</p>
            </div>
          ))}
        </div>
        {!embedded && <ol className="small muted" style={{ marginTop: 14, paddingInlineStart: 20, lineHeight: 2 }}>
          <li>{t('examStep1')}</li>
          <li>{t('examStep2')}</li>
          <li>{t('examStep3')}</li>
          <li>{t('examStep4')}</li>
        </ol>}
        {open ? (
          <div style={{ marginTop: 8 }}>
            <label className="small" htmlFor="qn">
              {t('examNameLabel')}
            </label>
            <input
              id="qn"
              className="input"
              maxLength={80}
              autoComplete="name"
              value={name}
              placeholder={t('examNamePh')}
              onChange={(e) => setName(e.target.value)}
              style={{ width: '100%', marginTop: 6, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--line)', font: 'inherit' }}
            />
            <button type="button" className="btn btn-gold" style={{ marginTop: 12, width: '100%' }} disabled={busy} onClick={start}>
              {busy ? t('loading') : t('examStart')}
            </button>
          </div>
        ) : (
          <div className="card" style={{ padding: 14, marginTop: 8, background: 'var(--gold-soft)', textAlign: 'center' }}>
            <b>{t('examLocked')}</b>
            <p className="small muted" style={{ margin: '4px 0 0' }}>{t('examLockedSub')}</p>
            {why && <p className="small muted" style={{ margin: '6px 0 0', opacity: 0.7 }}>({why})</p>}
          </div>
        )}
        {msg && <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>{msg}</p>}
      </div>
    </div>
  )
}
