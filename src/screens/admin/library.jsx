import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { FormDialog, Item, Btn, Tag, ask, rmImg, dt, Modal } from './kit.jsx'

const KINDS = [['file', 'ملف (PDF / مستند)'], ['link', 'رابط'], ['video', 'فيديو'], ['audio', 'صوت']]
const AUD = [['all', 'للكل'], ['members', 'للأعضاء فقط'], ['servants', 'للخدام فقط']]
const KLAB = Object.fromEntries(KINDS)

function audioDur(file) {
  return new Promise((res) => {
    try {
      const a = new window.Audio()
      a.preload = 'metadata'
      a.onloadedmetadata = () => { res(Math.round(a.duration) || null); URL.revokeObjectURL(a.src) }
      a.onerror = () => res(null)
      a.src = URL.createObjectURL(file)
    } catch { res(null) }
  })
}


async function move(list, table, keyCol, i, d, reload) {
  const a = [...list]
  const j = i + d
  if (j < 0 || j >= a.length) return
  ;[a[i], a[j]] = [a[j], a[i]]
  await Promise.all(a.map((x, n) => supabase.from(table).update({ sort: (n + 1) * 10 }).eq(keyCol, x[keyCol])))
  reload()
}

function SubsModal({ sec, subs, reload, onClose }) {
  const mine = subs.filter((x) => x.section_key === sec.key)
  const [dlg, setDlg] = useState(null)
  const [counts, setCounts] = useState({})
  useEffect(() => {
    supabase.from('resource_items').select('sub').eq('section_key', sec.key).limit(5000).then((r) => {
      const c = {}; (r.data || []).forEach((x) => { c[x.sub] = (c[x.sub] || 0) + 1 }); setCounts(c)
    })
  }, [sec.key, subs])
  const fields = [{ name: 'label', label: 'اسم القسم الفرعي', required: true }, { name: 'label_en', label: 'الاسم بالإنجليزي (اختياري)' }, { name: 'hidden', label: 'إخفاء', type: 'checkbox', hint: 'مخفي عن الأعضاء' }]
  return (
    <Modal title={`أقسام ${sec.label}`} onClose={onClose}>
      <div className="stack gap12">
        <p className="small muted" style={{ margin: 0 }}>الأقسام الفرعية بتظهر كتبويبات جوا القسم (زي ملخصات وبنوك أسئلة). تقدر تضيف وتسمي وترتب وتخفي.</p>
        <Btn kind="p" onClick={() => setDlg({})}>＋ قسم فرعي جديد</Btn>
        {mine.length === 0 && <p className="small muted">مفيش أقسام فرعية. المحتوى بيظهر مباشرة.</p>}
        {mine.map((x, i) => (
          <Item key={x.id} title={x.label} tag={x.hidden ? <Tag>مخفي</Tag> : null} sub={`${counts[x.key] || 0} عنصر`}
            actions={<>
              <Btn onClick={() => move(mine, 'lib_subs', 'id', i, -1, reload)} disabled={i === 0}>↑</Btn>
              <Btn onClick={() => move(mine, 'lib_subs', 'id', i, 1, reload)} disabled={i === mine.length - 1}>↓</Btn>
              <Btn onClick={() => setDlg(x)}>تسمية</Btn>
              <Btn onClick={async () => { await supabase.from('lib_subs').update({ hidden: !x.hidden }).eq('id', x.id); reload() }}>{x.hidden ? 'إظهار' : 'إخفاء'}</Btn>
              {!counts[x.key] && <Btn onClick={async () => { if (!(await ask('حذف القسم الفرعي؟'))) return; await supabase.from('lib_subs').delete().eq('id', x.id); reload() }}>حذف</Btn>}
            </>} />
        ))}
      </div>
      {dlg && (
        <FormDialog title={dlg.id ? 'تعديل قسم فرعي' : 'قسم فرعي جديد'} fields={fields} initial={dlg.id ? dlg : {}} onClose={() => setDlg(null)}
          onSave={async (v) => {
            const row = { label: v.label.trim(), label_en: (v.label_en || '').trim() || null, hidden: !!v.hidden }
            const r = dlg.id ? await supabase.from('lib_subs').update(row).eq('id', dlg.id)
              : await supabase.from('lib_subs').insert({ ...row, section_key: sec.key, key: 'u' + Date.now().toString(36), sort: (mine.length + 1) * 10 })
            if (r.error) throw r.error
            reload()
          }} />
      )}
    </Modal>
  )
}

