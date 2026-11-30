import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { PauseBar } from './pausebar.jsx'
import { FormDialog, Item, Btn, Tag, ask } from './kit.jsx'

const T = (s) => String(s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا')
const PAGE = 30

export function StoriesTab() {
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [dlg, setDlg] = useState(null)
  const [msg, setMsg] = useState('')
  const [today, setToday] = useState(null)
  const load = useCallback(async () => {
    const r = await supabase.from('bible_stories').select('*').order('sort').limit(2000)
    setRows(r.data || [])
    const t = await supabase.rpc('story_of_day')
    setToday(t.data && t.data[0])
  }, [])
  useEffect(() => { load() }, [load])
  const f = rows.filter((r) => !q || T(r.title + ' ' + r.ref).includes(T(q)))
  const pool = rows.filter((r) => r.daily && !r.hidden).length
  const patch = async (id, p) => { const { error } = await supabase.from('bible_stories').update(p).eq('id', id); if (error) setMsg(error.message); else load() }
  const fields = [
    { name: 'title', label: 'عنوان القصة', required: true },
    { name: 'book', label: 'السفر (زي ما هو في الآيات: التكوين، متى، 1 صموئيل)', required: true },
    { name: 'c1', label: 'من إصحاح', type: 'number', required: true },
    { name: 'v1', label: 'من آية', type: 'number', required: true },
    { name: 'c2', label: 'إلى إصحاح', type: 'number', required: true },
    { name: 'v2', label: 'إلى آية', type: 'number', required: true },
    { name: 'summary', label: 'ملخص من سطر', type: 'textarea' },
    { name: 'lesson', label: 'الدرس (كلمات قليلة)' },
    { name: 'daily', label: 'تدخل في القصة اليومية', type: 'checkbox' },
    { name: 'hidden', label: 'مخفية', type: 'checkbox' },
  ]
  return (
    <div className="stack gap12">
      <PauseBar what="stories" label="نشر القصص" />
      <div className="card stack gap8" style={{ padding: 14 }}>
        <b>📜 قصص الكتاب المقدس</b>
        <div className="small">إجمالي القصص: <b>{rows.length.toLocaleString('ar-EG')}</b> · في الدوران اليومي: <b>{pool.toLocaleString('ar-EG')}</b> (قصة جديدة كل يوم، وبترجع من الأول بعد ما تخلص)</div>
        {today && <div className="small muted">قصة النهاردة: {today.title} ({today.ref})</div>}
        <div className="small muted">نص القصة بيتسحب أوتوماتيك من قاعدة الآيات حسب الإصحاح والآية.</div>
      </div>
      <input className="input" placeholder="ابحث بعنوان القصة أو السفر…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
      <Btn kind="p" onClick={() => setDlg({})}>+ قصة جديدة</Btn>
      {msg && <p className="small" style={{ color: 'var(--danger, #b42318)' }}>{msg}</p>}
      {f.slice(page * PAGE, (page + 1) * PAGE).map((r) => (
        <Item key={r.id} title={`${r.sort}. ${r.title}`} tag={r.hidden ? <Tag>مخفية</Tag> : !r.daily ? <Tag>خارج اليومي</Tag> : null} sub={r.ref}
          actions={<>
            <Btn onClick={() => setDlg(r)}>تعديل</Btn>
            <Btn onClick={() => patch(r.id, { hidden: !r.hidden })}>{r.hidden ? 'إظهار' : 'إخفاء'}</Btn>
            {r.source !== 'seed' && <Btn kind="s" onClick={async () => { if (await ask('مسح القصة؟')) { await supabase.from('bible_stories').delete().eq('id', r.id); load() } }}>مسح</Btn>}
          </>} />
      ))}
      <div className="row between">
        <Btn disabled={page === 0} onClick={() => setPage((p) => p - 1)}>السابق</Btn>
        <span className="small muted">صفحة {(page + 1).toLocaleString('ar-EG')}</span>
        <Btn disabled={(page + 1) * PAGE >= f.length} onClick={() => setPage((p) => p + 1)}>التالي</Btn>
      </div>
      {dlg && (
        <FormDialog title={dlg.id ? 'تعديل قصة' : 'قصة جديدة'} fields={fields} initial={dlg.id ? dlg : { daily: true }} onClose={() => setDlg(null)}
          onSave={async (v) => {
            const n = (x) => parseInt(x, 10)
            const row = { title: v.title.trim(), book: v.book.trim(), c1: n(v.c1), v1: n(v.v1), c2: n(v.c2), v2: n(v.v2), summary: v.summary || null, lesson: v.lesson || null, daily: !!v.daily, hidden: !!v.hidden }
            const chk = await supabase.from('verses').select('id', { count: 'exact', head: true }).eq('book', row.book).eq('chapter', row.c1).eq('verse', row.v1)
            if (!chk.count) throw new Error('السفر أو الإصحاح أو الآية غير موجودين في قاعدة الآيات')
            const r = dlg.id ? await supabase.from('bible_stories').update(row).eq('id', dlg.id) : await supabase.from('bible_stories').insert({ ...row, sort: (rows.reduce((m, x) => Math.max(m, x.sort), 0) || 0) + 1, source: 'custom' })
            if (r.error) throw r.error
            setDlg(null); load()
          }} />
      )}
    </div>
  )
}
