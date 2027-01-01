import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Tag } from './kit.jsx'

// صلاحيات الخدام: السماح/المنع لكل صفحة، لكل خادم. للأمناء بس.
// tabs: [id, emoji, label] من لوحة الأمين. ميزة fn بتتطبق على السيرفر كمان.
export function PermsTab({ tabs }) {
  const [rows, setRows] = useState(null)
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = async () => {
    const { data } = await supabase.rpc('perms_list')
    setRows(data?.r === 'ok' ? data.rows : [])
  }
  useEffect(() => { load() }, [])
  // الصفحات القديمة اللي اتدمجت في «عيد الميلاد»: بنحوّلها لـ bday وقت القراءة،
  // فأي خادم كان مفتوح له أي واحدة منهم بيفضل شايف الصفحة، والـ id القديم بيتشال عند أول حفظ.
  const LEGACY = { bdc: 'bday', bd: 'bday', bp: 'bday' }
  const known = tabs.map((t) => t.id)
  const cur = (r) => {
    const base = Array.isArray(r.tabs) ? r.tabs : tabs.filter((t) => t.def).map((t) => t.id)
    const mapped = base.map((id) => (LEGACY[id] ? LEGACY[id] : id)).filter((id) => known.includes(id))
    return [...new Set(mapped)]
  }
  const save = async (r, next) => {
    setBusy(true)
    const { data } = await supabase.rpc('perms_set', { p_email: r.email, p_tabs: next })
    setBusy(false)
    if (data !== 'ok') return window.alert('تعذر الحفظ')
    setRows((all) => all.map((x) => (x.email === r.email ? { ...x, tabs: next } : x)))
  }
  if (rows === null) return <p className="small muted">بيحمّل...</p>
  if (!rows.length) return <p className="small muted">مفيش خدام مقبولين لسه. اقبل الخدام من "طلبات الخدام".</p>
  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0 }}>اختار لكل خادم الصفحات اللي يدخلها. الباقي بيفضل ظاهر عنده بس مقفول عليه 🔒.</p>
      {rows.map((r) => {
        const on = cur(r)
        return (
          <div key={r.email} className="card stack gap8" style={{ padding: 12 }}>
            <button type="button" className="row between" style={{ background: 'none', border: 0, width: '100%', textAlign: 'start' }} onClick={() => setOpen(open === r.email ? null : r.email)}>
              <b>{r.name}</b>
              <Tag>{on.length} صفحة مفتوحة</Tag>
            </button>
            {open === r.email && (
              <div className="stack gap8">
                <div className="row gap8">
                  <Btn disabled={busy} onClick={() => save(r, tabs.map((t) => t.id))}>فتح الكل</Btn>
                  <Btn disabled={busy} onClick={() => save(r, [])}>قفل الكل</Btn>
                </div>
                {tabs.map((t) => (
                  <label key={t.id} className="row between" style={{ alignItems: 'center', gap: 8 }}>
                    <span className="small">{t.em} {t.label}</span>
                    <input type="checkbox" checked={on.includes(t.id)} disabled={busy} onChange={(e) => save(r, e.target.checked ? [...on, t.id] : on.filter((x) => x !== t.id))} aria-label={t.label} style={{ width: 22, height: 22 }} />
                  </label>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
