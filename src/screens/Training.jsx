import { Cd } from '../components/Countdown.jsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { prepFile, uploadWithRetry } from '../lib/upload.js'
import { diag } from '../lib/diag.js'
import { supabase } from '../lib/supabase.js'
import { Head } from './Main.jsx'
import { pubUrl } from './admin/kit.jsx'

const fmt = (v) => new Date(v).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' })
const MSG = {
  late: 'معاد التسليم خلص',
  not_open: 'التدريب لسه ما فتحش',
  empty: 'اكتب حاجة أو ضيف لينك أو ملف',
  bad_link: 'اللينك لازم يبدأ بـ http أو https',
  bad_body: 'الكلام طويل أو الملفات كتير (حد أقصى 8)',
  forbidden: 'التدريب ده مش متاح ليك',
}

function Assignment({ it, sub, reload }) {
  const [text, setText] = useState(sub?.body || '')
  const [link, setLink] = useState(sub?.link || '')
  const [files, setFiles] = useState(sub?.files || [])
  const [busy, setBusy] = useState(false)
  const [upN, setUpN] = useState(0)
  const [pct, setPct] = useState(0)
  const seen = useRef({})
  const [msg, setMsg] = useState('')
  useEffect(() => { const h = (e) => setPct(e.detail?.pct || 0); window.addEventListener('ava-up', h); return () => window.removeEventListener('ava-up', h) }, [])
  const [edit, setEdit] = useState(!sub?.submitted_at)
  const dk = 'ava_tdraft_' + it.id
  useEffect(() => { // مسودة محفوظة لو الصفحة اتحمّلت تاني وهو بيختار ملف
    try { const d = JSON.parse(localStorage.getItem(dk) || 'null'); if (d && (d.text || d.link || d.files?.length)) { setText(d.text || ''); setLink(d.link || ''); setFiles(d.files || []); setEdit(true) } } catch { /* ignore */ }
  }, []) // eslint-disable-line
  useEffect(() => { if (text || link || files.length) try { localStorage.setItem(dk, JSON.stringify({ text, link, files })) } catch { /* ignore */ } }, [text, link, files, dk])
  const closed = it.due_at && new Date(it.due_at) < new Date()
  const pick = async (list) => {
    // الموبايل أحياناً يبعت نفس الملف مرتين: نتجاهل التكرار
    list = Array.from(list || []).filter((f) => { const k = f.name + '|' + f.size; const t = seen.current[k]; seen.current[k] = Date.now(); return !(t && Date.now() - t < 6000) })
    if (!list.length) return
    setUpN((n) => n + 1); setMsg('جاري رفع الملف... استنى ومتقفلش الصفحة')
    try {
      const out = []
      const { data: au } = await supabase.auth.getUser()
      const uid = au?.user?.id
      if (!uid) throw new Error('سجّل دخول تاني')
      for (const f of Array.from(list || [])) {
        const pf = await prepFile(f)
        if (pf.size > 25 * 1024 * 1024) throw new Error('الملف أكبر من 25 ميجا')
        if (pf.size > 5 * 1024 * 1024) setMsg('الملف كبير (' + (pf.size / 1048576).toFixed(1) + ' ميجا) والرفع ممكن ياخد دقيقة. استنى ومتقفلش الصفحة. الأفضل ملف أصغر من 5 ميجا.')
        const ext = (pf.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin'
        const path = uid + '/training/' + it.id + '/' + crypto.randomUUID() + '.' + ext
        await uploadWithRetry('task-files', path, pf.blob, pf.type)
        out.push(path)
      }
      setFiles((a) => [...a, ...out].slice(0, 8))
      try { const dr = JSON.parse(localStorage.getItem(dk) || '{}'); localStorage.setItem(dk, JSON.stringify({ ...dr, files: [...(dr.files || []), ...out].slice(0, 8) })) } catch { /* ignore */ }
      setMsg('تم رفع الملف ✓ دوس تسليم لما تخلص')
    } catch (e) { setMsg(e.message || 'تعذر رفع الملف') }
    setUpN((n) => Math.max(0, n - 1))
  }
  const submit = async () => {
    if (upN > 0) return setMsg('استنى لما الملف يخلص رفع')
    setBusy(true); setMsg(''); diag('sub_click', { k: 'training', n: files.length })
    const { data, error } = await supabase.rpc('training_submit', { p_item: it.id, p_body: text, p_link: link, p_files: files })
    setBusy(false); diag(error || data !== 'ok' ? 'sub_err' : 'sub_ok', { k: 'training', r: String(data || (error && error.message) || '').slice(0, 60) })
    if (error || data !== 'ok') return setMsg(MSG[data] || 'تعذر التسليم، حاول تاني')
    // نتأكد إن التسليم اتسجل فعلاً قبل ما نقول تم
    const chk = await supabase.from('training_submissions').select('submitted_at,files').eq('item_id', it.id).maybeSingle()
    if (!chk.data?.submitted_at) { diag('sub_verify_fail', { k: 'training' }); return setMsg('التسليم مش ظاهر في السيرفر، دوس تسليم تاني') }
    if ((chk.data.files || []).length !== files.length) { diag('sub_verify_files', { a: (chk.data.files || []).length, b: files.length }); return setMsg('الملفات ما اتسجلتش كلها، دوس تسليم تاني') }
    try { localStorage.removeItem(dk) } catch { /* ignore */ }
    setEdit(false); reload()
  }
  return (
    <div className="card stack gap8" style={{ padding: 12, background: 'var(--surface2)' }}>
      <b className="small">📝 المطلوب</b>
      <p className="small" style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>{it.assignment}</p>
      {it.due_at && <p className="small" style={{ margin: 0, color: closed ? 'var(--danger)' : undefined }}>{closed ? 'معاد التسليم خلص: ' : 'آخر معاد للتسليم: '}{fmt(it.due_at)}</p>}
      {sub?.submitted_at && !edit && (
        <div className="stack gap8">
          <p className="small" style={{ margin: 0 }}>✅ سلّمت في {fmt(sub.submitted_at)}</p>
          {sub.grade && <p className="small" style={{ margin: 0 }}>الدرجة: <b>{sub.grade}</b></p>}
          {sub.note && <p className="small" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>ملاحظة الأمين: {sub.note}</p>}
          {!closed && <button type="button" className="btn btn-d btn-sm" onClick={() => setEdit(true)}>تعديل التسليم</button>}
        </div>
      )}
      {edit && !closed && (
        <div className="stack gap8">
          <textarea className="input" rows={4} dir="auto" style={{ height: 'auto', padding: 12 }} placeholder="إجابتك" value={text} onChange={(e) => setText(e.target.value)} />
          <input className="input" dir="ltr" placeholder="لينك (اختياري)" value={link} onChange={(e) => setLink(e.target.value)} />
          <label className="btn btn-d btn-sm" style={{ textAlign: 'center', cursor: 'pointer' }}>
            📎 ضيف صور أو ملفات {files.length ? `(${files.length})` : ''}
            <input type="file" hidden multiple onChange={(e) => { const inp = e.target; pick(Array.from(inp.files || [])).finally(() => { try { inp.value = '' } catch { /* ignore */ } }) }} />
          </label>
          {files.map((p, i) => (
            <div key={p} className="row between small"><span>ملف {i + 1}</span><button type="button" className="small" style={{ background: 'none', border: 0 }} onClick={() => setFiles((a) => a.filter((x) => x !== p))}>✕ شيل</button></div>
          ))}
          {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
          <button type="button" className="btn btn-gold btn-sm" disabled={busy || upN > 0} onClick={submit}>{upN > 0 ? 'جاري رفع الملف ' + pct + '%' : busy ? '...' : 'تسليم'}</button>
        </div>
      )}
      {closed && !sub?.submitted_at && <p className="small" style={{ margin: 0, color: 'var(--danger)' }}>مسلّمتش في المعاد.</p>}
    </div>
  )
}

// صفحة التدريب: للخدام والأمناء. القراءة مقصورة في السيرفر (التوقيت والخدام المختارين).
export default function Training({ onBack }) {
  const [items, setItems] = useState(null)
  const [subs, setSubs] = useState({})
  const [err, setErr] = useState(false)

  const load = useCallback(async () => {
    const r = await supabase.from('training_items').select('id,title,body,link,image,created_at,opens_at,due_at,assignment').order('sort', { ascending: true }).order('created_at', { ascending: true })
    if (r.error) { setErr(true); return }
    setItems(r.data || [])
    const s = await supabase.from('training_submissions').select('id,item_id,done_at,submitted_at,body,link,files,grade,note,reviewed_at').limit(500)
    const m = {}
    ;(s.data || []).forEach((x) => { m[x.item_id] = x })
    setSubs(m)
  }, [])
  useEffect(() => { load() }, [load])

  const done = async (it) => {
    const { data } = await supabase.rpc('training_done', { p_item: it.id })
    if (data === 'ok') load()
  }

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow="للخدام فقط" title="التدريب" />
      {err && <p className="hint" role="alert">تعذر تحميل التدريب. تأكد من الإنترنت وحاول مرة أخرى.</p>}
      {!err && items === null && <p className="muted">بيحمّل...</p>}
      {items && (
        <div className="stack gap12">
          {!items.length && <p className="muted">لا يوجد محتوى بعد.</p>}
          {items.map((it) => {
            const sub = subs[it.id]
            return (
              <article key={it.id} className="card stack gap8" style={{ padding: 16 }}>
                <h3 className="h3" style={{ margin: 0 }}>{it.title}</h3>
                {(it.opens_at || it.due_at) && <p className="small muted" style={{ margin: 0 }}>{it.opens_at ? 'فتح: ' + fmt(it.opens_at) : ''}{it.opens_at && it.due_at ? ' · ' : ''}{it.due_at ? 'آخر معاد: ' + fmt(it.due_at) : ''}</p>}
                {it.due_at && <Cd to={it.due_at} k="deadlines" pre="باقي على التسليم" />}
                {it.image && <img src={pubUrl(it.image)} alt="" style={{ width: '100%', borderRadius: 12 }} loading="lazy" />}
                {it.body && <p style={{ margin: 0, lineHeight: 1.9, whiteSpace: 'pre-wrap' }}>{it.body}</p>}
                {/^https?:\/\//i.test(it.link || '') && (
                  <a className="btn btn-d btn-sm" href={it.link} target="_blank" rel="noopener noreferrer">فتح الرابط</a>
                )}
                {it.assignment
                  ? <Assignment key={it.id + (sub?.submitted_at || '')} it={it} sub={sub} reload={load} />
                  : (sub?.done_at
                    ? <p className="small" style={{ margin: 0 }}>✅ خلصت التدريب</p>
                    : <button type="button" className="btn btn-d btn-sm" onClick={() => done(it)}>خلصت التدريب</button>)}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
