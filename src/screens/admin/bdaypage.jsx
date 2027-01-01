// صفحة «عيد الميلاد» الموحّدة في لوحة الأمين
// ==========================================
// صفحة واحدة فيها ٤ أقسام: النهارده / التهاني / البوسترات / الإعدادات.
// مفيش وظيفة اتكتبت من أول وجديد: كل قسم بيعيد استخدام نفس المكوّن اللي كان في تبويب قديم،
// فالسلوك والصلاحيات والبيانات زي ما هي بالظبط.
import { useEffect, useState } from 'react'
import { useStore } from '../../lib/store.jsx'
import { supabase, isConfigured } from '../../lib/supabase.js'
import { BdayTab } from './bday.jsx'
import { BirthdayPostersTab } from './tabs3.jsx'
import { MembersProvider, BirthdaysList } from './members.jsx'
import { Btn } from './kit.jsx'
import { PREP_KEY, PREP_DEF, hm12, prepTime, prepReady, saveSetting } from '../../lib/bday.js'

const SEC = [
  ['today', '🎯', 'النهارده'],
  ['wishes', '💌', 'التهاني'],
  ['posters', '🖼️', 'البوسترات'],
  ['settings', '⚙️', 'الإعدادات'],
]

// إعدادات أعياد الميلاد: وقت التجهيز، النص الافتراضي، إظهار القسم في الرئيسية، وحالة إشعار العيد
function BdaySettings({ go }) {
  const { S } = useStore()
  const [time, setTime] = useState(() => prepTime(S))
  const [msg, setMsg] = useState(() => String(S?.bday_msg_default || ''))
  const [hide, setHide] = useState(S?.hide_bday === '1')
  const [push, setPush] = useState(null)
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!isConfigured || !supabase) return
    let alive = true
    supabase.from('push_cfg').select('auto,send_time,title').eq('key', 'birthday').maybeSingle()
      .then(({ data }) => { if (alive) setPush(data || null) }, () => {})
    return () => { alive = false }
  }, [])

  const save = async (key, value, label) => {
    setBusy(key)
    setNote('')
    const ok = await saveSetting(key, value)
    setBusy('')
    setNote(ok ? `${label} اتحفظ` : 'مقدرتش أحفظ — جرّب تاني')
  }

  return (
    <div className="stack gap12">
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>⏰ وقت تجهيز القايمة اليومية</b>
        <p className="small muted" style={{ margin: 0 }}>كل يوم في الوقت ده التطبيق بيجهّز قايمة اللي عيد ميلادهم النهارده، وبيظهر كارت للأمين في الرئيسية.</p>
        <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <input className="input" type="time" dir="ltr" value={time} onChange={(e) => setTime(e.target.value || PREP_DEF)} style={{ maxWidth: 140 }} aria-label="وقت التجهيز" />
          <Btn kind="p" disabled={busy === PREP_KEY} onClick={() => save(PREP_KEY, time, 'الوقت')}>حفظ الوقت</Btn>
          <span className="small muted">{prepReady({ [PREP_KEY]: time }) ? `✅ قايمة النهارده جاهزة (${hm12(time)})` : `⏳ هتتجهّز الساعة ${hm12(time)}`}</span>
        </div>
      </section>

      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>✍️ نص الرسالة الافتراضي</b>
        <p className="small muted" style={{ margin: 0 }}>بيتكتب في خانة الرسالة أوتوماتيك في قسم «النهارده». لو سبتها فاضية، التطبيق بيستخدم نصه الجاهز. اكتب <code>{'{name}'}</code> أو <code>{'{الاسم}'}</code> مكان الاسم.</p>
        <textarea className="input" rows={3} dir="auto" style={{ height: 'auto', padding: 12 }} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="كل سنة وإنت طيب يا {name} 🎂" />
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <Btn kind="p" disabled={busy === 'bday_msg_default'} onClick={() => save('bday_msg_default', msg.trim(), 'النص')}>حفظ النص</Btn>
          <Btn disabled={busy === 'bday_msg_default'} onClick={() => { setMsg(''); save('bday_msg_default', '', 'النص') }}>رجّعه فاضي</Btn>
        </div>
      </section>

      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>🏠 قسم الأعياد في الصفحة الرئيسية</b>
        <p className="small muted" style={{ margin: 0 }}>لو مقفول، كارت «عيد ميلادك النهارده» وقسم «بوسترات الأعياد» مش بيظهروا للأعضاء في الرئيسية.</p>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <Btn kind={hide ? undefined : 'p'} disabled={busy === 'hide_bday'} onClick={() => { setHide(false); save('hide_bday', '0', 'الإظهار') }}>ظاهر للأعضاء</Btn>
          <Btn kind={hide ? 'p' : undefined} disabled={busy === 'hide_bday'} onClick={() => { setHide(true); save('hide_bday', '1', 'الإخفاء') }}>مخفي</Btn>
        </div>
      </section>

      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>🔔 إشعار عيد الميلاد</b>
        {push ? (
          <p className="small muted" style={{ margin: 0 }}>
            {String(push.auto) === '1' ? `شغّال تلقائي الساعة ${push.send_time || '—'}` : 'متوقف (الإرسال بإيد الأمين من قسم «النهارده»)'}
          </p>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>إعدادات الإشعار محفوظة في تبويب «الإشعارات».</p>
        )}
        <p className="small muted" style={{ margin: 0 }}>التشغيل والميعاد وقالب النص بيتحكموا من تبويب «الإشعارات» — نفس المحرّك، ومفيش نسخة تانية هنا عشان ما يحصلش تعارض.</p>
        {go && <Btn onClick={() => go('pnc')}>افتح إعدادات الإشعارات</Btn>}
      </section>

      {note && <p className="small" role="status" style={{ margin: 0 }}>{note}</p>}
    </div>
  )
}

export function BdayPage({ go, initial = 'today' }) {
  const [sec, setSec] = useState(initial)
  return (
    <div className="stack gap12">
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        {SEC.map(([k, em, label]) => (
          <button key={k} type="button" className={`chip ${sec === k ? 'on' : ''}`} aria-pressed={sec === k} onClick={() => setSec(k)}>
            <span aria-hidden="true">{em}</span> {label}
          </button>
        ))}
      </div>
      {sec === 'today' && (
        <>
          <BdayTab only={['send', 'log', 'msg']} hidePrep />
          <section className="card stack gap8" style={{ padding: 14 }}>
            <b>📅 كل الأعياد الجاية</b>
            <p className="small muted" style={{ margin: 0 }}>كل الأعضاء اللي ليهم تاريخ ميلاد، مرتبين الأقرب أولاً — العمر وزرار تهنئة واتساب لكل واحد.</p>
            <MembersProvider><BirthdaysList /></MembersProvider>
          </section>
        </>
      )}
      {sec === 'wishes' && <BdayTab only={['wish']} />}
      {sec === 'posters' && <MembersProvider><BirthdayPostersTab noWishes /></MembersProvider>}
      {sec === 'settings' && <BdaySettings go={go} />}
    </div>
  )
}
