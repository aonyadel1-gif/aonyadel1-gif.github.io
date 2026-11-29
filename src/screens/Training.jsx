import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { Head } from './Main.jsx'
import { pubUrl } from './admin/kit.jsx'

// صفحة التدريب: بتفتح للخدام والأمناء بدون باسورد. القراءة مقصورة على الخدام والأمناء في السيرفر.
export default function Training({ onBack }) {
  const [items, setItems] = useState(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    let off = false
    supabase
      .from('training_items')
      .select('id,title,body,link,image,created_at')
      .order('sort', { ascending: true })
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (off) return
        if (error) setErr(true)
        else setItems(data || [])
      })
    return () => { off = true }
  }, [])

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow="للخدام فقط" title="التدريب" />
      {err && <p className="hint" role="alert">تعذر تحميل التدريب. تأكد من الإنترنت وحاول مرة أخرى.</p>}
      {!err && items === null && <p className="muted">بيحمّل...</p>}
      {items && (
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
