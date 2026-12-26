// ورقة افتقاد قابلة للطباعة / حفظ PDF لكل خادم: أسماء مخدومينه وحالة كل واحد،
// أبيض وأسود نضيف للطباعة. بتتفتح فوق التطبيق ووقت الطباعة التطبيق كله بيتخفي.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import '../styles/family4.css'

const ago = (t) => {
  if (!t) return 'لم يُفتقد'
  const d = Math.floor((Date.now() - new Date(t).getTime()) / 864e5)
  return d <= 0 ? 'النهاردة' : d === 1 ? 'من يوم' : d <= 10 ? `من ${d} أيام` : `من ${d} يوم`
}

export default function PrintSheet({ who = '', rows = [], family = 'أسرة آڤا مينا', onClose }) {
  const [root] = useState(() => {
    const d = document.createElement('div')
    d.id = 'fp-print-root'
    return d
  })
  useEffect(() => {
    document.body.appendChild(root)
    document.body.classList.add('fp-printing')
    // مقاس الورقة بيتحط وقت الطباعة بس وبيتشال بعدها، عشان ما يغيّرش طباعة شهادة التقدير
    const page = document.createElement('style')
    page.id = 'fp-page'
    page.textContent = '@page { size: A4 portrait; margin: 12mm; }'
    document.head.appendChild(page)
    return () => {
      document.body.classList.remove('fp-printing')
      page.remove()
      root.remove()
    }
  }, [root])

  const date = new Date().toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })
  const done = rows.filter((r) => r.talked).length

  return createPortal(
    <div className="fp-wrap">
      <div className="fp-bar">
        <button type="button" className="btn btn-p btn-sm" onClick={() => window.print()}>🖨️ اطبع / حفظ PDF</button>
        <button type="button" className="btn btn-soft btn-sm" onClick={onClose}>اقفل</button>
        <span className="small muted">{rows.length} اسم · {done} اتكلمنا معاهم</span>
      </div>
      <div className="fp-sheet">
        <p className="fp-h">{family} — ورقة افتقاد</p>
        <p className="fp-sub">اكتب ملاحظتك بإيدك في الخانة الأخيرة، وعلّم ☐ لما تكون اتكلمت معاه.</p>
        <div className="fp-meta">
          <span>الخادم: {who || '—'}</span>
          <span>التاريخ: {date}</span>
          <span>العدد: {rows.length}</span>
        </div>
        <table className="fp-table">
          <thead>
            <tr>
              <th className="num">#</th>
              <th>الاسم</th>
              <th>الفرقة</th>
              <th>آخر افتقاد</th>
              <th className="box">اتكلمت</th>
              <th className="note">ملاحظات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id || i}>
                <td className="num">{i + 1}</td>
                <td>{r.name}</td>
                <td>{r.year || ''}</td>
                <td>{ago(r.last)}</td>
                <td className="box">{r.talked ? '☑' : '☐'}</td>
                <td className="note" />
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={6}>مفيش أسماء في القايمة.</td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="fp-foot">
          <span>توقيع الخادم: ....................</span>
          <span>آخر تحديث: {date}</span>
        </div>
      </div>
    </div>,
    root,
  )
}
