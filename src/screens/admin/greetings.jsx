import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Item, Tag, Loading, ask, useTable } from './kit.jsx'


export function GreetingsTab() {
  const occs = useTable('greeting_occasions', { order: 'sort', asc: true })
  const [occ, setOcc] = useState('')
  const [manage, setManage] = useState(false)
  const [newOcc, setNewOcc] = useState('')
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [members, setMembers] = useState([])
  const [picked, setPicked] = useState({})
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const sent = useTable('greetings')
  const recs = useTable('greeting_recipients', { order: 'greeting_id', select: 'greeting_id,seen_at' })
  useEffect(() => {
    supabase.from('members').select('id,full_name').order('full_name').limit(1000).then(({ data }) => setMembers(data || []))
  }, [])
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])
  const shown = members.filter((m) => !q.trim() || (m.full_name || '').includes(q.trim()))
  const chosen = members.filter((m) => picked[m.id])
  const allOn = shown.length > 0 && shown.every((m) => picked[m.id])
  const toggleAll = () => setPicked((p) => { const n = { ...p }; shown.forEach((m) => { n[m.id] = !allOn }); return n })
  const title = occ
  useEffect(() => { if (!occs.rows.some((o) => o.name === occ)) setOcc(occs.rows[0]?.name || '') }, [occs.rows]) // eslint-disable-line
  const addOcc = async () => {
    const n = newOcc.trim()
    if (!n) return
    const r = await supabase.from('greeting_occasions').insert({ name: n, sort: (occs.rows.reduce((m, o) => Math.max(m, o.sort || 0), 0) || 0) + 1 })
    if (r.error) return window.alert(r.error.message)
    setNewOcc(''); setOcc(n); occs.reload()
  }
  const renameOcc = async (o) => {
    const n = window.prompt('الاسم الجديد للمناسبة', o.name)
    if (n == null || !n.trim() || n.trim() === o.name) return
    const r = await supabase.from('greeting_occasions').update({ name: n.trim() }).eq('id', o.id)
    if (r.error) return window.alert(r.error.message)
    if (occ === o.name) setOcc(n.trim())
    occs.reload()
  }
  const delOcc = async (o) => {
    if (!(await ask(`حذف المناسبة "${o.name}"؟ التهاني اللي اتبعتت قبل كده مش هتتأثر.`))) return
    const r = await supabase.from('greeting_occasions').delete().eq('id', o.id)
    if (r.error) return window.alert(r.error.message)
    occs.reload()
  }
  const send = async () => {
    setMsg('')
    if (!title) return setMsg('اكتب اسم المناسبة')
    if (!text.trim() && !files.length) return setMsg('اكتب كلام التهنئة أو ضيف صورة')
    if (!chosen.length) return setMsg('اختار عضو واحد على الأقل')
    if (!(await ask(`تبعت "${title}" لـ ${chosen.length} عضو؟`))) return
    setBusy(true)
    try {
      const paths = []
      for (const f of files) {
        const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
        const path = 'greetings/' + crypto.randomUUID() + '.' + ext
        const u = await supabase.storage.from('member-posters').upload(path, f, { contentType: f.type || 'image/jpeg' })
        if (u.error) throw u.error
        paths.push(path)
      }
      const g = await supabase.from('greetings').insert({ occasion: title, message: text.trim() || null, image_paths: paths }).select().single()
      if (g.error) throw g.error
      const r = await supabase.from('greeting_recipients').insert(chosen.map((m) => ({ greeting_id: g.data.id, member_id: m.id })))
      if (r.error) throw r.error
      setMsg(`✅ اتبعتت لـ ${chosen.length} عضو`)
      setText(''); setFiles([]); setPicked({})
      sent.reload(); recs.reload()
    } catch (e) {
      setMsg(e.message || 'حصل خطأ')
    }
    setBusy(false)
  }
  return (
    <div className="stack gap12">
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>💌 تهنئة جديدة للأعضاء</b>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          {occs.rows.map((o) => <button key={o.id} type="button" className={`chip ${occ === o.name ? 'on' : ''}`} aria-pressed={occ === o.name} onClick={() => setOcc(o.name)}>{o.name}</button>)}
          <button type="button" className="chip" onClick={() => setManage((v) => !v)}>{manage ? 'تم' : '⚙️ إدارة المناسبات'}</button>
        </div>
        {!occs.rows.length && !occs.loading && <p className="small muted" style={{ margin: 0 }}>مفيش مناسبات. اضغط «إدارة المناسبات» وضيف أول مناسبة.</p>}
        {manage && (
          <div className="card stack gap8" style={{ padding: 10 }}>
            {occs.rows.map((o) => (
              <div key={o.id} className="row between" style={{ alignItems: 'center' }}>
                <span className="small">{o.name}</span>
                <span className="row gap8"><Btn onClick={() => renameOcc(o)}>تعديل الاسم</Btn><Btn onClick={() => delOcc(o)}>حذف</Btn></span>
              </div>
            ))}
            <div className="row gap8">
              <input className="input" style={{ flex: 1 }} placeholder="مناسبة جديدة (مثلاً 🕯️ عيد الغطاس)" value={newOcc} onChange={(e) => setNewOcc(e.target.value)} />
              <Btn kind="p" onClick={addOcc}>إضافة</Btn>
            </div>
          </div>
        )}
        <textarea className="input" rows={4} dir="auto" style={{ height: 'auto', padding: 12 }} placeholder="كلام التهنئة" value={text} onChange={(e) => setText(e.target.value)} />
        <label className="btn" style={{ textAlign: 'center', cursor: 'pointer', display: 'block', padding: '12px 10px' }}>
          🖼️ ضيف صور {files.length ? `(${files.length})` : ''}
          <input type="file" hidden multiple accept="image/*" onChange={(e) => { setFiles((a) => [...a, ...Array.from(e.target.files || [])].slice(0, 6)); e.target.value = '' }} />
        </label>
        {!!files.length && (
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            {previews.map((u, i) => (
              <div key={u} style={{ position: 'relative' }}>
                <img src={u} alt="" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 10 }} />
                <button type="button" aria-label="شيل الصورة" onClick={() => setFiles((a) => a.filter((_, j) => j !== i))} style={{ position: 'absolute', top: -6, insetInlineEnd: -6, borderRadius: 99, border: 0, width: 22, height: 22 }}>✕</button>
              </div>
            ))}
          </div>
        )}
        <div className="row between" style={{ alignItems: 'center' }}>
          <b className="small">الأعضاء ({chosen.length} مختار)</b>
          <Btn onClick={toggleAll}>{allOn ? 'إلغاء اختيار الكل' : 'اختيار جميع الأعضاء'}</Btn>
        </div>
        <input className="input" type="search" placeholder="دور على عضو" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="stack gap8" style={{ maxHeight: 240, overflowY: 'auto' }}>
          {shown.map((m) => (
            <label key={m.id} className="row gap8" style={{ alignItems: 'center' }}>
              <input type="checkbox" checked={Boolean(picked[m.id])} onChange={(e) => setPicked((p) => ({ ...p, [m.id]: e.target.checked }))} />
              <span className="small">{m.full_name}</span>
            </label>
          ))}
        </div>
        {msg && <p className="small" style={{ margin: 0, color: msg.startsWith('✅') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
        <Btn kind="p" onClick={send}>{busy ? '...' : `إرسال (${chosen.length})`}</Btn>
        <p className="small muted" style={{ margin: 0 }}>التهنئة بتظهر للعضو في الصفحة الرئيسية جوه التطبيق، وعليها علامة «جديد» لحد ما يفتحها.</p>
      </section>
      <b>التهاني المرسلة</b>
      <Loading loading={sent.loading} error={sent.error} />
      {!sent.loading && !sent.rows.length && <p className="small muted">لسه محدش اتبعتله تهنئة.</p>}
      {sent.rows.map((g) => {
        const r = recs.rows.filter((x) => x.greeting_id === g.id)
        const seen = r.filter((x) => x.seen_at).length
        return (
          <Item key={g.id} title={g.occasion} tag={<Tag tone="ok">{r.length} عضو</Tag>} sub={`${seen} فتحوها · ${new Date(g.created_at).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium' })}${g.message ? ' · ' + g.message.slice(0, 40) : ''}`}
            actions={<Btn onClick={async () => { if (!(await ask(`حذف تهنئة "${g.occasion}"؟ هتختفي عند الأعضاء.`))) return; const d = await supabase.from('greetings').delete().eq('id', g.id); if (d.error) return window.alert(d.error.message); sent.reload(); recs.reload() }}>حذف</Btn>} />
        )
      })}
    </div>
  )
}