function Items({ secs, subs }) {
  const [rows, setRows] = useState([])
  const [sec, setSec] = useState('')
  const [q, setQ] = useState('')
  const [dlg, setDlg] = useState(null)
  const [msg, setMsg] = useState('')
  const load = useCallback(async () => {
    const r = await supabase.from('resource_items').select('*').order('created_at', { ascending: false }).limit(1000)
    setRows(r.data || [])
  }, [])
  useEffect(() => { load() }, [load])
  const secBy = Object.fromEntries(secs.map((s) => [s.key, s]))
  const shown = rows.filter((r) => (!sec || r.section_key === sec) && (!q || `${r.title} ${r.description || ''}`.includes(q)))

  const fields = [
    { name: 'section_key', label: 'القسم', type: 'select', options: secs.map((s) => [s.key, s.label]), def: secs[0]?.key, required: true },
    { name: 'sub', label: 'القسم الفرعي (اختياري)', type: 'select', options: (v) => [['', 'بدون'], ...subs.filter((x) => x.section_key === v.section_key).map((x) => [x.key, x.label])] },
    { name: 'kind', label: 'نوع المحتوى', type: 'select', options: KINDS, def: 'file' },
    { name: 'title', label: 'العنوان', required: true },
    { name: 'title_en', label: 'العنوان بالإنجليزي (اختياري)' },
    { name: 'description', label: 'وصف قصير (اختياري)', type: 'textarea', rows: 2 },
    { name: 'speaker', label: 'المتكلم / المؤلف (اختياري)' },
    { name: 'audience', label: 'مين يشوفه؟', type: 'select', options: AUD, def: 'all' },
    { name: 'url', label: 'رابط https (اختياري، بدل الملف)', type: 'url', dir: 'ltr' },
    { name: 'file__file', label: 'ملف (PDF / صوت / فيديو / مستند)', type: 'file', hint: 'الحد الأقصى 50 ميجا للملف الواحد. للفيديوهات الكبيرة استخدم رابط.' },
    { name: 'offline_ok', label: 'تحميل', type: 'checkbox', hint: 'السماح بالتحميل للقراءة بدون نت', def: true },
    { name: 'hidden', label: 'إخفاء', type: 'checkbox', hint: 'مخفي (مش بيظهر للأعضاء)' },
  ]

  const save = async (v) => {
    const url = (v.url || '').trim()
    const file = v.file__file
    const editing = dlg && dlg.id
    if (!url && !file && !(editing && (dlg.url || dlg.path))) throw new Error('لازم تكتب رابط أو ترفع ملف')
    if (url && !/^https:\/\//i.test(url)) throw new Error('الرابط لازم يبدأ بـ https://')
    let path = editing ? dlg.path : null
    let dur = editing ? dlg.duration_sec : null
    let newPath = null
    if (file) {
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'
      newPath = `library/${crypto.randomUUID()}.${ext}`
      const up = await supabase.storage.from('site-media').upload(newPath, file, { contentType: file.type || 'application/octet-stream' })
      if (up.error) throw up.error
      if (v.kind === 'audio' || v.kind === 'video') dur = await audioDur(file)
    }
    const n = (k) => (v[k] || '').trim() || null
    const row = {
      section_key: v.section_key, sub: v.sub || null, kind: v.kind, title: v.title.trim(), title_en: n('title_en'),
      description: n('description'), speaker: n('speaker'), audience: v.audience || 'all', url: url || null,
      path: newPath || (url && !file ? null : path), duration_sec: dur, offline_ok: !!v.offline_ok, hidden: !!v.hidden,
      category: ['courses', 'spiritual', 'videos'].includes(v.section_key) ? v.section_key : 'pdf',
    }
    const r = editing ? await supabase.from('resource_items').update(row).eq('id', dlg.id) : await supabase.from('resource_items').insert(row)
    if (r.error) { if (newPath) await rmImg(newPath); throw r.error }
    if (editing && newPath && dlg.path) await rmImg(dlg.path)
    load()
  }

  return (
    <div className="stack gap12">
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        <Btn kind="p" onClick={() => setDlg({})}>＋ إضافة للمكتبة</Btn>
      </div>
      <select className="input" value={sec} onChange={(e) => setSec(e.target.value)}>
        <option value="">كل الأقسام ({rows.length})</option>
        {secs.map((s) => <option key={s.key} value={s.key}>{s.label} ({rows.filter((r) => r.section_key === s.key).length})</option>)}
      </select>
      <input className="input" type="search" placeholder="بحث بالعنوان…" value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <p className="small">{msg}</p>}
      {shown.length === 0 && <p className="small muted">مفيش عناصر.</p>}
      {shown.map((r) => (
        <Item key={r.id} title={r.title}
          tag={<>{r.hidden && <Tag>مخفي</Tag>} {r.audience !== 'all' && <Tag>{r.audience === 'servants' ? 'خدام' : 'أعضاء'}</Tag>}</>}
          sub={[secBy[r.section_key]?.label, subs.find((x) => x.section_key === r.section_key && x.key === r.sub)?.label, KLAB[r.kind], dt(r.created_at)].filter(Boolean).join(' · ')}
          actions={<>
            <Btn onClick={() => setDlg(r)}>تعديل</Btn>
            <Btn onClick={async () => { const x = await supabase.from('resource_items').update({ hidden: !r.hidden }).eq('id', r.id); if (x.error) return setMsg(x.error.message); load() }}>{r.hidden ? 'إظهار' : 'إخفاء'}</Btn>
            <Btn onClick={async () => { if (!(await ask('حذف هذا العنصر نهائيًا؟ (الأفضل الإخفاء)'))) return; const x = await supabase.from('resource_items').delete().eq('id', r.id); if (x.error) return setMsg(x.error.message); if (r.path) await rmImg(r.path); load() }}>حذف</Btn>
          </>} />
      ))}
      {dlg && <FormDialog title={dlg.id ? 'تعديل' : 'إضافة للمكتبة'} fields={fields} initial={dlg.id ? { ...dlg, sub: dlg.sub || '', offline_ok: dlg.offline_ok !== false } : {}} onSave={save} onClose={() => setDlg(null)} />}
    </div>
  )
}

