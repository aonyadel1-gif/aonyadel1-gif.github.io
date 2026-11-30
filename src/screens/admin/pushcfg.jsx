import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { FormDialog, Item, Btn, Tag, ask, cairoDay, upImg, pubUrl } from './kit.jsx'

const VARS = [['{verse}', 'نص آية اليوم'], ['{ref}', 'مرجع الآية'], ['{story}', 'عنوان قصة اليوم'], ['{story_ref}', 'مرجع القصة'], ['{summary}', 'ملخص القصة'], ['{lesson}', 'درس القصة'], ['{question}', 'تنبيه سؤال اليوم (لو فيه)'], ['{events}', 'فعاليات النهارده (لو فيه)']]
const EXTRA = { library: [['{item}', 'اسم الملف الجديد'], ['{section}', 'اسم القسم']], birthday: [['{name}', 'الاسم الأول']] }
const cut = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t)

function Preview({ title, body, image }) {
  return (
    <div style={{ background: '#e9e6df', borderRadius: 18, padding: 10 }}>
      <div style={{ background: '#fff', borderRadius: 16, padding: 12, boxShadow: '0 1px 4px #0002', direction: 'rtl' }}>
        <div className="row gap8" style={{ alignItems: 'center', marginBottom: 6 }}>
          <img src="./logo-192.png" alt="" width="20" height="20" style={{ borderRadius: 10 }} />
          <span className="small muted">أسرة آڤا مينا · الآن</span>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ flex: 1 }}>
            <b style={{ fontSize: 15 }}>{title || '—'}</b>
            <div className="small" style={{ whiteSpace: 'pre-line', marginTop: 2 }}>{cut(body || '', 220)}</div>
          </div>
          <img src="./logo-192.png" alt="" width="44" height="44" style={{ borderRadius: 8 }} />
        </div>
        {image && <img src={image} alt="" style={{ width: '100%', borderRadius: 10, marginTop: 8, maxHeight: 140, objectFit: 'cover' }} />}
      </div>
    </div>
  )
}

