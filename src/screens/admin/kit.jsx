import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { BackBtn } from '../../components/ui.jsx'
import { useBackClose } from '../../lib/backnav.js'
import { supabase } from '../../lib/supabase.js'
import { toHHMM } from '../../components/Countdown.jsx'

export const BUCKET = 'site-media'

export function pubUrl(path) {
  if (!path) return ''
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

// تصغير الصورة قبل الرفع (نفس اللوحة القديمة)
export function shrinkImg(file, max = 1500) {
  return new Promise((resolve) => {
    const r = new FileReader()
    r.onload = () => {
      const im = new Image()
      im.onload = () => {
        const s = Math.min(1, max / Math.max(im.width, im.height))
        const c = document.createElement('canvas')
        c.width = Math.round(im.width * s)
        c.height = Math.round(im.height * s)
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
        c.toBlob((b) => resolve(b), 'image/jpeg', 0.84)
      }
      im.onerror = () => resolve(null)
      im.src = r.result
    }
    r.onerror = () => resolve(null)
    r.readAsDataURL(file)
  })
}

export async function upImg(file, folder, bucket = BUCKET, max = 1500) {
  const b = await shrinkImg(file, max)
  if (!b) throw new Error('الصورة غير مقروءة')
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
  const { error } = await supabase.storage.from(bucket).upload(path, b, { contentType: 'image/jpeg' })
  if (error) throw error
  return path
}

export async function rmImg(path, bucket = BUCKET) {
  if (path) await supabase.storage.from(bucket).remove([path])
}

export function useTable(table, { order = 'created_at', asc = false, select = '*', limit = 2000 } = {}) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    setLoading(true)
    let q = supabase.from(table).select(select)
    if (order) q = q.order(order, { ascending: asc })
    const { data, error: e } = await q.limit(limit)
    if (e) setError(e.message)
    else {
      setError('')
      setRows(data || [])
    }
    setLoading(false)
  }, [table, order, asc, select, limit])
  useEffect(() => {
    reload()
  }, [reload])
  return { rows, setRows, loading, error, reload }
}

export function Modal({ title, onClose, children }) {
  useBackClose(onClose)
  return createPortal(
    <>
      <div className="dlg-back" onClick={onClose} />
      <div className="dlg" role="dialog" aria-label={title}>
        <div className="row between" style={{ marginBottom: 12 }}>
          <BackBtn label="رجوع" onClick={onClose} />
          <h3 style={{ margin: 0, fontSize: 18, flex: 1, paddingInline: 12 }}>{title}</h3>
        </div>
        {children}
      </div>
    </>,
    document.querySelector('.shell') || document.body,
  )
}

