// كارت «محتاجين افتقاد الأسبوع» في الرئيسية للخادم: أسماء مخدومينه اللي مفيش افتقاد
// ليهم من مدة، وزرار يوديه على ورقة الافتقاد على طول.
// الحساب على الجهاز من follow_state + notes، ومحترم مفتاح التشغيل في «مميزات الأسرة».
import { useEffect, useState } from 'react'
import { supabase, isConfigured } from '../lib/supabase.js'
import { useStore } from '../lib/store.jsx'
import { FT, isOn } from '../lib/features.js'
import { setPendingAdminTab } from '../lib/adminnav.js'
import '../styles/family4.css'

const dayMs = 864e5

export default function NeedCard({ onOpen }) {
  const { S, isAdmin } = useStore()
  const on = isOn(S, FT.need)
  const days = Math.max(3, Math.min(60, Number(S?.ft_need_days) || 7))
  const [list, setList] = useState([])
  const [all, setAll] = useState(0)

  useEffect(() => {
    if (!isConfigured || !supabase || !isAdmin || !on) return
    let alive = true
    ;(async () => {
      try {
        const u = await supabase.auth.getUser()
        const email = String(u.data?.user?.email || '').toLowerCase()
        if (!email) return
        const fs = await supabase.from('follow_state').select('member_id,assigned_email')
        const mine = (fs.data || []).filter((x) => String(x.assigned_email || '').toLowerCase() === email)
        if (!mine.length || !alive) return
        const ids = mine.map((x) => x.member_id)
        const mm = await supabase.from('members').select('id,full_name').in('id', ids.slice(0, 300))
        const nn = await supabase.from('notes').select('member_id,created_at').in('member_id', ids.slice(0, 300)).order('created_at', { ascending: false }).limit(2000)
        const last = {}
        ;(nn.data || []).forEach((n) => {
          const t = new Date(n.created_at).getTime()
          if (!Number.isFinite(t)) return
          if (!last[n.member_id] || t > last[n.member_id]) last[n.member_id] = t
        })
        const since = Date.now() - days * dayMs
        const rows = (mm.data || []).filter((m) => !last[m.id] || last[m.id] < since)
        if (!alive) return
        setAll((mm.data || []).length)
        setList(rows.slice(0, 4))
      } catch {
        /* الكارت مش أساسي لفتح التطبيق */
      }
    })()
    return () => { alive = false }
  }, [S, isAdmin, on, days])

  if (!isAdmin || !on || !list.length) return null

  return (
    <section className="nd-card" aria-label="افتقاد الأسبوع">
      <span className="nd-tape" aria-hidden="true" />
      <div className="nd-top">
        <b className="nd-h">🤝 افتقاد الأسبوع</b>
        <span className="small muted">{list.length > 4 ? `+${list.length - 4}` : `${list.length} من ${all}`}</span>
      </div>
      <p className="small" style={{ margin: '4px 0 0' }}>
        {list.length === 1 ? 'فيه مخدوم محتاج افتقاد' : `${list.length} من مخدومينك محتاجين افتقاد`} — عدّى عليهم {days} أيام.
      </p>
      <div className="nd-names">
        {list.map((m) => <span key={m.id} className="nd-name">{m.full_name}</span>)}
      </div>
      <button
        type="button"
        className="nd-btn"
        onClick={() => {
          setPendingAdminTab('fu')
          onOpen && onOpen('adminPanel')
        }}
      >
        افتح ورقة الافتقاد
      </button>
    </section>
  )
}
