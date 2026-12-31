import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Item, Tag, Loading, ask, useTable } from './kit.jsx'
import { useMe } from '../../lib/member.js'
import { renderXmasCard, XMAS_MARK, cardFileName, DEFAULT_FIT, fitKey, parseFit } from '../../lib/xmasCard.js'
import { saveBlob } from '../../lib/memberData.js'
import { makeZip } from '../../lib/zip.js'
import { saveManualNotifications } from '../../lib/notif.js'
import { sendPushBatched } from '../../lib/push.js'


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
  const [card, setCard] = useState(false) // وضع كارت الكريسماس: الكارت بيتولد لكل عضو بصورته واسمه
  const [sample, setSample] = useState('')
  const { me, photo: myPhoto } = useMe()
  const fitsRef = useRef(null) // ضبط صورة كل عضو (من card_fits_all) — بيتقري مرة واحدة
  const sent = useTable('greetings')
  const recs = useTable('greeting_recipients', { order: 'greeting_id', select: 'greeting_id,member_id,seen_at' })
  useEffect(() => {
    supabase.from('members').select('id,full_name,photo_path').order('full_name').limit(1000).then(({ data }) => setMembers(data || []))
  }, [])
  // معاينة الكارت بنفس شكل اللي العضو هيشوفه (باسم الأمين وصورته)
  useEffect(() => {
    if (!card) { setSample(''); return undefined }
    let alive = true
    let u = ''
    renderXmasCard({ name: me?.full_name || 'اسم العضو', photo: myPhoto, gender: me?.gender }).then((b) => {
      if (!alive || !b) return
      u = URL.createObjectURL(b)
      setSample(u)
    }).catch(() => {})
    return () => { alive = false; if (u) URL.revokeObjectURL(u) }
  }, [card, me?.full_name, me?.gender, myPhoto])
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
    if (!card && !text.trim() && !files.length) return setMsg('اكتب كلام التهنئة أو ضيف صورة')
    if (!chosen.length) return setMsg('اختار عضو واحد على الأقل')
    if (!(await ask(card
      ? `تبعت كارت "${title}" لـ ${chosen.length} عضو؟\nكل عضو هيوصله كارت باسمه وصورته على الرئيسية.`
      : `تبعت "${title}" لـ ${chosen.length} عضو؟`))) return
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
      // كارت الكريسماس: مفيش صورة مرفوعة — بنسجّل علامة الكارت والكارت بيتولد عند كل عضو باسمه
      const imgs = card ? [XMAS_MARK] : paths
      const g = await supabase.from('greetings').insert({ occasion: title, message: text.trim() || null, image_paths: imgs }).select().single()
      if (g.error) throw g.error
      const ids = chosen.map((m) => m.id)
      const r = await supabase.from('greeting_recipients').insert(ids.map((id) => ({ greeting_id: g.data.id, member_id: id })))
      if (r.error) throw r.error
      // إشعار في صندوق كل عضو + إشعار على الموبايل زي باقي التهاني
      const nTitle = card ? `🎄 ${title}` : title
      const nBody = text.trim() || (card ? 'كارت الكريسماس بتاعك مستنيك في الرئيسية 🎄' : '')
      // الإشعار بيفتح على التهنئة نفسها على الرئيسية (مش الرئيسية من أولها)
      await saveManualNotifications({ memberIds: ids, title: nTitle, body: nBody, go: 'greeting' })
      sendPushBatched(ids, { title: nTitle, body: nBody }).catch(() => {})
      setMsg(`✅ اتبعتت لـ ${chosen.length} عضو${card ? ' — كل واحد هيشوف كارت باسمه' : ''}`)
      setText(''); setFiles([]); setPicked({})
      sent.reload(); recs.reload()
    } catch (e) {
      setMsg(e.message || 'حصل خطأ')
    }
    setBusy(false)
  }
  // ضبط الصور اللي الأعضاء حفظوه (site_settings / cpf_<member_id>) — عشان كارت التحميل والـZIP
  // يطلع زي ما العضو ظبطه بالظبط
  const loadFits = async () => {
    if (fitsRef.current) return fitsRef.current
    const { data, error } = await supabase.from('site_settings').select('key,value').like('key', 'cpf_%')
    if (error) { fitsRef.current = new Map(); return fitsRef.current }
    fitsRef.current = new Map(
      (data || []).map((r) => [String(r.key).replace('cpf_', ''), parseFit(r.value)]),
    )
    return fitsRef.current
  }
  // كارت عضو واحد: بنجيب صورته من التخزين ونرسمها باسمه وضبطه
  const memberCard = async (m, quiet) => {
    let photo = null
    if (m.photo_path) {
      const d = await supabase.storage.from('member-photos').download(m.photo_path)
      if (!d.error) photo = d.data
    }
    const fit = (await loadFits()).get(String(m.id)) || DEFAULT_FIT
    const b = await renderXmasCard({ name: m.full_name, photo, fit, gender: m.gender })
    if (b && !quiet) saveBlob(b, cardFileName(m.full_name))
    return b
  }
  const cardOne = async (m) => {
    if (busy) return
    setBusy(true); setMsg(`بجهّز كارت ${m.full_name}…`)
    try { await memberCard(m); setMsg(`✅ اتحمّل كارت ${m.full_name}`) } catch { setMsg('مقدرتش أجهّز الكارت') }
    setBusy(false)
  }
  const cardsZip = async (g) => {
    if (busy) return
    const ids = recs.rows.filter((x) => x.greeting_id === g.id).map((x) => x.member_id)
    const list = members.filter((m) => ids.includes(m.id))
    if (!list.length) return
    setBusy(true); setMsg('')
    const entries = []
    try {
      for (let i = 0; i < list.length; i++) {
        setMsg(`بجهّز كارت ${i + 1} من ${list.length}…`)
        const b = await memberCard(list[i], true)
        if (b) entries.push({ name: cardFileName(list[i].full_name), data: new Uint8Array(await b.arrayBuffer()) })
      }
      if (entries.length) saveBlob(await makeZip(entries), 'كروت-كريسماس.zip')
      setMsg(`✅ اتحمّل ${entries.length} كارت في ملف واحد`)
    } catch { setMsg('حصل خطأ وأنا بجهّز الكروت') }
    setBusy(false)
  }
  return (
    <div className="stack gap12">
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>💌 تهنئة جديدة للأعضاء</b>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          {occs.rows.map((o) => <button key={o.id} type="button" className={`chip ${occ === o.name ? 'on' : ''}`} aria-pressed={occ === o.name} onClick={() => setOcc(o.name)}>{o.name}</button>)}
          <button type="button" className="chip" onClick={() => setManage((v) => !v)}>{manage ? 'تم' : '⚙️ إدارة المناسبات'}</button>
          <button type="button" className={`chip ${card ? 'on' : ''}`} aria-pressed={card} onClick={() => setCard((v) => !v)}>🎄 كارت الكريسماس</button>
        </div>
        {card && (
          <div className="stack gap8">
            <p className="small muted" style={{ margin: 0 }}>الكارت بيتولد لكل عضو لوحده: صورته واسمه على نفس القالب. دي معاينة بشكل الكارت (باسمك).</p>
            {sample ? <img src={sample} alt="معاينة كارت الكريسماس" style={{ width: '100%', borderRadius: 12 }} /> : <div className="card" style={{ padding: 24, textAlign: 'center' }}><span className="small muted">بنجهّز المعاينة…</span></div>}
          </div>
        )}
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
            <div key={m.id} className="row gap8" style={{ alignItems: 'center' }}>
              <label className="row gap8" style={{ alignItems: 'center', flex: 1, minWidth: 0 }}>
                <input type="checkbox" checked={Boolean(picked[m.id])} onChange={(e) => setPicked((p) => ({ ...p, [m.id]: e.target.checked }))} />
                <span className="small">{m.full_name}</span>
              </label>
              {card && <Btn onClick={() => cardOne(m)}>⬇️ كارت</Btn>}
            </div>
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
            actions={<>
              {(g.image_paths || []).includes(XMAS_MARK) && <Btn onClick={() => cardsZip(g)}>⬇️ كروت الأعضاء</Btn>}
              <Btn onClick={async () => { if (!(await ask(`حذف تهنئة "${g.occasion}"؟ هتختفي عند الأعضاء.`))) return; const d = await supabase.from('greetings').delete().eq('id', g.id); if (d.error) return window.alert(d.error.message); sent.reload(); recs.reload() }}>حذف</Btn>
            </>} />
        )
      })}
    </div>
  )
}
