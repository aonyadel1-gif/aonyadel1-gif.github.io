import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { PauseBar } from './pausebar.jsx'
import { FormDialog, Item, Btn, Tag, ask, cairoDay } from './kit.jsx'

const PAGE = 25
const T = (s) => String(s || '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/ٱ/g, 'ا')

function Stats({ cats, tick }) {
  const [s, setS] = useState(null)
  useEffect(() => {
    (async () => {
      const on = (cats || []).filter((c) => c.enabled).map((c) => c.key)
      const cnt = async (q) => (await q).count ?? 0
      const total = await cnt(supabase.from('verses').select('id', { count: 'exact', head: true }))
      const pool = on.length ? await cnt(supabase.from('verses').select('id', { count: 'exact', head: true }).eq('daily', true).eq('hidden', false).in('category', on)) : 0
      const logs = await supabase.from('verse_log').select('day,cycle,verse_id').order('day', { ascending: false }).limit(400)
      const rows = logs.data || []
      const cy = rows.length ? Math.max(...rows.map((r) => r.cycle)) : 1
      const used = rows.filter((r) => r.cycle === cy && r.verse_id).length
      const today = await supabase.rpc('verse_of_day')
      setS({ total, pool, used, cy, today: today.data && today.data[0] })
    })()
  }, [cats, tick])
  if (!s) return <p className="small muted">جاري التحميل…</p>
  const left = Math.max(0, s.pool - s.used)
  return (
    <div className="card stack gap8" style={{ padding: 14 }}>
      <b>📖 قاعدة بيانات الآيات</b>
      <div className="small">إجمالي الآيات: <b>{s.total.toLocaleString('ar-EG')}</b> · في الدوران اليومي: <b>{s.pool.toLocaleString('ar-EG')}</b></div>
      <div className="small muted">اتعرض في الدورة الحالية: {s.used.toLocaleString('ar-EG')} · باقي من غير تكرار: {left.toLocaleString('ar-EG')} آية (حوالي {Math.floor(left / 365).toLocaleString('ar-EG')} سنة و{Math.floor((left % 365) / 30).toLocaleString('ar-EG')} شهر)</div>
      {s.today && <div className="card" style={{ padding: 12, background: 'var(--gold-soft)' }}><div className="small muted">آية النهاردة</div><div style={{ whiteSpace: 'pre-line', lineHeight: 1.9 }}>{s.today.text}</div><div className="small"><b>{s.today.ref}</b></div></div>}
      <p className="small muted" style={{ margin: 0 }}>المصدر: الكتاب المقدس ترجمة فان دايك (١٨٦٥، ملكية عامة public domain) من ebible.org.</p>
    </div>
  )
}

function Cats({ cats, reload }) {
  const [dlg, setDlg] = useState(false)
  const upd = async (key, patch) => { await supabase.from('verse_cats').update(patch).eq('key', key); reload() }
  return (
    <div className="stack gap8">
      <b>🗂️ الفئات</b>
      <p className="small muted" style={{ margin: 0 }}>الفئة الشغالة بتدخل في الدوران اليومي. تقدر توقف أو تشغل أي فئة، وتغير اسمها، وتضيف فئات جديدة.</p>
      {cats.map((c) => (
        <div key={c.key} className="card row between" style={{ padding: 12, alignItems: 'center', opacity: c.enabled ? 1 : 0.65 }}>
          <input className="input" style={{ flex: 1, marginInlineEnd: 8 }} defaultValue={c.label} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== c.label && upd(c.key, { label: e.target.value.trim() })} />
          <label className="row gap8 small" style={{ alignItems: 'center' }}><input type="checkbox" checked={c.enabled} onChange={(e) => upd(c.key, { enabled: e.target.checked })} /> {c.enabled ? 'شغالة' : 'متوقفة'}</label>
        </div>
      ))}
      <div><Btn onClick={() => setDlg(true)}>＋ فئة جديدة</Btn></div>
      {dlg && (
        <FormDialog title="فئة جديدة" onClose={() => setDlg(false)} fields={[{ name: 'label', label: 'اسم الفئة', required: true, ph: 'تعزية' }]}
          onSave={async (v) => { const key = 'c' + Date.now().toString(36); const { error } = await supabase.from('verse_cats').insert({ key, label: v.label.trim(), enabled: true, sort: 99 }); if (error) throw error; setDlg(false); reload() }} />
      )}
    </div>
  )
}