function Sections({ secs, subs, reload, reloadSubs }) {
  const [dlg, setDlg] = useState(null)
  const [subDlg, setSubDlg] = useState(null)
  const [counts, setCounts] = useState({})
  useEffect(() => {
    supabase.from('resource_items').select('section_key').limit(5000).then((r) => {
      const c = {}; (r.data || []).forEach((x) => { c[x.section_key] = (c[x.section_key] || 0) + 1 }); setCounts(c)
    })
  }, [secs])
  const fields = [
    { name: 'label', label: 'اسم القسم', required: true },
    { name: 'label_en', label: 'الاسم بالإنجليزي (اختياري)' },
    { name: 'icon', label: 'أيقونة (إيموجي أو رقم)' },
    { name: 'grp', label: 'مكانه', type: 'select', options: [['', 'قسم رئيسي في المكتبة'], ['teams', 'جوا الفرق']] },
    { name: 'hidden', label: 'إخفاء', type: 'checkbox', hint: 'مخفي عن الأعضاء' },
  ]
  return (
    <div className="stack gap12">
      <Btn kind="p" onClick={() => setDlg({})}>＋ قسم جديد</Btn>
      {secs.map((s) => { const gl = secs.filter((x) => (x.grp || '') === (s.grp || '')); const i = gl.indexOf(s); return (
        <Item key={s.key} title={`${s.icon || ''} ${s.label}`} tag={s.hidden ? <Tag>مخفي</Tag> : null}
          sub={`${s.grp === 'teams' ? 'داخل الفرق · ' : 'قسم رئيسي · '}${counts[s.key] || 0} عنصر · ${subs.filter((x) => x.section_key === s.key).length} فرعي`}
          actions={<>
            <Btn onClick={() => move(gl, 'lib_sections', 'key', i, -1, reload)} disabled={i === 0}>↑</Btn>
            <Btn onClick={() => move(gl, 'lib_sections', 'key', i, 1, reload)} disabled={i === gl.length - 1}>↓</Btn>
            <Btn onClick={() => setSubDlg(s)}>أقسام فرعية</Btn>
            <Btn onClick={() => setDlg(s)}>تعديل</Btn>
            <Btn onClick={async () => { await supabase.from('lib_sections').update({ hidden: !s.hidden }).eq('key', s.key); reload() }}>{s.hidden ? 'إظهار' : 'إخفاء'}</Btn>
            {!counts[s.key] && <Btn onClick={async () => { if (!(await ask('حذف القسم؟'))) return; await supabase.from('lib_sections').delete().eq('key', s.key); reload() }}>حذف</Btn>}
          </>} />
      ) })}
      {dlg && (
        <FormDialog title={dlg.key ? 'تعديل قسم' : 'قسم جديد'} fields={fields} initial={dlg.key ? { ...dlg, grp: dlg.grp || '' } : {}} onClose={() => setDlg(null)}
          onSave={async (v) => {
            const row = { label: v.label.trim(), label_en: (v.label_en || '').trim() || null, icon: (v.icon || '').trim() || null, grp: v.grp || null, hidden: !!v.hidden }
            const r = dlg.key ? await supabase.from('lib_sections').update(row).eq('key', dlg.key) : await supabase.from('lib_sections').insert({ ...row, key: 's' + Date.now().toString(36), sort: (secs.length + 1) * 10 + 1000 })
            if (r.error) throw r.error
            reload()
          }} />
      )}
      {subDlg && <SubsModal sec={subDlg} subs={subs} reload={reloadSubs} onClose={() => setSubDlg(null)} />}
    </div>
  )
}

