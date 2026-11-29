import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Item, Tag, Loading, Modal, ask, useTable, cairoDay } from './kit.jsx'
import { parseQuestions } from './quizparse.js'
import { parseFlexible, isReady } from './quizparse2.js'
import { fileToText } from './qfile.js'
import { certBlob } from './certCanvas.js'

const norm = (s) => (s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim()
const RANK = ['المركز الأول', 'المركز الثاني', 'المركز الثالث']
const cairoOffset = (d) => { try { const m = /GMT([+-]\d+)(?::(\d+))?/.exec(new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', timeZoneName: 'longOffset' }).format(d)); return m ? `${m[1].replace(/^([+-])(\d)$/, '$10$2')}:${m[2] || '00'}` : '+02:00' } catch { return '+02:00' } }
const toCairoISO = (v) => { if (!v) return null; const off = cairoOffset(new Date(v + ':00Z')); const d = new Date(v + ':00' + off); return isNaN(d) ? null : d.toISOString() }
const fromISOCairo = (iso) => { if (!iso) return ''; const d = new Date(iso); const f = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d); return f.replace(' ', 'T') }
const whenAr = (iso) => new Date(iso).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' })
const dateAr = (v) => new Date(v + 'T12:00:00').toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'long', day: 'numeric' })

/* ---------- النتائج + إرسال الشهادة للفائز ---------- */
function Results({ quiz, onClose }) {
  const [rows, setRows] = useState(null)
  const [members, setMembers] = useState([])
  const [ach, setAch] = useState({})
  const [done, setDone] = useState({})
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [pick, setPick] = useState('')
  useEffect(() => {
    ;(async () => {
      const a = await supabase.from('quiz_attempts').select('*').eq('quiz_id', quiz.id).limit(2000)
      setRows((a.data || []).sort((x, y) => y.score - x.score || (x.seconds ?? 9e9) - (y.seconds ?? 9e9)))
      const m = await supabase.from('members').select('id,full_name,photo_path').limit(3000)
      setMembers(m.data || [])
    })()
  }, [quiz.id])
  const byName = useMemo(() => Object.fromEntries(members.map((m) => [norm(m.full_name), m])), [members])
  const byId = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members])
  const send = async (r, i) => {
    setBusy(r.id)
    setMsg('')
    try {
      const m = (r.member_id && byId[r.member_id]) || byName[norm(r.name)]
      if (!m) throw new Error('الاسم ده مش مربوط بعضو في التطبيق')
      const a = (ach[r.id] ?? (RANK[i] || 'المشاركة المتميزة')).trim()
      let photo = null
      if (m.photo_path) {
        try {
          const d = await supabase.storage.from('member-photos').download(m.photo_path)
          if (d.data) { const u = URL.createObjectURL(d.data); photo = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u }) }
        } catch { /* نكمل بدون صورة */ }
      }
      const blob = await certBlob({ photo, name: m.full_name, comp: quiz.title, ach: a, dateText: dateAr(cairoDay()) })
      const path = 'certs/' + crypto.randomUUID() + '.jpg'
      const up = await supabase.storage.from('member-posters').upload(path, blob, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const cap = `🏆 شهادة تقدير: ${quiz.title}\nنتيجتك: ${r.score} من ${r.total}${r.seconds ? ' في ' + Math.max(1, Math.round(r.seconds / 60)) + ' دقيقة' : ''}\n${a}`
      const ins = await supabase.from('member_posters').insert({ member_id: m.id, image_path: path, caption: cap })
      if (ins.error) { await supabase.storage.from('member-posters').remove([path]); throw ins.error }
      setDone((d) => ({ ...d, [r.id]: true }))
    } catch (e) {
      setMsg(e.message || 'حصل خطأ')
    }
    setBusy('')
  }
  const shown = pick ? (rows || []).filter((r) => r.id === pick) : rows
  return (
    <Modal title={'نتائج: ' + quiz.title} onClose={onClose}>
      <div className="stack gap8">
        {!rows && <p className="small muted">...</p>}
        {rows && !rows.length && <p className="small muted">محدش دخل المسابقة لسه.</p>}
        {!!rows?.length && (
          <select className="input" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">— كل المشاركين ({rows.length}) —</option>
            {rows.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
        <p className="small muted" style={{ margin: 0 }}>اختار اسم الفائز واضغط «ابعت الشهادة». بتوصله جوه التطبيق (صورة الشهادة) ومعاها نتيجته.</p>
        {(shown || []).map((r) => {
          const i = rows.indexOf(r)
          return (
            <div key={r.id} className="card stack gap8" style={{ padding: 10 }}>
              <div className="row between"><b>{i + 1}. {r.name}</b><span className="small"><b>{r.score}/{r.total}</b>{r.seconds ? ` · ${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')}` : ''}</span></div>
              <input className="input" value={ach[r.id] ?? (RANK[i] || 'المشاركة المتميزة')} onChange={(e) => setAch((p) => ({ ...p, [r.id]: e.target.value }))} placeholder="المركز أو الإنجاز" />
              <Btn kind="p" disabled={busy === r.id} onClick={() => send(r, i)}>{done[r.id] ? '✅ اتبعتت (ابعتها تاني)' : busy === r.id ? '...' : '🎓 ابعت الشهادة والنتيجة'}</Btn>
            </div>
          )
        })}
        {msg && <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>{msg}</p>}
      </div>
    </Modal>
  )
}

/* ---------- تبويب: إنشاء مسابقة ---------- */
export function QuizTab() {
  const quizzes = useTable('quizzes')
  const qs = useTable('quiz_questions', { order: 'created_at', limit: 10000, select: 'id,quiz_id' })
  const at = useTable('quiz_attempts', { order: 'created_at', limit: 10000, select: 'id,quiz_id' })
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [lim, setLim] = useState('')
  const [op, setOp] = useState('')
  const [cl, setCl] = useState('')
  const [editId, setEditId] = useState(null)
  const [res, setRes] = useState(null)
  const [err, setErr] = useState('')
  const reload = () => { quizzes.reload(); qs.reload(); at.reload() }
  const create = async () => {
    if (title.trim().length < 2) return setErr('اكتب اسم المسابقة')
    const n = lim.trim() === '' ? null : parseInt(lim, 10)
    if (n != null && !(n >= 1 && n <= 600)) return setErr('الوقت بالدقايق من 1 لـ 600')
    const o = toCairoISO(op), c = toCairoISO(cl)
    if (o && c && c <= o) return setErr('معاد الإغلاق لازم يكون بعد معاد الفتح')
    const row = { title: title.trim(), description: desc.trim() || null, time_limit_min: n, opens_at: o, closes_at: c }
    const r = editId ? await supabase.from('quizzes').update(row).eq('id', editId) : await supabase.from('quizzes').insert(row)
    if (r.error) return setErr(r.error.message)
    clear(); reload()
  }
  const clear = () => { setTitle(''); setDesc(''); setLim(''); setOp(''); setCl(''); setErr(''); setEditId(null) }
  const edit = (z) => { setEditId(z.id); setTitle(z.title); setDesc(z.description || ''); setLim(z.time_limit_min ? String(z.time_limit_min) : ''); setOp(fromISOCairo(z.opens_at)); setCl(fromISOCairo(z.closes_at)); setErr(''); window.scrollTo?.({ top: 0, behavior: 'smooth' }) }
  const guard = async (fn) => { try { await fn() } catch (e) { window.alert(e.message || e) } reload() }
  return (
    <div className="stack gap12">
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>{editId ? '✏️ تعديل إعدادات المسابقة' : '＋ مسابقة جديدة'}</b>
        <input className="input" placeholder="اسم المسابقة" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="input" rows={2} style={{ height: 'auto', padding: 12 }} placeholder="وصف قصير (اختياري)" value={desc} onChange={(e) => setDesc(e.target.value)} />
        <label className="small">⏱️ وقت المسابقة بالدقايق (فاضي = من غير وقت)
          <input className="input" type="number" inputMode="numeric" min="1" max="600" placeholder="مثلاً 20" value={lim} onChange={(e) => setLim(e.target.value)} />
        </label>
        <label className="small">📅 بتفتح يوم وساعة (توقيت القاهرة، اختياري)
          <input className="input" type="datetime-local" value={op} onChange={(e) => setOp(e.target.value)} />
        </label>
        <label className="small">🔒 بتقفل يوم وساعة (توقيت القاهرة، اختياري)
          <input className="input" type="datetime-local" value={cl} onChange={(e) => setCl(e.target.value)} />
        </label>
        {err && <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>{err}</p>}
        <div className="row gap8"><Btn kind="p" onClick={create}>{editId ? 'حفظ التعديل' : 'إنشاء المسابقة'}</Btn>{editId && <Btn onClick={clear}>إلغاء</Btn>}</div>
        <p className="small muted" style={{ margin: 0 }}>الوقت بيتحسب من لحظة ما العضو يدوس «ابدأ»، والتسليم بيتم تلقائي لما الوقت يخلص. بعد الإنشاء ادخل «رفع الأسئلة» وارفع الأسئلة والإجابات.</p>
      </section>
      <Loading loading={quizzes.loading} error={quizzes.error} />
      {!quizzes.loading && !quizzes.rows.length && <p className="small muted">لا توجد مسابقات بعد.</p>}
      {quizzes.rows.map((z) => {
        const n = qs.rows.filter((x) => x.quiz_id === z.id).length
        const a = at.rows.filter((x) => x.quiz_id === z.id).length
        const cl = z.status === 'closed'
        return (
          <Item key={z.id} title={z.title} tag={<Tag tone={cl ? 'bad' : n ? 'ok' : ''}>{cl ? 'مقفولة' : n ? 'شغالة' : 'مفيهاش أسئلة'}</Tag>} sub={`${n} سؤال · ${a} مشارك${z.time_limit_min ? ' · ⏱️ ' + z.time_limit_min + ' دقيقة' : ''}${z.opens_at ? ' · تفتح ' + whenAr(z.opens_at) : ''}${z.closes_at ? ' · تقفل ' + whenAr(z.closes_at) : ''}${z.description ? ' · ' + z.description : ''}`}
            actions={<>
              <Btn onClick={() => edit(z)}>تعديل الإعدادات</Btn>
              <Btn onClick={() => setRes(z)}>النتائج والشهادات</Btn>
              <Btn onClick={() => guard(async () => { const r = await supabase.from('quizzes').update({ status: cl ? 'open' : 'closed' }).eq('id', z.id); if (r.error) throw r.error })}>{cl ? 'افتحها' : 'اقفلها'}</Btn>
              <Btn onClick={() => guard(async () => { if (!(await ask(`حذف "${z.title}" بأسئلتها ونتائجها؟`))) return; const r = await supabase.from('quizzes').delete().eq('id', z.id); if (r.error) throw r.error })}>حذف</Btn>
            </>} />
        )
      })}
      {res && <Results quiz={res} onClose={() => setRes(null)} />}
    </div>
  )
}

/* ---------- تبويب: رفع الأسئلة ---------- */
function QCard({ q, i, upd, del }) {
  const bad = !isReady(q)
  const setOpt = (k, v) => upd({ options: q.options.map((o, j) => (j === k ? v : o)) })
  return (
    <div className="card stack gap8" style={{ padding: 10, borderColor: bad ? 'var(--danger)' : undefined, borderWidth: bad ? 2 : undefined, borderStyle: bad ? 'solid' : undefined }}>
      <div className="row between">
        <b className="small">{bad ? '⚠️ ' : ''}سؤال {i + 1}</b>
        <span className="row gap8">
          <button type="button" className="small muted" style={{ background: 'none', border: 0 }} onClick={() => upd(q.kind === 'tf' ? { kind: 'mcq', options: ['', '', '', ''], correct: -1 } : { kind: 'tf', options: ['صح', 'غلط'], correct: -1 })}>{q.kind === 'tf' ? 'خليه اختيارات' : 'خليه صح/غلط'}</button>
          <button type="button" aria-label="حذف" style={{ background: 'none', border: 0 }} onClick={del}>✕</button>
        </span>
      </div>
      {q.flags?.length > 0 && bad && <p className="small" style={{ margin: 0, color: 'var(--danger)' }}>{q.flags.join(' · ')}</p>}
      <textarea className="input" rows={2} dir="auto" style={{ height: 'auto', padding: 10 }} value={q.question} onChange={(e) => upd({ question: e.target.value })} />
      {q.kind === 'tf' ? (
        <div className="row gap8">
          {['صح', 'غلط'].map((t, k) => <Btn key={k} kind={q.correct === k ? 'p' : undefined} onClick={() => upd({ correct: k })}>{q.correct === k ? '✅ ' : ''}{t}</Btn>)}
        </div>
      ) : (
        <div className="stack gap8">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="row gap8" style={{ alignItems: 'center' }}>
              <button type="button" aria-label="الإجابة الصحيحة" onClick={() => upd({ correct: k })} style={{ background: 'none', border: 0, fontSize: 22, lineHeight: 1 }}>{q.correct === k ? '✅' : '⚪'}</button>
              <input className="input" dir="auto" style={{ flex: 1 }} value={q.options[k] ?? ''} placeholder={'اختيار ' + (k + 1)} onChange={(e) => { const o = q.options.slice(); while (o.length < 4) o.push(''); o[k] = e.target.value; upd({ options: o }) }} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function QuizUploadTab() {
  const quizzes = useTable('quizzes')
  const [sel, setSel] = useState('')
  const [newName, setNewName] = useState('')
  const [text, setText] = useState('')
  const [items, setItems] = useState([])
  const [busy, setBusy] = useState(false)
  const [reading, setReading] = useState(false)
  const [msg, setMsg] = useState('')
  const [note, setNote] = useState('')
  const load = (t) => {
    setText(t)
    const piped = t.split('\n').filter((l) => l.trim()).length > 0 && t.split('\n').filter((l) => l.trim()).every((l) => /[|\t]/.test(l))
    if (piped) setItems(parseQuestions(t).items.map((q) => ({ ...q, flags: [] })))
    else setItems(parseFlexible(t))
  }
  const onFile = async (f) => {
    if (!f) return
    setMsg(''); setNote(''); setReading(true)
    try {
      const r = await fileToText(f)
      if (r.note) { setNote(r.note); setItems([]); setText('') } else load(r.text)
    } catch (e) {
      setNote('معرفتش أقرا الملف ده. جرب PDF تاني أو الصق الأسئلة.')
    }
    setReading(false)
  }
  const upd = (i, patch) => setItems((a) => a.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  const ready = items.filter(isReady)
  const bad = items.length - ready.length
  const save = async () => {
    setMsg('')
    if (!ready.length) return setMsg('مفيش أسئلة جاهزة. حدد الإجابة الصحيحة (✅) لكل سؤال.')
    if (bad && !(await ask(`فيه ${bad} سؤال لسه عليه ⚠️ وهيتخطى. تكمل بـ ${ready.length} سؤال؟`))) return
    setBusy(true)
    try {
      const id = sel
      if (!id) throw new Error('اختار المسابقة الأول (بتتعمل من تبويب «إنشاء مسابقة»)')
      const ex = await supabase.from('quiz_questions').select('sort').eq('quiz_id', id).order('sort', { ascending: false }).limit(1)
      const base = ex.data?.[0]?.sort || 0
      const rows = ready.map((q, i) => ({ quiz_id: id, sort: base + i + 1, kind: q.kind, question: q.question.trim(), options: q.kind === 'tf' ? ['صح', 'غلط'] : q.options.map((o) => o.trim()).filter(Boolean), correct: q.correct }))
      // لو في اختيار فاضي قبل الإجابة، نظبط رقم الإجابة بعد حذف الفاضي
      ready.forEach((q, i) => { if (q.kind === 'mcq') { const kept = q.options.map((o, k) => [o.trim(), k]).filter(([o]) => o); rows[i].correct = kept.findIndex(([, k]) => k === q.correct) } })
      if (rows.some((r) => r.correct < 0)) throw new Error('إجابة صحيحة على اختيار فاضي. اكتب الاختيار أو غيّر الإجابة.')
      const r = await supabase.from('quiz_questions').insert(rows)
      if (r.error) throw r.error
      setMsg(`✅ اترفع ${rows.length} سؤال والمسابقة ظهرت للأعضاء`)
      setText(''); setItems([]); setSel(id); quizzes.reload()
    } catch (e) {
      setMsg(e.message || 'حصل خطأ')
    }
    setBusy(false)
  }
  return (
    <div className="stack gap12">
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>📤 رفع الأسئلة</b>
        <select className="input" value={sel} onChange={(e) => setSel(e.target.value)}>
          <option value="">اختار المسابقة…</option>
          {quizzes.rows.map((z) => <option key={z.id} value={z.id}>{z.title}</option>)}
        </select>
        {!quizzes.rows.length && <p className="small muted" style={{ margin: 0 }}>اعمل مسابقة الأول من تبويب «إنشاء مسابقة». الاسم والوقت والمعاد هناك، وهنا الأسئلة والإجابات بس.</p>}
        <label className="btn btn-p" style={{ textAlign: 'center', cursor: 'pointer', display: 'block', padding: '14px 10px' }}>
          {reading ? 'بقرا الملف...' : '📄 اختار ملف الأسئلة (PDF أو Word أو نص)'}
          <input type="file" hidden accept=".pdf,.docx,.txt,.csv,.tsv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/csv" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {note && <p className="small" style={{ margin: 0, color: 'var(--danger)' }}>{note}</p>}
        <details className="small muted"><summary>أو الصق الأسئلة هنا</summary>
          <textarea className="input" rows={7} dir="auto" style={{ height: 'auto', padding: 12, marginTop: 8 }} placeholder="الصق الأسئلة بأي شكل: سؤال ثم أ ب ج د، والإجابة الصحيحة" value={text} onChange={(e) => load(e.target.value)} />
        </details>
        {!!items.length && <p className="small" style={{ margin: 0 }}><b>{items.length}</b> سؤال · {bad ? <span style={{ color: 'var(--danger)' }}>{bad} محتاج مراجعة ⚠️ (دوس على ⚪ قدام الإجابة الصح)</span> : 'كله جاهز ✅'}</p>}
        {items.map((q, i) => <QCard key={i} q={q} i={i} upd={(p) => upd(i, p)} del={() => setItems((a) => a.filter((_, j) => j !== i))} />)}
        {msg && <p className="small" style={{ margin: 0, color: msg.startsWith('✅') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
        <Btn kind="p" disabled={busy || !ready.length} onClick={save}>{busy ? '...' : `إنشاء المسابقة (${ready.length} سؤال)`}</Btn>
      </section>
    </div>
  )
}
