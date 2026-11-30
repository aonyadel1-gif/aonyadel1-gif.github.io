import { useCallback, useEffect, useState } from 'react'
import { prepFile, uploadWithRetry } from '../../lib/upload.js'
import { supabase } from '../../lib/supabase.js'
import { startsAtOf, Cd } from '../../components/Countdown.jsx'
import { Btn, Item, Tag, Modal, FormDialog, ask } from './kit.jsx'

const MSG = { bad_pass: 'كلمة السر غلط', locked: 'محاولات كتير. جرّب بعد 15 دقيقة', closed: 'لسه مفيش كلمة سر للتاسكات. حددها من لوحة الأمين > كلمات سر الصفحات', forbidden: 'غير مسموح' }
const fmt = (v) => new Date(v).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
const cairoParts = (v) => {
  const d = new Date(v)
  const date = d.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
  const time = d.toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false })
  return { date, time }
}
const isUrl = (s) => /^https?:\/\/\S+$/i.test(s)

/* ---------- تسليم تاسكات (لكل الخدام) ---------- */
function Task({ t, uid }) {
  const [mine, setMine] = useState(null)
  const [body, setBody] = useState('')
  const [links, setLinks] = useState('')
  const [files, setFiles] = useState([])
  const [upBusy, setUpBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const dk = 'ava_tdraft_' + t.id
  const saved = (() => { try { return JSON.parse(localStorage.getItem(dk) || 'null') } catch { return null } })()
  const [msg, setMsg] = useState('')
  const [edit, setEdit] = useState(false)
  const open = new Date(t.deadline) > new Date()
  const load = useCallback(async () => {
    const r = await supabase.from('servant_submissions').select('*').eq('task_id', t.id).maybeSingle()
    setMine(r.data || null)
    if (r.data) { setBody(r.data.body || ''); setLinks(r.data.links || ''); setFiles(r.data.files || []) }
    // المسودة المحفوظة على الجهاز (لو الصفحة اتحمّلت تاني وهو بيختار ملف)
    if (saved && (saved.body || saved.links || saved.files?.length)) { setBody(saved.body || ''); setLinks(saved.links || ''); setFiles(saved.files || []); setEdit(true) }
  }, [t.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!open) return
    if (!body && !links && !files.length) return
    try { localStorage.setItem(dk, JSON.stringify({ body, links, files })) } catch { /* ignore */ }
  }, [body, links, files, open, dk])
  const hold = () => {
    window.__avaHold = Date.now() + 5 * 60 * 1000
    try { localStorage.setItem('ava_resume', JSON.stringify({ tab: 'tsk', ts: Date.now() })) } catch { /* ignore */ }
  }
  async function pick(list) {
    if (!list.length) return
    setUpBusy(true)
    setMsg('')
    const up = []
    try {
      for (const f of list) {
        const pf = await prepFile(f)
        const safe = pf.name.replace(/[^\w.\-\u0600-\u06FF]+/g, '_').slice(-80)
        const path = `${uid}/${t.id}/${crypto.randomUUID()}-${safe}`
        await uploadWithRetry('task-files', path, pf.blob, pf.type)
        up.push({ path, name: pf.name, size: pf.size, type: pf.type })
      }
    } catch (e) {
      setMsg(e.message || 'حصل خطأ')
    }
    if (up.length) setFiles((p) => [...p, ...up])
    setUpBusy(false)
  }
  async function submit() {
    setBusy(true)
    setMsg('')
    try {
      const all = files
      const { data, error } = await supabase.rpc('task_submit', { p_task: t.id, p_body: body, p_links: links, p_files: all })
      if (error) throw error
      if (data === 'closed') throw new Error('اتقفل التسليم، المعاد عدّى')
      if (data === 'empty') throw new Error('اكتب حاجة أو ارفع ملف أو حط لينك')
      if (data !== 'ok') throw new Error('تعذر التسليم')
      try { localStorage.removeItem(dk); localStorage.removeItem('ava_resume') } catch { /* ignore */ }
      setEdit(false)
      setMsg('✅ اتسلّم')
      await load()
    } catch (e) {
      setMsg(e.message || 'حصل خطأ')
    }
    setBusy(false)
  }
  const form = open && (!mine || edit)
  return (
    <Item title={t.title} tag={<><Tag tone={open ? 'ok' : 'bad'}>{open ? 'مفتوح' : 'اتقفل'}</Tag>{open && <Cd to={t.deadline} k="deadlines" pre="باقي" />}</>} sub={`آخر معاد: ${fmt(t.deadline)}`}>
      {t.description && <p className="small" style={{ margin: 0, whiteSpace: 'pre-line' }}>{t.description}</p>}
      {mine && !edit && (
        <div className="small stack gap8">
          <b>✅ تسليمك ({fmt(mine.updated_at)})</b>
          {mine.body && <div style={{ whiteSpace: 'pre-line' }}>{mine.body}</div>}
          {(mine.links || '').split('\n').filter(Boolean).map((l, i) => <div key={i}>{isUrl(l.trim()) ? <a href={l.trim()} target="_blank" rel="noopener noreferrer" dir="ltr">{l.trim()}</a> : l}</div>)}
          {(mine.files || []).map((f, i) => <div key={i}>📎 {f.name}</div>)}
          {open && <Btn onClick={() => setEdit(true)}>تعديل التسليم</Btn>}
        </div>
      )}
      {!open && !mine && <p className="small muted" style={{ margin: 0 }}>اتقفل التسليم ومفيش تسليم منك.</p>}
      {form && (
        <div className="stack gap8">
          <textarea className="input" rows={4} style={{ height: 'auto', padding: 12 }} placeholder="اكتب التاسك هنا" value={body} onChange={(e) => setBody(e.target.value)} />
          <textarea className="input" rows={2} dir="ltr" style={{ height: 'auto', padding: 12 }} placeholder="لينكات (لينك في كل سطر)" value={links} onChange={(e) => setLinks(e.target.value)} />
          {files.map((f, i) => <div key={i} className="row between small"><span>📎 {f.name}</span><Btn onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}>شيل</Btn></div>)}
          <input type="file" multiple onClick={hold} onChange={(e) => { const inp = e.target; const l = Array.from(inp.files || []); try { localStorage.removeItem('ava_resume') } catch { /* ignore */ } pick(l).finally(() => { try { inp.value = '' } catch { /* ignore */ } }) }} />
          {upBusy && <p className="small muted" style={{ margin: 0 }}>بيرفع الملف...</p>}
          <p className="small muted" style={{ margin: 0 }}>ملفات وصور بأي نوع، لحد 25 ميجا للملف.</p>
          <Btn kind="p" disabled={busy || upBusy} onClick={submit}>{busy ? '...' : mine ? 'حفظ التعديل' : 'سلّم التاسك'}</Btn>
        </div>
      )}
      {msg && <p className="small" style={{ margin: 0, color: msg.startsWith('✅') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
    </Item>
  )
}

export function TaskSubmitTab() {
  const [rows, setRows] = useState(null)
  const [uid, setUid] = useState('')
  useEffect(() => {
    supabase.auth.getUser().then((r) => setUid(r.data?.user?.id || ''))
    supabase.from('servant_tasks').select('*').order('deadline', { ascending: false }).then((r) => setRows(r.data || []))
  }, [])
  return (
    <div className="stack gap12">
      {rows === null && <p className="small muted">...</p>}
      {rows && !rows.length && <p className="small muted">مفيش تاسكات دلوقتي.</p>}
      {uid && (rows || []).map((t) => <Task key={t.id} t={t} uid={uid} />)}
    </div>
  )
}

/* ---------- تاسكات الخدام (للأمناء، بكلمة سر التدريب) ---------- */
function Subs({ task, pass, onClose, onLock }) {
  const [rows, setRows] = useState(null)
  const [urls, setUrls] = useState({})
  useEffect(() => {
    ;(async () => {
      const { data } = await supabase.rpc('task_subs_pw', { p_pass: pass, p_task: task.id })
      if (data?.r !== 'ok') { onLock(data?.r); return }
      setRows(data.rows || [])
      const o = {}
      for (const s of data.rows || []) for (const f of s.files || []) {
        const u = await supabase.storage.from('task-files').createSignedUrl(f.path, 3600)
        if (u.data?.signedUrl) o[f.path] = u.data.signedUrl
      }
      setUrls(o)
    })()
  }, [task.id, pass, onLock])
  return (
    <Modal title={'تسليمات: ' + task.title} onClose={onClose}>
      <div className="stack gap8">
        {!rows && <p className="small muted">...</p>}
        {rows && !rows.length && <p className="small muted">محدش سلّم لسه.</p>}
        {(rows || []).map((s) => (
          <div key={s.id} className="card stack gap8" style={{ padding: 10 }}>
            <div className="row between"><b>{s.name}</b><span className="small muted">{fmt(s.updated_at)}</span></div>
            {s.body && <div className="small" style={{ whiteSpace: 'pre-line' }}>{s.body}</div>}
            {(s.links || '').split('\n').filter(Boolean).map((l, i) => <div key={i} className="small">{isUrl(l.trim()) ? <a href={l.trim()} target="_blank" rel="noopener noreferrer" dir="ltr">{l.trim()}</a> : l}</div>)}
            {(s.files || []).map((f, i) => (
              <div key={i} className="small">
                {urls[f.path] && /^image\//.test(f.type || '') && <img src={urls[f.path]} alt={f.name} style={{ maxWidth: '100%', borderRadius: 10, display: 'block', marginBottom: 4 }} />}
                {urls[f.path] ? <a href={urls[f.path]} target="_blank" rel="noopener noreferrer">📎 {f.name}</a> : <span>📎 {f.name}</span>}
              </div>
            ))}
          </div>
        ))}
      </div>
    </Modal>
  )
}

export function TaskAdminTab() {
  const [pw, setPw] = useState('')
  const [pass, setPass] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [rows, setRows] = useState([])
  const [dlg, setDlg] = useState(null)
  const [view, setView] = useState(null)
  const lock = useCallback((r) => { if (r === 'bad_pass' || r === 'locked') setPass(null) }, [])
  const load = useCallback(async (p) => {
    const { data } = await supabase.rpc('task_list_pw', { p_pass: p })
    if (data?.r !== 'ok') { lock(data?.r); return data?.r || 'error' }
    setRows(data.rows || [])
    return 'ok'
  }, [lock])
  async function unlock(e) {
    e.preventDefault()
    if (!pw) return
    setBusy(true)
    setMsg('')
    const r = await load(pw)
    setBusy(false)
    if (r !== 'ok') return setMsg(MSG[r] || 'تعذر الفتح')
    setPass(pw)
    setPw('')
  }
  if (pass === null) {
    return (
      <form onSubmit={unlock} className="card stack gap8" style={{ padding: 14 }}>
        <b>تاسكات الخدام مقفولة</b>
        <p className="small muted" style={{ margin: 0 }}>اكتب كلمة السر لفتح الصفحة. 5 محاولات خاطئة تقفل 15 دقيقة.</p>
        <input className="input" type="password" dir="ltr" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="كلمة السر" aria-label="كلمة السر" />
        {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
        <button className="btn btn-p btn-sm" type="submit" disabled={busy}>فتح</button>
      </form>
    )
  }
  const init = (t) => (t ? { title: t.title, desc: t.description || '', ...(() => { const p = cairoParts(t.deadline); return { d: p.date, tm: p.time } })() } : { tm: '23:59' })
  return (
    <div className="stack gap12">
      <Btn kind="p" onClick={() => setDlg({})}>＋ تاسك جديد</Btn>
      {!rows.length && <p className="small muted">لا توجد تاسكات بعد.</p>}
      {rows.map((t) => {
        const open = new Date(t.deadline) > new Date()
        return (
          <Item key={t.id} title={t.title} tag={<><Tag tone={open ? 'ok' : 'bad'}>{open ? 'مفتوح' : 'اتقفل'}</Tag>{open && <Cd to={t.deadline} k="deadlines" pre="باقي" />}</>} sub={`آخر معاد: ${fmt(t.deadline)} · ${t.subs} تسليم`}
            actions={<>
              <Btn onClick={() => setView(t)}>التسليمات</Btn>
              <Btn onClick={() => setDlg(t)}>تعديل</Btn>
              <Btn onClick={async () => { if (!(await ask(`حذف "${t.title}" وكل تسليماته؟`))) return; const { data } = await supabase.rpc('task_delete_pw', { p_pass: pass, p_id: t.id }); if (data !== 'ok') { lock(data); return window.alert(MSG[data] || 'تعذر الحذف') } load(pass) }}>حذف</Btn>
            </>}>
            {t.description && <p className="small" style={{ margin: 0, whiteSpace: 'pre-line' }}>{t.description}</p>}
          </Item>
        )
      })}
      {dlg && (
        <FormDialog title={dlg.id ? 'تعديل التاسك' : 'تاسك جديد'} initial={init(dlg.id ? dlg : null)}
          fields={[
            { name: 'title', label: 'عنوان تاسك اليوم', required: true },
            { name: 'desc', label: 'وصف / تفاصيل (اختياري)', type: 'textarea', rows: 4 },
            { name: 'd', label: 'آخر يوم للتسليم', type: 'date', required: true },
            { name: 'tm', label: 'آخر ساعة للتسليم (بتوقيت القاهرة)', type: 'time', required: true },
          ]}
          onSave={async (v) => {
            const s = startsAtOf(v.d, v.tm)
            if (!s) throw new Error('اكتب المعاد')
            const { data, error } = await supabase.rpc('task_save_pw', { p_pass: pass, p_id: dlg.id || null, p_title: v.title, p_desc: v.desc || '', p_deadline: new Date(s.ts).toISOString() })
            if (error) throw error
            if (data !== 'ok') { lock(data); throw new Error(MSG[data] || data) }
            await load(pass)
          }}
          onClose={() => setDlg(null)} />
      )}
      {view && <Subs task={view} pass={pass} onClose={() => setView(null)} onLock={lock} />}
    </div>
  )
}