export function PushCfgTab() {
  const [cfgs, setCfgs] = useState([])
  const [days, setDays] = useState([])
  const [vars, setVars] = useState({})
  const [dlg, setDlg] = useState(null)
  const [ddlg, setDdlg] = useState(null)
  const load = useCallback(async () => {
    const a = await supabase.from('push_cfg').select('*').order('key')
    const b = await supabase.from('push_days').select('*').gte('day', cairoDay()).order('day')
    setCfgs(a.data || []); setDays(b.data || [])
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    (async () => {
      const v = await supabase.rpc('verse_of_day'); const s = await supabase.rpc('story_of_day')
      const vr = v.data && v.data[0]; const st = s.data && s.data[0]
      setVars({ verse: String(vr?.text || '').replace(/\s*\n\s*/g, ' '), ref: vr?.ref || '', story: st?.title || '', story_ref: st?.ref || '', summary: st?.summary || '', lesson: st?.lesson || '', question: '❓ سؤال اليوم متاح، ادخل جاوب!', events: '📅 فعالية النهارده — 18:00', item: 'اسم الملف', section: 'القسم', name: 'مينا' })
    })()
  }, [])
  const fill = (t) => String(t || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  const patch = async (key, p) => { const r = await supabase.from('push_cfg').update({ ...p, updated_at: new Date().toISOString() }).eq('key', key); if (r.error) window.alert(r.error.message); load() }
  const on = (c) => (c.enabled === null || c.enabled === undefined ? c.key !== 'story' : c.enabled)
  const fields = (c) => [
    ...(c.key === 'library' ? [] : [{ name: 'send_time', label: 'ميعاد الإرسال كل يوم (بتوقيت القاهرة)', type: 'time', hint: 'بيتبعت في الميعاد ده (بدقة حوالي 5 دقايق). لو اخترت ميعاد عدّى النهارده بيتبعت بكرة.' }]),
    { name: 'mode', label: 'الوضع', type: 'select', options: [['auto', 'يتغير كل يوم (من القالب)'], ['fixed', 'ثابت (نفس النص كل يوم)']] },
    { name: 'title_tpl', label: 'عنوان القالب (بيتغير كل يوم)', hint: 'تقدر تكتب {ref} {story} وغيرها' },
    { name: 'body_tpl', label: 'نص القالب (بيتغير كل يوم)', type: 'textarea', hint: 'متغيرات: ' + [...VARS, ...(EXTRA[c.key] || [])].map((x) => x[0]).join(' ') },
    { name: 'fixed_title', label: 'العنوان الثابت' },
    { name: 'fixed_body', label: 'النص الثابت', type: 'textarea' },
    { name: 'image', label: 'صورة كبيرة تحت الإشعار (اختياري)', type: 'image' },
    { name: 'badge', label: 'الرقم على أيقونة التطبيق', type: 'number' },
  ]
  return (
    <div className="stack gap12">
      <div className="card stack gap8" style={{ padding: 14 }}>
        <b>🔔 التحكم في الإشعارات</b>
        <span className="small muted">لكل إشعار: تشغيل/إيقاف، قالب بيتغير كل يوم أو نص ثابت، صورة، ونص خاص بيوم معين. ميعاد كل إشعار يومي بتحدده انت (بتوقيت القاهرة) من «تعديل النص والشكل». إشعار المكتبة بيتبعت أول ما يتضاف ملف.</span>
        <span className="small muted">شكل الإشعار: لوجو الأسرة كأيقونة، وعلامة صليب صغيرة في شريط الحالة، وبيظهر رقم أو نقطة على أيقونة التطبيق (لو الموبايل بيدعم).</span>
      </div>
      {cfgs.map((c) => {
        const fixed = c.mode === 'fixed'
        const t = fill(fixed ? c.fixed_title : c.title_tpl); const b = fill(fixed ? c.fixed_body : c.body_tpl)
        const ds = days.filter((d) => d.key === c.key)
        return (
          <Item key={c.key} title={c.label} tag={<Tag>{on(c) ? 'شغال' : 'متوقف'}</Tag>} sub={(fixed ? 'ثابت' : 'بيتغير كل يوم') + (c.key === 'library' ? '' : ' · الساعة ' + (c.send_time || '10:00'))}
            actions={<>
              <Btn onClick={() => patch(c.key, { enabled: !on(c) })}>{on(c) ? 'إيقاف' : 'تشغيل'}</Btn>
              <Btn onClick={() => setDlg(c)}>تعديل النص والشكل</Btn>
              <Btn onClick={() => setDdlg({ key: c.key, day: cairoDay() })}>نص ليوم معين</Btn>
            </>}>
            <div className="stack gap8">
              <Preview title={t} body={b} image={c.image_url ? pubUrl(c.image_url) : ''} />
              {ds.map((d) => (
                <div key={d.day + d.key} className="small row between">
                  <span>📅 {d.day}: {d.title || ''} {d.body ? '· ' + cut(d.body, 40) : ''}</span>
                  <span className="row gap8"><Btn onClick={() => setDdlg(d)}>تعديل</Btn><Btn kind="s" onClick={async () => { if (await ask('مسح نص هذا اليوم؟')) { await supabase.from('push_days').delete().eq('day', d.day).eq('key', d.key); load() } }}>مسح</Btn></span>
                </div>
              ))}
              {c.image_url && <Btn kind="s" onClick={() => patch(c.key, { image_url: null })}>شيل الصورة</Btn>}
            </div>
          </Item>
        )
      })}
      {dlg && (
        <FormDialog title={'تعديل: ' + dlg.label} fields={fields(dlg)} initial={dlg} onClose={() => setDlg(null)}
          onSave={async (v) => {
            const p = { mode: v.mode || 'auto', title_tpl: v.title_tpl, body_tpl: v.body_tpl, fixed_title: v.fixed_title, fixed_body: v.fixed_body, ...(dlg.key === 'library' ? {} : { send_time: /^\d{2}:\d{2}/.test(v.send_time || '') ? v.send_time.slice(0, 5) : '10:00' }), badge: Math.max(1, parseInt(v.badge, 10) || 1) }
            if (v.image__file) p.image_url = await upImg(v.image__file, 'push')
            await patch(dlg.key, p); setDlg(null)
          }} />
      )}
      {ddlg && (
        <FormDialog title="نص إشعار ليوم معين" initial={ddlg} onClose={() => setDdlg(null)}
          fields={[{ name: 'day', label: 'التاريخ', type: 'date', required: true }, { name: 'title', label: 'العنوان' }, { name: 'body', label: 'النص', type: 'textarea' }]}
          onSave={async (v) => {
            const r = await supabase.from('push_days').upsert({ day: v.day, key: ddlg.key, title: v.title || null, body: v.body || null }, { onConflict: 'day,key' })
            if (r.error) throw r.error
            setDdlg(null); load()
          }} />
      )}
    </div>
  )
}
