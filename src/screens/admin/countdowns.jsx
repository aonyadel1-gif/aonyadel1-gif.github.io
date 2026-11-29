import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { loadCdCfg } from '../../lib/countdowns.js'
import { CrudTab, Btn, Tag } from './kit.jsx'

const KEYS = [
  ['events', '📅', 'الفعاليات', 'كروت الفعاليات (الرئيسية وصفحة الفعاليات). التاريخ والميعاد من تبويب "الفعاليات" (حقل ⏳ ميعاد البداية).'],
  ['meeting_home', '🗓️', 'الاجتماع القادم (الرئيسية)', 'عداد كبير بالأيام والساعات والدقايق والثواني لأقرب اجتماع. بيتحدد من تبويب "الفعاليات".'],
  ['competitions', '🏆', 'المسابقات', 'باقي على قفل المسابقة، من "آخر موعد" في تبويب إنشاء مسابقة.'],
  ['deadlines', '📋', 'تسليمات التدريب والتاسكات', 'باقي على آخر معاد، من تبويب "التدريب" و"تاسكات الخدام".'],
  ['attendance', '✅', 'نافذة تسجيل الحضور', 'باقي على قفل التسجيل، من تبويب "الحضور والغياب" لما تفتح التسجيل.'],
  ['birthdays', '🎂', 'أعياد الميلاد', 'باقي كام يوم على أقرب عيد ميلاد (بيظهر لو خلال ٣٠ يوم). من تاريخ ميلاد العضو.'],
  ['occasions', '🎄', 'الأعياد والمناسبات', 'المناسبات اللي تضيفها تحت: عيد الميلاد، رأس السنة، رحلات الأسرة.'],
  ['polls', '🗳️', 'التصويت', 'باقي على قفل التصويت، من "يقفل تلقائي" في تبويب التصويت.'],
]

function Cfg() {
  const [cfg, setCfg] = useState(null)
  const [msg, setMsg] = useState('')
  const load = async () => setCfg({ ...(await loadCdCfg(true)) })
  useEffect(() => { load() }, [])
  async function save(key, patch) {
    const cur = cfg[key] || { key, enabled: true, label: '' }
    const row = { key, enabled: cur.enabled !== false, label: cur.label || null, ...patch, updated_at: new Date().toISOString() }
    const { error } = await supabase.from('countdown_cfg').upsert(row)
    setMsg(error ? 'تعذر الحفظ: ' + error.message : 'تم الحفظ ✓')
    if (!error) load()
  }
  async function all(on) {
    for (const [k] of KEYS) await save(k, { enabled: on })
  }
  if (!cfg) return <p className="small muted">جاري التحميل…</p>
  return (
    <div className="stack gap8">
      <div className="card stack gap8" style={{ padding: 14 }}>
        <b>⏳ التحكم في العدادات التنازلية</b>
        <p className="small muted" style={{ margin: 0 }}>شغّل أو أوقف كل عداد لوحده، وغيّر اسمه. التواريخ نفسها بتتعدل من تبويباتها (مكتوب تحت كل عداد). التغيير بيظهر للأعضاء مباشرة.</p>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <Btn onClick={() => all(true)}>تشغيل الكل</Btn>
          <Btn onClick={() => all(false)}>إيقاف الكل</Btn>
          {msg && <span className="small">{msg}</span>}
        </div>
      </div>
      {KEYS.map(([k, em, name, hint]) => {
        const c = cfg[k] || { enabled: true, label: '' }
        const on = c.enabled !== false
        return (
          <div key={k} className="card stack gap8" style={{ padding: 14, opacity: on ? 1 : 0.65 }}>
            <div className="row between" style={{ alignItems: 'center' }}>
              <b>{em} {c.label || name}</b>
              <label className="row gap8 small" style={{ alignItems: 'center' }}>
                <input type="checkbox" checked={on} onChange={(e) => save(k, { enabled: e.target.checked })} /> {on ? 'شغال' : 'متوقف'}
              </label>
            </div>
            <input className="input" placeholder={'الاسم (' + name + ')'} defaultValue={c.label || ''} onBlur={(e) => e.target.value.trim() !== (c.label || '') && save(k, { label: e.target.value.trim() || null })} />
            <p className="small muted" style={{ margin: 0 }}>{hint}</p>
          </div>
        )
      })}
    </div>
  )
}

function Occasions() {
  return (
    <CrudTab
      table="occasions"
      order="target_date"
      asc
      addLabel="مناسبة جديدة"
      emptyText="لا توجد مناسبات. أضف عيد أو رحلة."
      title={(o) => (o.emoji || '🎉') + ' ' + o.title}
      tag={(o) => <>{o.enabled ? <Tag tone="ok">شغال</Tag> : <Tag tone="bad">متوقف</Tag>}{o.yearly && <Tag>كل سنة</Tag>}</>}
      sub={(o) => [o.target_date, o.target_time].filter(Boolean).join(' • ')}
      fields={[
        { name: 'title', label: 'اسم المناسبة', required: true, ph: 'عيد الميلاد المجيد' },
        { name: 'emoji', label: 'إيموجي', ph: '🎄', def: '🎉' },
        { name: 'target_date', label: 'التاريخ', type: 'date', required: true },
        { name: 'target_time', label: 'الساعة (اختياري)', type: 'time', hint: 'من غير ساعة العداد بيعد لبداية اليوم.' },
        { name: 'yearly', label: 'التكرار', type: 'checkbox', hint: 'يتكرر كل سنة في نفس اليوم (للأعياد)' },
        { name: 'enabled', label: 'الظهور', type: 'checkbox', hint: 'يظهر العداد في الرئيسية', def: true },
      ]}
      toRow={(v) => ({
        title: v.title.trim(),
        emoji: (v.emoji || '').trim() || '🎉',
        target_date: v.target_date,
        target_time: (v.target_time || '').trim() || null,
        yearly: !!v.yearly,
        enabled: v.enabled !== false,
      })}
    />
  )
}

export function CountdownsTab() {
  return (
    <div className="stack gap12">
      <Cfg />
      <b>🎄 الأعياد والمناسبات</b>
      <Occasions />
    </div>
  )
}
