// لوحة الإشعارات: نسبة الفتح، اسم العضو في الإشعار، والتذكير بعد ساعة.
// الأرقام بتتقرا من دالة push_open_stats، والإعدادات بتتحفظ في site_settings زي باقي
// إعدادات الموقع. مفيش أي جدول جديد، ومفيش أي تغيير في نصوص الإشعارات الموجودة.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Tag } from './kit.jsx'

const KIND = { daily: 'آية اليوم', verse: 'آية اليوم', events: 'الفعاليات', event: 'فعالية', birthday: 'عيد ميلاد', library: 'المكتبة', manual: 'رسالة', remind: 'تذكير' }
const KEYS = ['push_name_on', 'push_remind_on', 'push_remind_mins', 'push_remind_title', 'push_remind_body']
const DEF = {
  push_name_on: '1',
  push_remind_on: '0',
  push_remind_mins: '60',
  push_remind_title: 'يا {name}، لسه ما قريتش آية النهاردة 🌿',
  push_remind_body: 'آية النهاردة مستنياك — دقيقة واحدة وتخلصها. اضغط تفتحها.',
}
const pct = (o, s) => (s ? Math.round((o / s) * 100) : 0)
const n = (x) => Number(x || 0).toLocaleString('ar-EG')
const dayAr = (d) => {
  const t = new Date(String(d) + 'T12:00:00')
  return Number.isNaN(t.getTime()) ? String(d || '') : t.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })
}

const Bar = ({ v }) => (
  <div style={{ height: 8, borderRadius: 4, background: 'var(--line)', overflow: 'hidden', flex: 1 }}>
    <div style={{ width: Math.max(0, Math.min(100, v)) + '%', height: '100%', background: 'var(--gold)' }} />
  </div>
)