// حقول: { name, label, type: text|textarea|date|number|url|email|select|image|checkbox, options:[[v,l]], required, hint }
export function FormDialog({ title, fields, initial = {}, onSave, onClose, saveLabel = 'حفظ', extra }) {
  const [v, setV] = useState(() => {
    const o = {}
    fields.forEach((f) => {
      o[f.name] = initial[f.name] ?? (f.type === 'checkbox' ? false : f.def ?? '')
    })
    return o
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, val) => setV((p) => ({ ...p, [k]: val }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await onSave(v)
      onClose()
    } catch (x) {
      setErr(x?.message || String(x))
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="stack gap12">
        {fields.map((f) => {
          if (f.show && !f.show(v)) return null
          const common = { id: 'f-' + f.name, className: 'input', required: f.required }
          let input
          if (f.type === 'textarea')
            input = <textarea {...common} rows={f.rows || 3} style={{ height: 'auto', padding: 12 }} value={v[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
          else if (f.type === 'time')
            input = <input {...common} type="time" style={{ direction: 'ltr' }} value={toHHMM(v[f.name])} onChange={(e) => set(f.name, e.target.value)} />
          else if (f.type === 'select')
            input = (
              <select {...common} value={v[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)}>
                {(typeof f.options === 'function' ? f.options(v) : f.options).map(([val, lab]) => (
                  <option key={val} value={val}>{lab}</option>
                ))}
              </select>
            )
          else if (f.type === 'image')
            input = (
              <div className="stack gap8">
                {initial[f.name] && !v[f.name + '__rm'] && <img src={pubUrl(initial[f.name])} alt="" style={{ maxHeight: 120, borderRadius: 12, objectFit: 'cover' }} />}
                <input {...common} required={false} type="file" accept="image/*" onChange={(e) => set(f.name + '__file', e.target.files?.[0] || null)} />
                {initial[f.name] && (
                  <label className="row gap8 small" style={{ alignItems: 'center' }}>
                    <input type="checkbox" checked={!!v[f.name + '__rm']} onChange={(e) => set(f.name + '__rm', e.target.checked)} /> احذف الصورة الحالية
                  </label>
                )}
              </div>
            )
          else if (f.type === 'file')
            input = <input {...common} required={f.required} type="file" onChange={(e) => set(f.name, e.target.files?.[0] || null)} />
          else if (f.type === 'checkbox')
            input = (
              <label className="row gap8" style={{ alignItems: 'center' }}>
                <input type="checkbox" checked={!!v[f.name]} onChange={(e) => set(f.name, e.target.checked)} /> <span className="small">{f.hint}</span>
              </label>
            )
          else input = <input {...common} type={f.type || 'text'} dir={f.dir} min={f.min} max={f.max} placeholder={f.ph} value={v[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
          return (
            <div key={f.name}>
              <label className="label" htmlFor={'f-' + f.name}>{f.label}</label>
              {input}
              {f.hint && f.type !== 'checkbox' && <p className="small muted" style={{ margin: '4px 0 0' }}>{f.hint}</p>}
            </div>
          )
        })}
        {err && <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>فشل الحفظ: {err}</p>}
        {/* extra: حاجة تتعرض جوه الفورم وبتتغير مع القيم (زي معاينة الإشعار) */}
        {typeof extra === 'function' ? extra(v) : extra}
        <div className="row gap8">
          <button type="submit" className="btn btn-p" disabled={busy} style={{ flex: 1 }}>{busy ? '...' : saveLabel}</button>
          <button type="button" className="btn btn-d" onClick={onClose} style={{ flex: 1 }}>إلغاء</button>
        </div>
      </form>
    </Modal>
  )
}

export function Item({ thumb, title, tag, sub, children, actions }) {
  return (
    <div className="card stack gap8" style={{ padding: 14 }}>
      <div className="row gap12" style={{ alignItems: 'flex-start' }}>
        {thumb ? <img src={pubUrl(thumb)} alt="" style={{ width: 54, height: 54, borderRadius: 12, objectFit: 'cover', flex: 'none' }} loading="lazy" /> : null}
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ overflowWrap: 'anywhere' }}>{title}</b> {tag}
          {sub && <div className="small muted" style={{ overflowWrap: 'anywhere' }}>{sub}</div>}
        </div>
      </div>
      {children}
      {actions && <div className="row gap8" style={{ flexWrap: 'wrap' }}>{actions}</div>}
    </div>
  )
}

export function Tag({ children, tone }) {
  return <span className="chip" style={{ height: 24, padding: '0 10px', fontSize: 12, marginInlineStart: 6, background: tone === 'ok' ? 'var(--ok-bg)' : tone === 'bad' ? 'var(--danger-bg)' : undefined }}>{children}</span>
}

// مفتاح تشغيل/إيقاف (role=switch) — بألوان اللوحة نفسها، وبيمشي مع العربي والإنجليزي
export function Toggle({ on, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      aria-label={label || (on ? 'إيقاف' : 'تشغيل')}
      disabled={disabled}
      className={'adm-sw' + (on ? ' on' : '')}
      onClick={() => onChange && onChange(!on)}
    />
  )
}

export function Btn({ onClick, children, kind = 'd', disabled }) {
  return (
    <button type="button" className={`btn btn-${kind} btn-sm`} onClick={onClick} disabled={disabled}>{children}</button>
  )
}

export async function ask(msg) {
  return window.confirm(msg)
}

export function Loading({ error, loading }) {
  if (error) return <p className="small" style={{ color: 'var(--danger)' }}>تعذر التحميل: {error}</p>
  if (loading) return <p className="small muted">بيحمّل...</p>
  return null
}

export const cairoDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
export const dt = (s) => (s ? new Date(s).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }) : '')
export const waLink = (p, text) => 'https://wa.me/' + String(p || '').replace(/\D/g, '').replace(/^0/, '20') + (text ? '?text=' + encodeURIComponent(text) : '')

// CRUD عام لجدول: قايمة + إضافة + تعديل + حذف
export function CrudTab({ table, order, asc, fields, title, sub, tag, thumb, imageField, toRow, extra, addLabel, emptyText, itemTitle, header, filter, sort, pk = 'id' }) {
  const { rows, loading, error, reload } = useTable(table, { order, asc })
  const [dlg, setDlg] = useState(null)

  async function save(values, existing) {
    const row = toRow ? toRow(values, existing) : { ...values }
    for (const f of fields) {
      if (f.type === 'image') {
        const file = values[f.name + '__file']
        let path = existing?.[f.name] || null
        if (values[f.name + '__rm']) {
          await rmImg(path)
          path = null
        }
        if (file) {
          const np = await upImg(file, f.folder || table)
          if (path) await rmImg(path)
          path = np
        }
        row[f.name] = path
      }
    }
    Object.keys(row).forEach((k) => {
      if (k.endsWith('__file') || k.endsWith('__rm')) delete row[k]
    })
    const r = existing ? await supabase.from(table).update(row).eq(pk, existing[pk]).select() : await supabase.from(table).insert(row).select()
    if (r.error) throw r.error
    if (!r.data?.length) throw new Error('لم يتم الحفظ: صلاحيات الأمين غير مضبوطة')
    await reload()
  }

  async function del(r) {
    if (!(await ask(`حذف "${itemTitle ? itemTitle(r) : title(r)}"؟`))) return
    const { error: e } = await supabase.from(table).delete().eq(pk, r[pk])
    if (e) return window.alert(e.message)
    for (const f of fields) if (f.type === 'image') await rmImg(r[f.name])
    reload()
  }

  let list = filter ? rows.filter(filter) : rows
  if (sort) list = [...list].sort(sort)

  return (
    <div className="stack gap12">
      {header}
      {addLabel && <Btn kind="p" onClick={() => setDlg({})}>＋ {addLabel}</Btn>}
      <Loading loading={loading} error={error} />
      {!loading && !error && !list.length && <p className="small muted">{emptyText || 'لا يوجد شيء هنا بعد.'}</p>}
      {list.map((r) => (
        <Item
          key={r[pk]}
          thumb={imageField ? r[imageField] : thumb?.(r)}
          title={title(r)}
          tag={tag?.(r)}
          sub={sub?.(r)}
          actions={
            <>
              {extra?.(r, reload)}
              {fields.length > 0 && <Btn onClick={() => setDlg(r)}>تعديل</Btn>}
              <Btn onClick={() => del(r)}>حذف</Btn>
            </>
          }
        />
      ))}
      {dlg && <FormDialog title={dlg[pk] ? 'تعديل' : addLabel || 'جديد'} fields={fields} initial={dlg} onSave={(v) => save(v, dlg[pk] ? dlg : null)} onClose={() => setDlg(null)} />}
    </div>
  )
}
