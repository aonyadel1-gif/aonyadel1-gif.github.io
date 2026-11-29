import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Modal, pubUrl, upImg, rmImg } from './kit.jsx'

const cairoOffset = (d) => { try { const m = /GMT([+-]\d+)(?::(\d+))?/.exec(new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', timeZoneName: 'longOffset' }).format(d)); return m ? `${m[1].replace(/^([+-])(\d)$/, '$10$2')}:${m[2] || '00'}` : '+02:00' } catch { return '+02:00' } }
export const toCairoISO = (v) => { if (!v) return null; const off = cairoOffset(new Date(v + ':00Z')); const d = new Date(v + ':00' + off); return isNaN(d) ? null : d.toISOString() }
export const fromISOCairo = (iso) => { if (!iso) return ''; return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)).replace(' ', 'T') }
export const whenAr = (iso) => new Date(iso).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' })

// نموذج إضافة/تعديل تدريب: كل الإعدادات هنا (الوقت، الأسايمنت، الخدام المختارين)
export function TrainingForm({ item, pass, servants, onSaved, onClose, onBadPass }) {
  const [v, setV] = useState(() => ({
    title: item?.title || '', body: item?.body || '', link: item?.link || '', assignment: item?.assignment || '',
    opens: fromISOCairo(item?.opens_at), due: fromISOCairo(item?.due_at),
  }))
  const [image, setImage] = useState(item?.image || null)
  const [file, setFile] = useState(null)
  const [rmOld, setRmOld] = useState(false)
  const [all, setAll] = useState(!item?.assigned_emails?.length)
  const [picked, setPicked] = useState(() => Object.fromEntries((item?.assigned_emails || []).map((e) => [e, true])))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: e.target.value }))
  const save = async () => {
    setMsg('')
    if (!v.title.trim()) return setMsg('اكتب عنوان التدريب')
    const o = toCairoISO(v.opens), d = toCairoISO(v.due)
    if (o && d && d <= o) return setMsg('آخر معاد لازم يكون بعد معاد الفتح')
    const emails = all ? null : Object.keys(picked).filter((k) => picked[k])
    if (!all && !emails.length) return setMsg('اختار خادم واحد على الأقل أو «كل الخدام»')
    setBusy(true)
    try {
      let path = image
      if (rmOld && item?.image) { await rmImg(item.image); path = null }
      if (file) { const np = await upImg(file, 'training'); if (path && path === item?.image) await rmImg(path); path = np }
      const { data, error } = await supabase.rpc('training_save2', { p_pass: pass, p_id: item?.id || null, p_title: v.title, p_body: v.body, p_link: v.link, p_image: path, p_opens: o, p_due: d, p_assignment: v.assignment, p_emails: emails })
      if (error) throw error
      if (data !== 'ok') { if (data === 'bad_pass' || data === 'locked') onBadPass?.(); throw new Error(data === 'bad_link' ? 'اللينك لازم يبدأ بـ http أو https' : data === 'bad_dates' ? 'التواريخ غير صحيحة' : 'تعذر الحفظ: ' + data) }
      await onSaved()
      onClose()
    } catch (e) { setMsg(e.message || 'حصل خطأ') }
    setBusy(false)
  }
  return (
    <Modal title={item ? 'تعديل التدريب' : 'تدريب جديد'} onClose={onClose}>
      <div className="stack gap8">
        <input className="input" placeholder="عنوان التدريب" value={v.title} onChange={set('title')} />
        <textarea className="input" rows={4} dir="auto" style={{ height: 'auto', padding: 12 }} placeholder="شرح التدريب" value={v.body} onChange={set('body')} />
        <input className="input" dir="ltr" placeholder="لينك (اختياري)" value={v.link} onChange={set('link')} />
        <label className="small">صورة (اختياري)
          {image && !rmOld && <span className="row gap8" style={{ alignItems: 'center', marginTop: 4 }}><img src={pubUrl(image)} alt="" style={{ width: 54, height: 54, borderRadius: 10, objectFit: 'cover' }} /><button type="button" className="small" onClick={() => setRmOld(true)}>شيل الصورة</button></span>}
          <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </label>
        <label className="small">📅 بيفتح للخدام يوم وساعة (توقيت القاهرة، اختياري)
          <input className="input" type="datetime-local" value={v.opens} onChange={set('opens')} />
        </label>
        <label className="small">⏰ آخر معاد للتسليم (توقيت القاهرة، اختياري)
          <input className="input" type="datetime-local" value={v.due} onChange={set('due')} />
        </label>
        <label className="small">📝 الأسايمنت: المطلوب من الخادم (فاضي = من غير أسايمنت)
          <textarea className="input" rows={3} dir="auto" style={{ height: 'auto', padding: 12 }} placeholder="اكتب المطلوب" value={v.assignment} onChange={set('assignment')} />
        </label>
        <b className="small">مين يشوف التدريب؟</b>
        <div className="row gap8">
          <button type="button" className={`chip ${all ? 'on' : ''}`} onClick={() => setAll(true)}>كل الخدام</button>
          <button type="button" className={`chip ${!all ? 'on' : ''}`} onClick={() => setAll(false)}>خدام معينين</button>
        </div>
        {!all && (
          <div className="stack gap8" style={{ maxHeight: 180, overflowY: 'auto' }}>
            {servants.map((s) => (
              <label key={s.email} className="row gap8" style={{ alignItems: 'center' }}>
                <input type="checkbox" checked={Boolean(picked[s.email])} onChange={(e) => setPicked((p) => ({ ...p, [s.email]: e.target.checked }))} />
                <span className="small">{s.name}</span>
              </label>
            ))}
            {!servants.length && <span className="small muted">مفيش خدام مقبولين لسه.</span>}
          </div>
        )}
        {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
        <Btn kind="p" onClick={save}>{busy ? '...' : 'حفظ'}</Btn>
      </div>
    </Modal>
  )
}

