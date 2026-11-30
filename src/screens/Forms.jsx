import { useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { prepFile, uploadWithRetry } from '../lib/upload.js'
import { supabase } from '../lib/supabase.js'
import { Head, List, useData } from './Main.jsx'
import { diag } from '../lib/diag.js'

// نماذج الأسرة: فورمات بيعملها الأدمن (forms/fields)، الردود بتتحفظ في form_responses.
// منقولة من التطبيق القديم: نفس أنواع الحقول والتحقق ورفع الملفات على member-photos.

function Field({ q, value, onChange }) {
  const { t } = useStore()
  const base = { id: q.id, name: q.id }
  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 12,
    border: '1px solid var(--line)',
    font: 'inherit',
    marginTop: 6,
  }
  switch (q.type) {
    case 'long':
      return <textarea {...base} rows={3} maxLength={2000} style={inputStyle} value={value || ''} onChange={(e) => onChange(e.target.value)} />
    case 'email':
      return <input {...base} type="email" maxLength={200} dir="ltr" style={inputStyle} value={value || ''} onChange={(e) => onChange(e.target.value)} />
    case 'phone':
      return <input {...base} type="tel" maxLength={20} dir="ltr" style={inputStyle} value={value || ''} onChange={(e) => onChange(e.target.value)} />
    case 'number':
      return <input {...base} type="number" dir="ltr" style={inputStyle} value={value || ''} onChange={(e) => onChange(e.target.value)} />
    case 'date':
      return <input {...base} type="date" style={inputStyle} value={value || ''} onChange={(e) => onChange(e.target.value)} />
    case 'choice':
      return (
        <select {...base} style={inputStyle} value={value || ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t('اختار')}</option>
          {(q.options || []).map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      )
    case 'radio':
    case 'yesno':
    case 'rating': {
      const opts = q.type === 'yesno' ? [['صح', t('✅ صح')], ['غلط', t('❌ غلط')]] : q.type === 'rating' ? [1, 2, 3, 4, 5].map((n) => [String(n), `${n} ⭐`]) : (q.options || []).map((o) => [o, o])
      return (
        <div className="row gap8" style={{ flexWrap: 'wrap', marginTop: 6 }}>
          {opts.map(([v, lbl]) => (
            <label key={v} className="small row gap8" style={{ alignItems: 'center' }}>
              <input type="radio" name={q.id} value={v} checked={value === v} onChange={() => onChange(v)} />
              {lbl}
            </label>
          ))}
        </div>
      )
    }
    case 'multi': {
      const cur = Array.isArray(value) ? value : []
      return (
        <div className="row gap8" style={{ flexWrap: 'wrap', marginTop: 6 }}>
          {(q.options || []).map((o) => (
            <label key={o} className="small row gap8" style={{ alignItems: 'center' }}>
              <input
                type="checkbox"
                checked={cur.includes(o)}
                onChange={(e) => onChange(e.target.checked ? [...cur, o] : cur.filter((x) => x !== o))}
              />
              {o}
            </label>
          ))}
        </div>
      )
    }
    case 'image':
      return <input {...base} type="file" accept="image/*" style={inputStyle} onChange={(e) => onChange(e.target.files?.[0] || null)} />
    case 'file':
      return <input {...base} type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" style={inputStyle} onChange={(e) => onChange(e.target.files?.[0] || null)} />
    default:
      return <input {...base} type="text" maxLength={200} style={inputStyle} value={value || ''} onChange={(e) => onChange(e.target.value)} />
  }
}

function FormCard({ f, onNotify, t }) {
  const fields = Array.isArray(f.fields) ? f.fields : []
  const [values, setValues] = useState({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const answers = {}
    const files = []
    for (const q of fields) {
      const v = values[q.id]
      if (q.type === 'image' || q.type === 'file') {
        if (q.required && !v) { setMsg(t('ارفع: ') + q.label); return }
        if (v) {
          if (q.type === 'image' && !/^image\//.test(v.type)) { setMsg(t('ارفع صورة في: ') + q.label); return }
          files.push({ id: q.id, file: v, label: q.label })
        }
        continue
      }
      const vals = (Array.isArray(v) ? v : [v]).map((x) => String(x || '').trim()).filter(Boolean)
      if (q.required && !vals.length) { setMsg(t('اكتب أو اختار: ') + q.label); return }
      if (q.type === 'email' && vals.length && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals[0])) { setMsg(t('البريد غير صحيح في: ') + q.label); return }
      if (q.type === 'phone' && vals.length && !/^[0-9+\s-]{6,20}$/.test(vals[0])) { setMsg(t('رقم الهاتف غير صحيح في: ') + q.label); return }
      if (q.type === 'number' && vals.length && isNaN(+vals[0])) { setMsg(t('الرقم غير صحيح في: ') + q.label); return }
      answers[q.id] = q.type === 'multi' ? vals : vals[0] || ''
    }
    setBusy(true); diag('sub_click', { k: 'form', n: files.length })
    setMsg(t('جاري الإرسال...'))
    try {
      for (const it of files) {
        const pf = await prepFile(it.file)
        if (pf.size > 10 * 1024 * 1024) throw new Error(t('الملف كبير في: ') + it.label + t(' (الحد 10 ميجا)'))
        const ext = (pf.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'
        const path = 'forms/' + crypto.randomUUID() + '.' + ext
        await uploadWithRetry('member-photos', path, pf.blob, pf.type)
        answers[it.id] = { path, name: pf.name }
      }
      const { error } = await supabase.from('form_responses').insert({ form_id: f.id, answers })
      diag(error ? 'sub_err' : 'sub_ok', { k: 'form', r: String((error && error.message) || '').slice(0, 60) })
      if (error) throw error
      setValues({})
      setMsg(t('تم إرسال ردك، شكراً ✓'))
      onNotify?.(t('تم إرسال ردك، شكراً ✓'))
    } catch (err) {
      setMsg(t('ماتبعتش: ') + (err?.message || err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="card" style={{ padding: 18 }}>
      <p className="h3" style={{ margin: 0 }}>{f.title}</p>
      {f.description && <p className="small muted" style={{ margin: '4px 0 0' }}>{f.description}</p>}
      <form onSubmit={submit} style={{ display: 'grid', gap: 12, marginTop: 12 }}>
        {fields.map((q) => (
          <div key={q.id}>
            <b className="small">
              {q.label} {q.required && <span style={{ color: 'var(--danger)' }}>*</span>}
            </b>
            <Field q={q} value={values[q.id]} onChange={(v) => setValues((s) => ({ ...s, [q.id]: v }))} />
          </div>
        ))}
        {msg && <p className="small" role="status" style={{ margin: 0 }}>{msg}</p>}
        <button type="submit" className="btn btn-gold" disabled={busy}>{t('formSend')}</button>
      </form>
    </article>
  )
}

export function Forms({ onBack, onNotify }) {
  const { t } = useStore()
  const { status, data, reload } = useData(async (sb) => {
    const { data, error } = await sb.from('forms').select('id,title,description,fields,show_on_site').eq('active', true)
    if (error) throw error
    return (data || []).filter((f) => f.show_on_site === true)
  }, [], 'forms')

  return (
    <div className="scroll">
      <Head eyebrow={t('formsTitle')} title={t('formsTitle')} onBack={onBack} />
      <List
        status={status}
        data={data}
        onRetry={reload}
        empty={t('formsEmpty')}
        icon="library"
        render={(f) => <FormCard f={f} onNotify={onNotify} t={t} />}
      />
    </div>
  )
}