// كام واحد فتح كل إشعار، ونسبة الفتح يوم بيوم
export function OpenStats() {
  const [d, setD] = useState(null)
  const [miss, setMiss] = useState(false)
  const [busy, setBusy] = useState(true)
  const load = useCallback(async () => {
    setBusy(true)
    const r = await supabase.rpc('push_open_stats', { p_days: 14 })
    setBusy(false)
    if (r.error) {
      setMiss(true)
      setD(null)
      return
    }
    setMiss(false)
    setD(r.data || null)
  }, [])
  useEffect(() => { load() }, [load])
  const t = d?.totals || { sent: 0, opened: 0 }
  const daily = (d?.daily || []).slice(-8)
  const rows = d?.rows || []
  return (
    <div className="card stack gap8" style={{ padding: 14 }}>
      <div className="row between" style={{ alignItems: 'center' }}>
        <b>📊 نسبة الفتح</b>
        <Btn onClick={load}>{busy ? '…' : 'تحديث'}</Btn>
      </div>
      {miss ? (
        <span className="small muted">
          الأرقام محتاجة لصقة SQL مرة واحدة (<code>docs/sql/2026-12-27-push-name-open-remind.sql</code>). لحد ما تتشغّل، كل حاجة تانية في الشاشة دي شغالة عادي.
        </span>
      ) : (
        <>
          <div className="row between small">
            <b>آخر ١٤ يوم: {pct(t.opened, t.sent)}% فتحوا</b>
            <span className="muted">{n(t.opened)} من {n(t.sent)} إشعار</span>
          </div>
          <Bar v={pct(t.opened, t.sent)} />
          {!daily.length && <span className="small muted">لسه مفيش إشعارات اتبعتت في المدة دي.</span>}
          {daily.map((x) => (
            <div key={x.day} className="row gap8 small" style={{ alignItems: 'center' }}>
              <span style={{ minWidth: 62 }}>{dayAr(x.day)}</span>
              <Bar v={pct(x.opened, x.sent)} />
              <span style={{ minWidth: 64, textAlign: 'left' }} className="muted">{n(x.opened)}/{n(x.sent)}</span>
            </div>
          ))}
          {!!rows.length && (
            <>
              <div className="small muted" style={{ marginTop: 6 }}>آخر الإشعارات — النسبة بتوريك أي نص الناس بتفتحه فعلًا</div>
              {rows.slice(0, 12).map((r) => (
                <div key={r.ref} className="stack gap8" style={{ padding: '6px 0', borderTop: '1px dashed var(--line)' }}>
                  <div className="row between small" style={{ alignItems: 'baseline', gap: 8 }}>
                    <b style={{ overflowWrap: 'anywhere' }}>{r.title || '—'}</b>
                    <span className="muted" style={{ whiteSpace: 'nowrap' }}>{pct(r.opened, r.sent)}%</span>
                  </div>
                  <div className="row gap8" style={{ alignItems: 'center' }}>
                    <Tag>{KIND[r.kind] || r.kind || 'إشعار'}</Tag>
                    <Bar v={pct(r.opened, r.sent)} />
                    <span className="small muted" style={{ whiteSpace: 'nowrap' }}>{n(r.opened)}/{n(r.sent)}</span>
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  )
}

// اسم العضو في الإشعار + التذكير التاني لو ما فتحش
export function PushExtras() {
  const [v, setV] = useState(null)
  const [tt, setTt] = useState('')
  const [bb, setBb] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    (async () => {
      const r = await supabase.from('site_settings').select('key,value').in('key', KEYS)
      const o = { ...DEF }
      ;(r.data || []).forEach((x) => {
        if (x.value !== null && x.value !== undefined && String(x.value) !== '') o[x.key] = String(x.value)
      })
      setV(o)
      setTt(o.push_remind_title)
      setBb(o.push_remind_body)
    })()
  }, [])
  const save = async (patch) => {
    if (!v) return
    const next = { ...v, ...patch }
    setV(next)
    setBusy(true)
    setMsg('')
    const r = await supabase.from('site_settings').upsert(Object.entries(next).map(([key, value]) => ({ key, value: String(value) })), { onConflict: 'key' })
    setBusy(false)
    setMsg(r.error ? 'ماتحفظش: ' + r.error.message : 'اتحفظ ✓')
  }
  if (!v) return null
  const nameOn = v.push_name_on !== '0'
  const remOn = v.push_remind_on === '1'
  return (
    <div className="card stack gap8" style={{ padding: 14 }}>
      <b>✍️ اسم العضو والتذكير</b>
      <div className="row between small" style={{ alignItems: 'center', gap: 8 }}>
        <span style={{ flex: 1 }}>اسم العضو في الإشعار — «يا عوني، آية النهاردة…» بدل السطر العام</span>
        <Btn kind={nameOn ? 'p' : undefined} disabled={busy} onClick={() => save({ push_name_on: nameOn ? '0' : '1' })}>{nameOn ? 'شغال' : 'متوقف'}</Btn>
      </div>
      <span className="small muted">بيتحط الاسم الأول بس. لو حبيت تكتبه في مكان معين في القالب اكتب <code dir="ltr" style={{ display: 'inline-block' }}>{'{name}'}</code> وهيتحوّل لاسم صاحبه.</span>
      <div style={{ borderTop: '1px dashed var(--line)', margin: '6px 0' }} />
      <div className="row between small" style={{ alignItems: 'center', gap: 8 }}>
        <span style={{ flex: 1 }}>تذكير تاني لو العضو ما فتحش الإشعار — بنص مختلف</span>
        <Btn kind={remOn ? 'p' : undefined} disabled={busy} onClick={() => save({ push_remind_on: remOn ? '0' : '1' })}>{remOn ? 'شغال' : 'متوقف'}</Btn>
      </div>
      <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="small">يبعت التذكير بعد</span>
        <select className="input" style={{ width: 'auto', height: 40 }} value={v.push_remind_mins} disabled={busy} onChange={(e) => save({ push_remind_mins: e.target.value })}>
          {[30, 45, 60, 90, 120].map((m) => <option key={m} value={String(m)}>{m} دقيقة</option>)}
        </select>
        <span className="small muted">لو لسه ما فتحوش (بيتأخر لحد ١٠ دقايق كمان)</span>
      </div>
      <input className="input" value={tt} disabled={busy} onChange={(e) => setTt(e.target.value)} placeholder="عنوان التذكير" />
      <textarea className="input" rows={2} style={{ height: 'auto', padding: 12 }} value={bb} disabled={busy} onChange={(e) => setBb(e.target.value)} placeholder="نص التذكير" />
      <span className="small muted">تقدر تستخدم <code dir="ltr" style={{ display: 'inline-block' }}>{'{name}'}</code> في العنوان والنص. التذكير بيتبعت للإشعارات التلقائية بس (آية اليوم، الفعاليات، المكتبة) — مش للرسائل اليدوية.</span>
      <div className="row gap8">
        <Btn kind="p" disabled={busy} onClick={() => save({ push_remind_title: tt, push_remind_body: bb })}>حفظ نص التذكير</Btn>
        {msg && <span className="small">{msg}</span>}
      </div>
    </div>
  )
}