export function VersesTab() {
  const [cats, setCats] = useState([])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [flt, setFlt] = useState('')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [dlg, setDlg] = useState(null)
  const [pin, setPin] = useState(null)
  const [tick, setTick] = useState(0)
  const [msg, setMsg] = useState('')
  const loadCats = useCallback(async () => { const r = await supabase.from('verse_cats').select('*').order('sort'); setCats(r.data || []) }, [])
  useEffect(() => { loadCats() }, [loadCats])
  const load = useCallback(async () => {
    let qq = supabase.from('verses').select('*', { count: 'exact' })
    if (cat) qq = qq.eq('category', cat)
    if (flt === 'hidden') qq = qq.eq('hidden', true)
    if (flt === 'nodaily') qq = qq.eq('daily', false)
    if (flt === 'daily') qq = qq.eq('daily', true).eq('hidden', false)
    const s = q.trim()
    if (s) qq = /^[\d\s:]+$/.test(s) || /\d/.test(s) ? qq.ilike('ref', '%' + s + '%') : qq.ilike('text', '%' + s + '%')
    const r = await qq.order('id').range(page * PAGE, page * PAGE + PAGE - 1)
    setRows(r.data || []); setCount(r.count || 0)
  }, [q, cat, flt, page])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  const catLabel = (k) => cats.find((c) => c.key === k)?.label || k
  const patch = async (id, p) => { const { error } = await supabase.from('verses').update(p).eq('id', id); if (error) setMsg(error.message); else { load(); setTick((x) => x + 1) } }
  const fields = [
    { name: 'text', label: 'نص الآية', type: 'textarea', rows: 4, required: true },
    { name: 'ref', label: 'المرجع', required: true, ph: 'مزمور 23:1' },
    { name: 'category', label: 'الفئة', type: 'select', options: cats.map((c) => [c.key, c.label]), def: cats[0]?.key },
    { name: 'daily', label: 'الدوران اليومي', type: 'checkbox', hint: 'تدخل في آية اليوم', def: true },
    { name: 'hidden', label: 'إخفاء', type: 'checkbox', hint: 'مخفية: ما تظهرش أبداً' },
  ]
  async function setToday(id, day) {
    const { error } = await supabase.from('verse_log').upsert({ day, verse_id: id, cycle: 1, pinned: true })
    setMsg(error ? error.message : 'تم تثبيت الآية ليوم ' + day + ' ✓'); setPin(null); setTick((x) => x + 1)
  }
  async function reroll() {
    if (!(await ask('تغيير آية النهاردة لآية جديدة؟'))) return
    const d = cairoDay()
    await supabase.from('verse_log').delete().eq('day', d)
    const r = await supabase.rpc('verse_of_day')
    setMsg(r.error ? r.error.message : 'اتغيرت ✓'); setTick((x) => x + 1)
    try { localStorage.removeItem('ava_vod') } catch { /* ignore */ }
  }
  return (
    <div className="stack gap12">
      <PauseBar what="verse" label="نشر الآيات" />
      <Stats cats={cats} tick={tick} />
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        <Btn kind="p" onClick={() => setDlg({})}>＋ آية جديدة</Btn>
        <Btn onClick={reroll}>🔄 غيّر آية النهاردة</Btn>
        {msg && <span className="small">{msg}</span>}
      </div>
      <Cats cats={cats} reload={() => { loadCats(); setTick((x) => x + 1) }} />
      <b>🔎 البحث والتعديل</b>
      <input className="input" placeholder="ابحث بكلمة من الآية أو بالمرجع (مثلاً: محبة أو يوحنا 3)" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
      <div className="row gap8">
        <select className="input" value={cat} onChange={(e) => { setCat(e.target.value); setPage(0) }}><option value="">كل الفئات</option>{cats.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
        <select className="input" value={flt} onChange={(e) => { setFlt(e.target.value); setPage(0) }}><option value="">الكل</option><option value="daily">في الدوران اليومي</option><option value="nodaily">خارج الدوران</option><option value="hidden">مخفية</option></select>
      </div>
      <p className="small muted" style={{ margin: 0 }}>{count.toLocaleString('ar-EG')} نتيجة</p>
      {rows.map((v) => (
        <Item key={v.id} title={v.ref} tag={<><Tag>{catLabel(v.category)}</Tag>{v.hidden ? <Tag tone="bad">مخفية</Tag> : v.daily ? <Tag tone="ok">يومية</Tag> : <Tag>خارج الدوران</Tag>}</>} sub={v.text}
          actions={<>
            <Btn onClick={() => setDlg(v)}>تعديل</Btn>
            <Btn onClick={() => patch(v.id, { hidden: !v.hidden })}>{v.hidden ? 'إظهار' : 'إخفاء'}</Btn>
            <Btn onClick={() => patch(v.id, { daily: !v.daily })}>{v.daily ? 'إخراج من اليومية' : 'إدخال في اليومية'}</Btn>
            <Btn onClick={() => setPin(v)}>📌 ليوم معين</Btn>
            {v.source !== 'svd' && <Btn kind="s" onClick={async () => { if (await ask('مسح الآية؟')) { await supabase.from('verses').delete().eq('id', v.id); load() } }}>مسح</Btn>}
          </>} />
      ))}
      <div className="row between">
        <Btn disabled={page === 0} onClick={() => setPage((p) => p - 1)}>السابق</Btn>
        <span className="small muted">صفحة {(page + 1).toLocaleString('ar-EG')}</span>
        <Btn disabled={(page + 1) * PAGE >= count} onClick={() => setPage((p) => p + 1)}>التالي</Btn>
      </div>
      {dlg && (
        <FormDialog title={dlg.id ? 'تعديل آية' : 'آية جديدة'} fields={fields} initial={dlg.id ? dlg : { daily: true }} onClose={() => setDlg(null)}
          onSave={async (v) => {
            const m = /^(.*?)\s*(\d+):(\d+)\s*$/.exec(v.ref.trim())
            const row = { text: v.text.trim(), ref: v.ref.trim(), category: v.category || cats[0]?.key, daily: !!v.daily, hidden: !!v.hidden, book: m ? m[1] : v.ref.trim(), chapter: m ? +m[2] : null, verse: m ? +m[3] : null }
            const r = dlg.id ? await supabase.from('verses').update(row).eq('id', dlg.id) : await supabase.from('verses').insert({ ...row, source: 'custom' })
            if (r.error) throw r.error
            setDlg(null); load(); setTick((x) => x + 1)
          }} />
      )}
      {pin && (
        <FormDialog title="تثبيت الآية ليوم معين" fields={[{ name: 'day', label: 'التاريخ', type: 'date', required: true, def: cairoDay() }]} onClose={() => setPin(null)}
          onSave={async (v) => setToday(pin.id, v.day)} />
      )}
    </div>
  )
}
export { T as stripTashkeel }
