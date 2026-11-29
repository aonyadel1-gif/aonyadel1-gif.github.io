import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { Head } from './Main.jsx'
import { pubUrl } from './admin/kit.jsx'

const MSG = {
  bad_pass: 'كلمة السر غير صحيحة',
  locked: 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مرة أخرى.',
  closed: 'صفحة التدريب لم تُفتح بعد. تواصل مع أمين الأسرة.',
  forbidden: 'هذه الصفحة للخدام فقط',
}

// صفحة التدريب: للخدام فقط، بكلمة سر يحددها الأمين. المحتوى لا يُقرأ إلا من السيرفر بعد التحقق من الكلمة.
export default function Training({ onBack }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [items, setItems] = useState(null)

  async function open(e) {
    e.preventDefault()
    if (!pw) return
    setBusy(true)
    setMsg('')
    try {
      const { data, error } = await supabase.rpc('training_open', { p_pass: pw })
      if (error) throw error
      if (data?.status === 'ok') {
        setItems(data.items || [])
        setPw('')
      } else setMsg(MSG[data?.status] || 'تعذر الفتح، حاول مرة أخرى')
    } catch {
      setMsg('تعذر الاتصال. تأكد من الإنترنت وحاول مرة أخرى')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow="للخدام فقط" title="التدريب" />
      {items === null ? (
        <form className="stack gap12 reveal" onSubmit={open} noValidate>
          <p className="muted" style={{ margin: 0, lineHeight: 1.8 }}>اكتب كلمة سر التدريب لتفتح الصفحة. يعطيها لك أمين الأسرة.</p>
          <input className="input" type="password" dir="ltr" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="كلمة سر التدريب" aria-label="كلمة سر التدريب" />
          {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
          <button className="btn btn-p" type="submit" disabled={busy}>فتح</button>
        </form>
      ) : (
        <div className="stack gap12">
          {!items.length && <p className="muted">لا يوجد محتوى بعد.</p>}
          {items.map((it) => (
            <article key={it.id} className="card stack gap8" style={{ padding: 16 }}>
              <h3 className="h3" style={{ margin: 0 }}>{it.title}</h3>
              {it.image && <img src={pubUrl(it.image)} alt="" style={{ width: '100%', borderRadius: 12 }} loading="lazy" />}
              {it.body && <p style={{ margin: 0, lineHeight: 1.9, whiteSpace: 'pre-wrap' }}>{it.body}</p>}
              {/^https?:\/\//i.test(it.link || '') && (
                <a className="btn btn-d btn-sm" href={it.link} target="_blank" rel="noopener noreferrer">فتح الرابط</a>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