function Stats() {
  const [st, setSt] = useState(null)
  const [rd, setRd] = useState([])
  const [err, setErr] = useState('')
  useEffect(() => {
    (async () => {
      const a = await supabase.rpc('lib_stats')
      const b = await supabase.rpc('lib_readers', { p_limit: 60 })
      if (a.error) return setErr(a.error.message)
      setSt(a.data || []); setRd(b.data || [])
    })()
  }, [])
  if (err) return <p className="small" style={{ color: 'var(--danger)' }}>{err}</p>
  if (!st) return <p className="small muted">جاري التحميل…</p>
  const tot = st.reduce((n, x) => n + Number(x.views), 0)
  return (
    <div className="stack gap12">
      <div className="card" style={{ padding: 14 }}><b>{tot}</b> <span className="small muted">مشاهدة إجمالي · {st.length} عنصر</span></div>
      <p className="h3" style={{ margin: 0 }}>الأكثر طلبًا</p>
      {st.slice(0, 15).map((x) => (
        <div key={x.item_id} className="card small" style={{ padding: 12 }}>
          <b>{x.title}</b>
          <div className="muted">👁 {x.views} مشاهدة · 👤 {x.readers} قارئ · ♥ {x.favs} · 🔖 {x.later}{x.avg ? ` · ★ ${x.avg} (${x.reviews})` : ''}</div>
        </div>
      ))}
      <p className="h3" style={{ margin: '8px 0 0' }}>مين قرأ إيه</p>
      {rd.length === 0 && <p className="small muted">لسه مفيش قراءات.</p>}
      {rd.map((x, i) => (
        <div key={i} className="small row between" style={{ gap: 8, borderBottom: '1px solid var(--line, #e7dfcf)', paddingBottom: 6 }}>
          <span><b>{x.member}</b> · {x.title}</span>
          <span className="muted">{x.views}× · {dt(x.last_at)}</span>
        </div>
      ))}
    </div>
  )
}

export function LibraryTab() {
  const [secs, setSecs] = useState([])
  const [subs, setSubs] = useState([])
  const [v, setV] = useState('items')
  const reload = useCallback(async () => { const r = await supabase.from('lib_sections').select('*').order('sort'); setSecs(r.data || []) }, [])
  const reloadSubs = useCallback(async () => { const r = await supabase.from('lib_subs').select('*').order('sort'); setSubs(r.data || []) }, [])
  useEffect(() => { reload(); reloadSubs() }, [reload, reloadSubs])
  return (
    <div className="stack gap12">
      <div className="row gap8">
        {[['items', '📚 المحتوى'], ['secs', '🗂️ الأقسام'], ['stats', '📊 الإحصائيات']].map(([k, l]) => (
          <button key={k} type="button" className={`chip ${v === k ? 'on' : ''}`} onClick={() => setV(k)}>{l}</button>
        ))}
      </div>
      {v === 'items' && <Items secs={secs} subs={subs} />}
      {v === 'secs' && <Sections secs={secs} subs={subs} reload={reload} reloadSubs={reloadSubs} />}
      {v === 'stats' && <Stats />}
    </div>
  )
}