function Files({ paths }) {
  const [urls, setUrls] = useState([])
  useEffect(() => {
    let off = false
    ;(async () => {
      const out = []
      for (const p of paths || []) { const { data } = await supabase.storage.from('member-posters').createSignedUrl(p, 600); if (data?.signedUrl) out.push([p, data.signedUrl]) }
      if (!off) setUrls(out)
    })()
    return () => { off = true }
  }, [paths])
  return urls.map(([p, u], i) => <a key={p} className="small" href={u} target="_blank" rel="noopener noreferrer">📎 ملف {i + 1}</a>)
}

// متابعة التدريب: مين خلص/سلّم/اتأخر، ودرجة وملاحظة لكل تسليم
export function TrainingTrack({ item, pass, onClose, onBadPass }) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [edit, setEdit] = useState({})
  const load = async () => {
    const { data, error } = await supabase.rpc('training_track', { p_pass: pass, p_item: item.id })
    if (error || data?.r !== 'ok') { if (data?.r === 'bad_pass' || data?.r === 'locked') onBadPass?.(); setErr('تعذر التحميل'); return }
    setRows(data.rows || [])
  }
  useEffect(() => { load() }, []) // eslint-disable-line
  const due = item.due_at && new Date(item.due_at) < new Date()
  const state = (r) => (r.submitted_at ? (item.due_at && new Date(r.submitted_at) > new Date(item.due_at) ? 'سلّم متأخر' : 'سلّم') : r.done_at ? 'خلص التدريب' : due ? 'اتأخر' : 'لسه')
  const review = async (r) => {
    const e = edit[r.sub_id] || {}
    const { data, error } = await supabase.rpc('training_review', { p_pass: pass, p_sub: r.sub_id, p_grade: e.grade ?? r.grade ?? '', p_note: e.note ?? r.note ?? '' })
    if (error || data !== 'ok') return window.alert('تعذر الحفظ')
    load()
  }
  const cnt = (f) => (rows || []).filter(f).length
  return (
    <Modal title={'متابعة: ' + item.title} onClose={onClose}>
      <div className="stack gap8">
        {err && <p className="hint">{err}</p>}
        {rows && <p className="small" style={{ margin: 0 }}>الخدام: {rows.length} · سلّموا: {cnt((r) => r.submitted_at)} · خلصوا: {cnt((r) => r.done_at)} · {due ? 'اتأخروا: ' + cnt((r) => !r.submitted_at && !r.done_at) : 'لسه: ' + cnt((r) => !r.submitted_at && !r.done_at)}</p>}
        {rows?.map((r) => (
          <div key={r.email} className="card stack gap8" style={{ padding: 10 }}>
            <div className="row between"><b className="small">{r.name}</b><span className="small muted">{state(r)}</span></div>
            {r.submitted_at && (
              <>
                <span className="small muted">سلّم: {whenAr(r.submitted_at)}</span>
                {r.body && <p className="small" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{r.body}</p>}
                {r.link && /^https?:\/\//i.test(r.link) && <a className="small" dir="ltr" href={r.link} target="_blank" rel="noopener noreferrer">{r.link}</a>}
                <Files paths={r.files} />
              </>
            )}
            {r.sub_id && (
              <div className="row gap8">
                <input className="input" style={{ width: 90 }} placeholder="درجة" defaultValue={r.grade || ''} onChange={(e) => setEdit((o) => ({ ...o, [r.sub_id]: { ...o[r.sub_id], grade: e.target.value } }))} />
                <input className="input" style={{ flex: 1 }} placeholder="ملاحظة" defaultValue={r.note || ''} onChange={(e) => setEdit((o) => ({ ...o, [r.sub_id]: { ...o[r.sub_id], note: e.target.value } }))} />
                <Btn onClick={() => review(r)}>حفظ</Btn>
              </div>
            )}
          </div>
        ))}
        {rows && !rows.length && <p className="small muted">مفيش خدام مقبولين.</p>}
      </div>
    </Modal>
  )
}
