import { useCallback, useEffect, useMemo, useState } from 'react'
import { GateCard, useSrvPass } from './pagepw.jsx'
import { supabase } from '../../lib/supabase.js'
import { Btn, ask } from './kit.jsx'
import { Icon } from '../../components/ui.jsx'
import { digestPdfBlob } from '../../lib/tasksPdf.js'
import { saveBlob } from '../../lib/memberData.js'
import { buildTaskRoster, loadAmins } from '../../lib/taskRoster.js'

const MSG = { bad_pass: 'كلمة السر غلط', locked: 'محاولات كتير. جرّب بعد 15 دقيقة', closed: 'لسه مفيش كلمة سر للتاسكات. حددها من «كلمات سر الصفحات»', forbidden: 'غير مسموح' }
const fmt = (v) => (v ? new Date(v).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) : '—')

/* ---------- التاسكات مفرّغة: كل تاسك + أسماء اللي سلّموه ---------- */
export function buildDigest({ tasks = [], subsByTask = {}, roster = [] } = {}) {
  const inRoster = new Set(roster.map((r) => r.email))
  const blocks = tasks.map((t) => {
    const subs = subsByTask[t.id] || []
    const byEmail = new Map()
    for (const s of subs) {
      const e = String(s?.email || '').trim().toLowerCase()
      if (e) byEmail.set(e, s)
    }
    const names = roster
      .filter((r) => byEmail.has(r.email))
      .map((r) => ({ name: r.name || 'بدون اسم', email: r.email, at: byEmail.get(r.email)?.updated_at || byEmail.get(r.email)?.created_at || null }))
    const extras = subs
      .filter((s) => !inRoster.has(String(s?.email || '').trim().toLowerCase()))
      .map((s) => String(s?.name || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
    return { id: t.id, title: t.title || 'تاسك', deadline: t.deadline || null, total: roster.length, done: names.length, names, extras }
  })
  // الأحدث الأول: تاسك النهارده يبقى فوق
  return blocks.sort((a, b) => (new Date(b.deadline || 0) - new Date(a.deadline || 0)))
}

/* ---------- نص جاهز للزق في واتساب ---------- */
export function digestText(blocks = []) {
  return blocks
    .map((b) => {
      const head = b.total ? `${b.title} — ${b.done} من ${b.total}` : b.title
      const names = b.names.map((n) => n.name).join('\n')
      const extra = b.extras.length ? `\n(+${b.extras.length} تسليم من برّه قايمة الخدام: ${b.extras.join('، ')})` : ''
      return `${head}\n${names || 'محدش سلّم لسه.'}${extra}`
    })
    .join('\n\n')
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // متصفح من غير صلاحية الحافظة: بننسخ بطريقة قديمة شغالة
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch { return false }
  }
}

/* ---------- الشاشة (عرض بس، من غير بيانات) ---------- */
export function TaskDigestView({ blocks = [], rosterCount = 0, onCopy, onPdf, onSend, pdfBusy = false, note = '' }) {
  const [q, setQ] = useState('')
  const [pick, setPick] = useState('all')
  const query = q.replace(/\s+/g, ' ').trim()
  const totalDone = blocks.reduce((n, b) => n + b.done, 0)
  const shown = useMemo(() => {
    const base = pick === 'all' ? blocks : blocks.filter((b) => b.id === pick)
    if (!query) return base
    return base
      .map((b) => ({ ...b, names: b.names.filter((n) => n.name.includes(query)), extras: b.extras.filter((n) => n.includes(query)) }))
      .filter((b) => b.names.length || b.extras.length || b.title.includes(query))
  }, [blocks, pick, query])

  if (!blocks.length) {
    return (
      <div className="stack gap12">
        <div className="card dg-hero" style={{ padding: 16 }}>
          <p className="eyebrow" style={{ margin: 0 }}>لوحة الأمين · التاسكات</p>
          <h2 className="dg-title">تفريغ التاسكات</h2>
          <p className="small muted" style={{ margin: 0 }}>مفيش تاسكات لسه. اعمل تاسك من «تاسكات الخدام» وهيتفرّغ هنا لوحده.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="stack gap12">
      <div className="card dg-hero" style={{ padding: 16 }}>
        <p className="eyebrow" style={{ margin: 0 }}>لوحة الأمين · التاسكات</p>
        <h2 className="dg-title">تفريغ التاسكات</h2>
        <p className="small muted" style={{ margin: '2px 0 0' }}>كل تاسك وأسماء اللي سلّموه، في صفحة واحدة — الخدام بس، مرتّبين أبجديًا.</p>
        <div className="dg-stats">
          <div className="dg-stat"><b>{blocks.length}</b><span>تاسك</span></div>
          <div className="dg-stat"><b>{rosterCount}</b><span>خادم</span></div>
          <div className="dg-stat ok"><b>{totalDone}</b><span>تسليم</span></div>
        </div>
      </div>

      <div className="dg-actions">
        <div className="row gap8">
          <Btn kind="p" onClick={() => onCopy(shown)}><Icon name="copy" size="sm" /> نسخ الأسماء</Btn>
          <Btn onClick={onPdf} disabled={pdfBusy}>{pdfBusy ? '...' : <><Icon name="down" size="sm" /> PDF</>}</Btn>
        </div>
        <Btn onClick={() => onSend(shown)}><Icon name="share" size="sm" /> إرسال للتطبيق</Btn>
      </div>
      {note && <p className="small dg-note" style={{ margin: 0 }}>{note}</p>}

      <input className="input" type="search" placeholder="دوّر على اسم…" value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="dg-chips">
        <button type="button" className={'chip tf' + (pick === 'all' ? ' on' : '')} onClick={() => setPick('all')}>كل التاسكات</button>
        {blocks.map((b) => (
          <button key={b.id} type="button" className={'chip tf' + (pick === b.id ? ' on' : '')} onClick={() => setPick(b.id)}>
            {b.title} · {b.done}/{b.total}
          </button>
        ))}
      </div>

      {shown.map((b) => {
        const pct = b.total ? Math.round((b.done * 100) / b.total) : 0
        return (
          <section key={b.id} className="card dg-block">
            <div className="dg-head">
              <h3 className="dg-btitle">{b.title}</h3>
              <span className={'tag' + (b.total && b.done >= b.total ? ' ok' : '')}>{b.done} من {b.total}</span>
            </div>
            <div className="tbar"><i style={{ width: pct + '%' }} /></div>
            <p className="small muted dg-when" style={{ margin: 0 }}>آخر ميعاد: {fmt(b.deadline)}</p>
            {b.names.length ? (
              <ul className="dg-names">
                {b.names.map((n) => (
                  <li key={n.email}>
                    <span className="dg-dot" aria-hidden="true">✓</span>
                    <span className="dg-name">{n.name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted" style={{ margin: 0 }}>{query ? 'مفيش اسم في البحث ده.' : 'محدش سلّم لسه.'}</p>
            )}
            {!!b.extras.length && <p className="small muted" style={{ margin: 0 }}>+ تسليم من برّه قايمة الخدام: {b.extras.join('، ')}</p>}
            <div className="row gap8">
              <Btn onClick={() => onCopy([b])}><Icon name="copy" size="sm" /> نسخ أسماء التاسك</Btn>
            </div>
          </section>
        )
      })}
      {!shown.length && <p className="small muted" style={{ margin: 0 }}>مفيش نتايج للبحث ده.</p>}
    </div>
  )
}

/* ---------- التبويب: بيانات + كلمة سر التاسكات ---------- */
export function TaskDigestTab({ go }) {
  const [pw, setPw] = useState('')
  const [pass, setPass] = useSrvPass('tk')
  const [msg, setMsg] = useState('')
  const [rows, setRows] = useState(null)
  const [roster, setRoster] = useState([])
  const [pdfBusy, setPdfBusy] = useState(false)
  const [note, setNote] = useState('')

  const load = useCallback(async (p) => {
    try {
      const { data, error } = await supabase.rpc('task_list_pw', { p_pass: p })
      if (error) return 'error'
      if (data?.r !== 'ok') return data?.r || 'error'
      const list = data.rows || []
      const subs = {}
      for (const t of list) {
        const r = await supabase.rpc('task_subs_pw', { p_pass: p, p_task: t.id })
        if (r.data?.r === 'ok') subs[t.id] = r.data.rows || []
      }
      const [st, mem, me, amins] = await Promise.all([
        supabase.from('staff').select('email'),
        supabase.from('members').select('email, full_name').limit(2000),
        supabase.auth.getUser(),
        loadAmins(),
      ])
      const myEmail = String(me?.data?.user?.email || '').trim().toLowerCase()
      const submitted = new Set()
      for (const t of list) for (const x of subs[t.id] || []) submitted.add(String(x?.email || '').trim().toLowerCase())
      setRoster(buildTaskRoster({ staff: st.data || [], members: mem.data || [], amins, admins: [myEmail], submitted }))
      setRows(list.map((t) => ({ ...t, subs: subs[t.id] || [] })))
      return 'ok'
    } catch { return 'error' }
  }, [])

  // الفتح نفسه: البوابة بتفتح لما الكلمة تتحقق من السيرفر (نفس كلمة سر «تاسكات الخدام»)
  useEffect(() => {
    if (!pass) return
    let alive = true
    setMsg('')
    load(pass).then((r) => {
      if (!alive || r === 'ok') return
      setPass(null)
      setMsg(MSG[r] || 'تعذر الفتح')
    })
    return () => { alive = false }
  }, [pass, load, setPass])

  function unlock(e) {
    e.preventDefault()
    if (!pw) return
    setRows(null)
    setPass(pw)
    setPw('')
  }

  const blocks = useMemo(() => {
    if (!rows) return []
    const subsByTask = {}
    for (const t of rows) subsByTask[t.id] = t.subs || []
    return buildDigest({ tasks: rows, subsByTask, roster })
  }, [rows, roster])

  async function copy(sel) {
    const ok = await copyText(digestText(sel))
    setNote(ok ? 'اتنسخ ✓ جاهز للزق في واتساب' : 'مقدرتش أنسخ — جرّب تاني')
    setTimeout(() => setNote(''), 2600)
  }

  async function pdf() {
    if (pdfBusy || !blocks.length) return
    setPdfBusy(true)
    try {
      const blob = await digestPdfBlob({ blocks, rosterCount: roster.length })
      const d = new Date()
      const p2 = (n) => String(n).padStart(2, '0')
      saveBlob(blob, `ava-digest-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.pdf`)
    } catch {
      window.alert('تعذر عمل الـPDF — جرّب تاني')
    } finally {
      setPdfBusy(false)
    }
  }

  async function send(sel) {
    const text = digestText(sel)
    let cur = ''
    try { cur = localStorage.getItem('ava_bc_text') || '' } catch { /* ignore */ }
    if (cur.trim() && cur.trim() !== text.trim() && !(await ask('نص الرسالة المحفوظ في «إرسال رسالة» هيتغيّر بالأسماء دي. أكمل؟'))) return
    try {
      localStorage.setItem('ava_bc_text', text)
      localStorage.setItem('ava_bc_ch', 'app')
    } catch { /* ignore */ }
    if (go) go('bc')
  }

  if (pass === null) {
    return <GateCard title="تفريغ التاسكات مقفول" label="كلمة السر" pw={pw} setPw={setPw} msg={msg} onSubmit={unlock} btn="فتح" />
  }
  if (rows === null) return <p className="small muted">بيحمّل التاسكات…</p>

  return <TaskDigestView blocks={blocks} rosterCount={roster.length} onCopy={copy} onPdf={pdf} onSend={send} pdfBusy={pdfBusy} note={note} />
}
