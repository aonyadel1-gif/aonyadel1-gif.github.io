// تنبيه الحضور قبل الاجتماع: لو فيه اجتماع متتبع بعد أقل من ساعة (أو المدة اللي
// الأمين ظبطها) والعضو لسه مسجلش حضوره، بيظهر شريط ورق في الرئيسية.
import { useEffect, useState } from 'react'
import { supabase, isConfigured } from '../lib/supabase.js'
import { useStore } from '../lib/store.jsx'
import { useMe } from '../lib/member.js'
import { FT, isOn } from '../lib/features.js'
import { cairoToday } from '../lib/attendance.js'
import { startsAtOf, Cd } from './Countdown.jsx'

export default function AttReminder({ onOpen }) {
  const { t, S } = useStore()
  const { me } = useMe()
  const [ev, setEv] = useState(null)

  useEffect(() => {
    if (!isConfigured || !supabase || !isOn(S, FT.att)) return
    let alive = true
    ;(async () => {
      try {
        const mins = Math.min(240, Math.max(5, Number(S.att_remind_min) || 60))
        const today = cairoToday()
        const { data, error } = await supabase
          .from('events')
          .select('id,title,kind,event_date,event_time,place')
          .eq('event_date', today)
        if (error || !data) return
        const soon = []
        data.forEach((e) => {
          const st = startsAtOf(e.event_date, e.event_time)
          if (!st || !st.hasTime) return
          const left = st.ts - Date.now()
          if (left > 0 && left <= mins * 60000) soon.push({ ...e, st, left })
        })
        if (!soon.length) return
        soon.sort((a, b) => a.left - b.left)
        const first = soon[0]
        // لازم يكون فيه تسجيل حضور متتبع للفعالية، وإلا التنبيه بيبقى على الفاضي
        const cfg = await supabase.from('attendance_cfg').select('event_id').eq('event_id', first.id).limit(1)
        if (!cfg.data || !cfg.data.length) return
        const mine = await supabase.rpc('att_mine')
        const row = (mine.data || []).find((r) => r.event_id === first.id)
        if (row && row.status === 'present') return
        if (alive) setEv(first)
      } catch {
        /* التنبيه مش أساسي لفتح التطبيق */
      }
    })()
    return () => {
      alive = false
    }
  }, [S, me?.id])

  if (!ev) return null
  return (
    <section className="att-soon" aria-label={t('الاجتماع قرب')}>
      <div className="att-soon-top">
        <b>⏰ {t('الاجتماع قرب')}</b>
        <span className="small"><Cd to={ev.st.ts} k="attendance" pre={t('باقي')} /></span>
      </div>
      <p className="att-soon-t">{ev.title}</p>
      <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
        <span className="small">{t('لسه مسجلتش حضورك')}</span>
        <button type="button" className="btn btn-p btn-sm" onClick={() => onOpen && onOpen('attendance')}>{t('سجّل حضوري')}</button>
      </div>
    </section>
  )
}
