// شريط تذكيرات الخادم في الرئيسية: تاسك معاده بكرة أو عدّى، وافتقاد ميعاده بكرة أو عدّى.
// الحساب كله على الجهاز من بيانات موجودة أصلاً، ومحترم مفتاح التشغيل في لوحة الأمين.
import { useEffect, useState } from 'react'
import { supabase, isConfigured } from '../lib/supabase.js'
import { useStore } from '../lib/store.jsx'
import { FT, isOn } from '../lib/features.js'
import { myReminders } from '../lib/follow.js'

export default function MyReminders({ onOpen }) {
  const { t, S, isAdmin } = useStore()
  const [items, setItems] = useState([])

  useEffect(() => {
    if (!isConfigured || !supabase || !isAdmin || !isOn(S, FT.remind)) return
    let alive = true
    ;(async () => {
      try {
        const u = await supabase.auth.getUser()
        const email = String(u.data?.user?.email || '').toLowerCase()
        if (!email) return
        const [tk, sb, fs] = await Promise.all([
          supabase.from('servant_tasks').select('id,title,deadline'),
          supabase.from('servant_submissions').select('task_id'),
          supabase.from('follow_state').select('member_id,assigned_email,next_at'),
        ])
        const st = {}
        ;(fs.data || []).forEach((x) => {
          st[x.member_id] = x
        })
        const mineIds = Object.keys(st).filter((id) => String(st[id].assigned_email || '').toLowerCase() === email && st[id].next_at)
        let members = []
        if (mineIds.length) {
          const mm = await supabase.from('members').select('id,full_name').in('id', mineIds.slice(0, 200))
          members = mm.data || []
        }
        if (!alive) return
        setItems(myReminders({ st, email, tasks: tk.data || [], subs: sb.data || [], members }))
      } catch {
        /* نتجاهل: التذكيرات مش أساسية لفتح التطبيق */
      }
    })()
    return () => {
      alive = false
    }
  }, [S, isAdmin])

  if (!isAdmin || !isOn(S, FT.remind) || !items.length) return null
  const late = items.filter((x) => x.tone === 'bad').length

  return (
    <section className={'remind' + (late ? ' late' : '')} aria-label={t('تذكيراتك')}>
      <div className="remind-top">
        <b>⏰ {t('تذكيراتك')}</b>
        <span className="small">{late ? `${late} ${t('فات معادها')}` : `${items.length} ${t('قربت')}`}</span>
      </div>
      <ul className="remind-list">
        {items.slice(0, 4).map((x, i) => (
          <li key={x.k + i} className={'remind-row ' + x.tone}>
            <span className="remind-t">{x.title}</span>
            <span className="remind-s">{x.text}</span>
            <button type="button" className="remind-go" onClick={() => onOpen && onOpen(x.tab)} aria-label={t('افتح') + ' ' + x.title}>
              ‹
            </button>
          </li>
        ))}
      </ul>
      {items.length > 4 && <p className="remind-more">{t('وفيه')} {items.length - 4} {t('كمان')}</p>}
    </section>
  )
}
