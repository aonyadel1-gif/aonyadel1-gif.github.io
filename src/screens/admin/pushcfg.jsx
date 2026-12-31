import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { FormDialog, Modal, Btn, Tag, Toggle, ask, cairoDay, upImg, pubUrl } from './kit.jsx'
import { saveManualNotifications } from '../../lib/notif.js'
import { OpenStats, PushExtras } from './pushExtra.jsx'
import { sendPushBatched } from '../../lib/push.js'
import { birthdayPushTitle, birthdayPushBody, isGirl } from '../../lib/wording.js'

const VARS = [['{name}', 'اسم العضو الأول'], ['{verse}', 'نص آية اليوم'], ['{ref}', 'مرجع الآية'], ['{story}', 'عنوان قصة اليوم'], ['{story_ref}', 'مرجع القصة'], ['{summary}', 'ملخص القصة'], ['{lesson}', 'درس القصة'], ['{question}', 'تنبيه سؤال اليوم (لو فيه)'], ['{events}', 'فعاليات النهارده (لو فيه)']]
const EXTRA = { library: [['{item}', 'اسم الملف الجديد'], ['{section}', 'اسم القسم']], birthday: [['{name}', 'الاسم الأول']] }
const ORDER = ['daily', 'events', 'birthday', 'library']
const NOTIME = ['library', 'birthday', 'events']
const WEEK = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت']
const ICON = { daily: '📖', events: '📅', birthday: '🎂', library: '📚' }

// التذكير التاني: إعداداته في site_settings زي ما هي، والتحكم فيه بقى من الشاشة دي
const REMK = ['push_remind_on', 'push_remind_mins', 'push_remind_title', 'push_remind_body']
const REMDEF = {
  push_remind_on: '0',
  push_remind_mins: '60',
  push_remind_title: 'يا {name}، لسه ما قريتش آية النهاردة 🌿',
  push_remind_body: 'آية النهاردة مستنياك — دقيقة واحدة وتخلصها. اضغط تفتحها.',
}
const REM_MINS = [30, 45, 60, 90, 120]

// 10:00 → 10:00 ص
const hhmm = (t) => {
  const [h, m] = String(t || '10:00').slice(0, 5).split(':')
  const H = Number(h) || 0
  return `${H % 12 === 0 ? 12 : H % 12}:${String(Number(m) || 0).padStart(2, '0')} ${H < 12 ? 'ص' : 'م'}`
}

function ManualSend({ onClose }) {
  const [ms, setMs] = useState([])
  const [dev, setDev] = useState({})
  const [sel, setSel] = useState({})
  const [q, setQ] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState('')
  useEffect(() => {
    (async () => {
      const a = await supabase.from('members').select('id,full_name,birth_date,gender').eq('status', 'accepted').order('full_name').limit(2000)
      const b = await supabase.from('push_subscriptions').select('member_id').limit(5000)
      const d = {}; (b.data || []).forEach((x) => { if (x.member_id) d[x.member_id] = (d[x.member_id] || 0) + 1 })
      setMs(a.data || []); setDev(d)
    })()
  }, [])
  const md = cairoDay().slice(5)
  const todays = ms.filter((m) => String(m.birth_date || '').slice(5, 10) === md)
  const shown = ms.filter((m) => !q.trim() || (m.full_name || '').includes(q.trim()))
  const ids = Object.keys(sel).filter((k) => sel[k])
  const withDev = ids.filter((k) => dev[k]).length
  const send = async () => {
    if (!ids.length) return
    if (!(await ask(`إرسال التهنئة لـ ${ids.length} شخص (${withDev} منهم عنده التطبيق ومفعّل الإشعارات)؟`))) return
    setBusy(true); setRes('')
    const one = (id) => (ms.find((m) => m.id === id) || {})
    const ttl = (id) => title.trim() || birthdayPushTitle(one(id))
    const bdy = (id) => body.trim() || birthdayPushBody(one(id))
    // على دفعات صغيرة عشان مايتقطعش بمهلة الـ15 ثانية.
    // بنقسم ولد/بنت عشان النص الافتراضي يطلع بصيغة كل واحد فيهم.
    const girls = ids.filter((id) => isGirl(one(id)))
    const boys = ids.filter((id) => !isGirl(one(id)))
    const send = (list) => (list.length
      ? sendPushBatched(list, { title: title.trim() || birthdayPushTitle(one(list[0])), body: body.trim() || birthdayPushBody(one(list[0])), hasDevice: (id) => !!dev[id] })
      : Promise.resolve({ ok: 0, sent: 0, skipped: 0, failed: [] }))
    const r1 = await send(boys)
    const r2 = await send(girls)
    const r = {
      ok: (r1.ok || 0) + (r2.ok || 0),
      sent: (r1.sent || 0) + (r2.sent || 0),
      skipped: (r1.skipped || 0) + (r2.skipped || 0),
      failed: [...(r1.failed || []), ...(r2.failed || [])],
    }
    // نفس التهنئة بتتحفظ في صندوق إشعارات كل عضو اتبعتله (لو الإرسال للموبايل فشل، الصندوق بيفضل شغال)
    for (const id of ids) await saveManualNotifications({ memberIds: [id], title: ttl(id), body: bdy(id), go: 'birthdays' })
    setBusy(false)
    setRes(`اتحفظ في صندوق ${ids.length} عضو ✓ · ${r.ok ? `اتبعت لـ ${r.ok} عضو عنده جهاز (${r.sent} جهاز)` : 'مفيش جهاز مفعّل'}` + (r.skipped ? ` · ${r.skipped} مالوش جهاز` : '') + (r.failed.length ? ` · فشل ${r.failed.length}` : ''))
  }
  return (
    <Modal title="إرسال تهنئة يدوي" onClose={onClose}>
      <div className="stack gap8">
        <span className="small muted">اختار الناس اللي توصلهم التهنئة وابعتها بنفسك. اللي ما عندوش التطبيق أو الإشعارات مقفولة مش هيوصله حاجة.</span>
        <div className="row gap8">
          <Btn onClick={() => setSel(Object.fromEntries(todays.map((m) => [m.id, true])))}>اللي عيد ميلادهم النهارده ({todays.length})</Btn>
          <Btn onClick={() => setSel({})}>مسح الاختيار</Btn>
        </div>
        <input className="input" placeholder="ابحث بالاسم" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="stack gap8" style={{ maxHeight: 260, overflowY: 'auto' }}>
          {shown.slice(0, 80).map((m) => (
            <label key={m.id} className="row gap8 small" style={{ alignItems: 'center', fontWeight: 600 }}>
              <input type="checkbox" checked={!!sel[m.id]} onChange={(e) => setSel((p) => ({ ...p, [m.id]: e.target.checked }))} />
              {m.full_name} {dev[m.id] ? '📱' : ''}
            </label>
          ))}
          {shown.length > 80 && <span className="small muted">ابحث لتضييق القائمة ({shown.length} اسم)</span>}
        </div>
        <input className="input" placeholder="عنوان (اختياري، {name} = الاسم الأول)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="input" rows={2} style={{ height: 'auto', padding: 12 }} placeholder="نص (اختياري، لو فاضي بياخد نص القالب)" value={body} onChange={(e) => setBody(e.target.value)} />
        <Btn kind="p" disabled={busy || !ids.length} onClick={send}>{busy ? 'جاري الإرسال…' : `إرسال لـ ${ids.length} (${withDev} عنده التطبيق)`}</Btn>
        {res && <span className="small">{res}</span>}
      </div>
    </Modal>
  )
}

// تجربة الإشعار على الجهاز اللي فاتح منه بس (مش بتتبعت لحد تاني)، والنتيجة بتتقال بالتفصيل.
// cfg = مفتاح نوع من push_cfg (السيرفر بيجيب القالب ويحط اسم العضو)، أو title/body صريحين.
async function testPush({ cfg, title, body }) {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return window.alert('الجهاز أو المتصفح ده مش بيدعم الإشعارات. افتح التطبيق من الموبايل بعد تثبيته.')
    if (Notification.permission === 'denied') return window.alert('إذن الإشعارات مقفول لهذا التطبيق من إعدادات الموبايل. افتح إعدادات الموقع/التطبيق واسمح بالإشعارات.')
    if (Notification.permission !== 'granted') return window.alert('الإشعارات لسه مش مفعّلة على الجهاز ده. افتح حسابي واضغط "فعّل الإشعارات اليومية" وبعدين جرّب.')
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    if (!sub) return window.alert('الجهاز ده مش مشترك في الإشعارات. افتح حسابي واضغط "فعّل الإشعارات اليومية" وبعدين جرّب.')
    const payload = { mode: 'manual', key: 'test', endpoint: sub.endpoint }
    if (cfg) payload.cfg = cfg
    if (title) payload.title = title
    if (body) payload.body = body
    const r = await supabase.functions.invoke('daily-push', { body: payload })
    if (r.error) return window.alert('التجربة ماتبعتش: ' + r.error.message)
    const d = r.data || {}
    if (d.delivered) return window.alert('✓ السيرفر بعت الإشعار لجهازك وخدمة جوجل استلمته (كود ' + (d.status || 201) + '). لو ما ظهرش على الموبايل خلال ثواني، المشكلة في إعدادات الموبايل (توفير الطاقة، أو إشعارات التطبيق مقفولة، أو وضع عدم الإزعاج).')
    const why = { device_not_registered: 'الجهاز ده مش مسجّل في السيرفر. اقفل الإشعارات وافتحها من حسابي عشان يتسجّل من جديد.', subscription_expired: 'اشتراك الجهاز انتهى (جوجل رفضته) واتمسح. افتح حسابي واضغط "فعّل الإشعارات اليومية" تاني.', no_endpoint: 'مش لاقي اشتراك الجهاز.', empty_payload: 'نص الإشعار فاضي، اكتب له نص.', push_error: 'جوجل رفضت الإرسال (كود ' + (d.code || '؟') + '): ' + (d.detail || '') }
    window.alert('✗ ماوصلش: ' + (why[d.reason] || d.reason || 'سبب غير معروف'))
  } catch (e) { window.alert('تعذرت التجربة: ' + (e?.message || e)) }
}
const testOnMe = (key) => testPush({ cfg: key })

const cut = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t)

// معاينة الشكل الجديد: نفس كارت صندوق الإشعارات اللي العضو هيشوفه
const PK = {
  daily: ['📖', 'آية اليوم', '#e6c98d'],
  verse: ['📖', 'آية اليوم', '#e6c98d'],
  event: ['📅', 'فعالية', '#9fb2ff'],
  birthday: ['🎂', 'عيد ميلاد', '#ffaec6'],
  library: ['📚', 'المكتبة', '#8fd9b8'],
}

function Preview({ title, body, image, kind = 'daily' }) {
  const [emo, lab, col] = PK[kind] || ['🔔', 'إشعار', '#e6c98d']
  return (
    <div className="stack gap8">
      <span className="small muted">ده شكل الإشعار في صندوق الإشعارات جوه التطبيق (على الوضع الليلي/نيو القاهرة؛ الفاتح نفس الشكل بألوان فاتحة)</span>
      <div style={{ background: '#0b0f18', borderRadius: 22, padding: 12 }}>
        <div style={{ display: 'flex', gap: 12, padding: '13px 14px', borderRadius: 20, background: 'linear-gradient(160deg, rgba(255,255,255,.065), rgba(255,255,255,.018))', border: '1px solid rgba(255,255,255,.1)', direction: 'rtl', color: '#f3efe4' }}>
          <span style={{ width: 40, height: 40, borderRadius: 13, display: 'grid', placeItems: 'center', fontSize: 18, flex: 'none', background: 'rgba(255,255,255,.07)', color: col }}>{emo}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '.4px', color: col }}>{lab}</span>
              <span style={{ fontSize: 10, color: '#8b93a3' }}>الآن</span>
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 600, lineHeight: 1.45, marginTop: 4 }}>{title || '—'}</div>
            <div style={{ fontSize: 11.5, lineHeight: 1.6, color: '#98a0ae', marginTop: 2, whiteSpace: 'pre-line' }}>{cut(body || '', 220)}</div>
            <span style={{ display: 'inline-flex', marginTop: 8, fontSize: 11, fontWeight: 700, padding: '5px 11px', borderRadius: 999, background: 'rgba(255,255,255,.07)', color: '#f3efe4' }}>افتح</span>
          </div>
        </div>
        {image && <img src={image} alt="" style={{ width: '100%', borderRadius: 12, marginTop: 8, maxHeight: 140, objectFit: 'cover' }} />}
      </div>
    </div>
  )
}

// صف نوع إشعار: أيقونة + اسم + حالة + مفتاح تشغيل/إيقاف، وتحته أزراره
function TypeRow({ icon, title, on, sub, onToggle, busy, children }) {
  return (
    <div className="card stack gap8" style={{ padding: 14 }}>
      <div className="row between" style={{ alignItems: 'center', gap: 12 }}>
        <div className="row gap8" style={{ alignItems: 'center', minWidth: 0 }}>
          <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 12, display: 'grid', placeItems: 'center', fontSize: 18, flex: 'none', background: 'var(--gold-soft)' }}>{icon}</span>
          <div style={{ minWidth: 0 }}>
            <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <b style={{ overflowWrap: 'anywhere' }}>{title}</b>
              <Tag tone={on ? 'ok' : undefined}>{on ? 'شغال' : 'متوقف'}</Tag>
            </div>
            {sub && <div className="small muted" style={{ overflowWrap: 'anywhere' }}>{sub}</div>}
          </div>
        </div>
        <Toggle on={on} onChange={onToggle} disabled={busy} label={title} />
      </div>
      {children && <div className="row gap8" style={{ flexWrap: 'wrap' }}>{children}</div>}
    </div>
  )
}

// مين مفعّل الإشعارات: عدد المفعّلين من إجمالي الأعضاء، وقايمة اللي لسه — عشان الأمين يبعتلهم
function NotifStats({ go }) {
  const [ms, setMs] = useState(null)
  const [dev, setDev] = useState({})
  const [show, setShow] = useState(false)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    (async () => {
      const a = await supabase.from('members').select('id,full_name').eq('status', 'accepted').order('full_name').limit(2000)
      const b = await supabase.from('push_subscriptions').select('member_id').limit(5000)
      const d = {}
      ;(b.data || []).forEach((x) => { if (x.member_id) d[x.member_id] = (d[x.member_id] || 0) + 1 })
      setDev(d)
      setMs(a.data || [])
    })()
  }, [])
  if (!ms) return null
  const on = ms.filter((m) => dev[m.id]).length
  const off = ms.filter((m) => !dev[m.id])
  const pct = ms.length ? Math.round((on / ms.length) * 100) : 0
  const copy = async () => {
    try { await navigator.clipboard.writeText(off.map((m) => m.full_name).join('\n')) } catch { /* ignore */ }
    setCopied(true); setTimeout(() => setCopied(false), 1800)
  }
  return (
    <div className="card stack gap8" style={{ padding: 14 }}>
      <b>🔔 مين مفعّل الإشعارات</b>
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <span style={{ fontSize: 26, fontWeight: 800 }}>{on.toLocaleString('ar-EG')} من {ms.length.toLocaleString('ar-EG')}</span>
        <span className="small muted">مفعّلين · <span dir="ltr">{pct}%</span></span>
      </div>
      <div style={{ height: 8, borderRadius: 99, background: 'var(--line, rgba(255,255,255,.1))', overflow: 'hidden' }}>
        <div style={{ width: pct + '%', height: '100%', background: 'var(--gold, #d4af5a)' }} />
      </div>
      <span className="small muted">{off.length ? `${off.length.toLocaleString('ar-EG')} عضو لسه ما فعّلش الإشعارات على فونه.` : 'كل الأعضاء مفعّلين 🎉'}</span>
      <span className="small muted">
        العدّاد ده معناه «فيه اشتراك محفوظ للعضو»، مش إن الجهاز شغال: {' '}
        {Object.values(dev).reduce((a, b) => a + b, 0).toLocaleString('ar-EG')} جهاز على {on.toLocaleString('ar-EG')} عضو.
        عشان تعرف مين فعّلها فعلاً ولسه مش بيوصله، جرّب «اختبر كل الأجهزة» تحت.
      </span>
      {off.length > 0 && (
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <Btn onClick={() => setShow(!show)}>{show ? 'إخفاء القايمة' : 'شوف اللي لسه'}</Btn>
          <Btn onClick={copy}>{copied ? 'اتنسخت ✓' : 'انسخ الأسماء'}</Btn>
          {go && <Btn kind="p" onClick={() => go('bc')}>📣 ابعت لهم رسالة</Btn>}
        </div>
      )}
      {show && off.length > 0 && (
        <div className="stack gap8" style={{ marginTop: 6, maxHeight: 260, overflowY: 'auto' }}>
          {off.map((m) => <span key={m.id} className="small">{m.full_name}</span>)}
        </div>
      )}
    </div>
  )
}

// اختبار كل الأجهزة: بنبعت تجربة قصيرة لكل اشتراك ونسجّل رد خدمة الإشعارات لكل جهاز.
// «حي» = جوجل قبلت الطلب (مش مضمون إن الإشعار ظهر على الشاشة)، «ميت» = جوجل رفضته.
const TEST_WHY = {
  device_not_registered: 'الجهاز مش مسجّل عند السيرفر',
  subscription_expired: 'جوجل رفضت الاشتراك (منتهي)',
  no_endpoint: 'مفيش اشتراك للجهاز',
  empty_payload: 'نص الإشعار فاضي',
  push_error: 'خطأ في الإرسال',
}
const epLabel = (ep) => String(ep || '').replace(/^https?:\/\//, '').slice(-26)

function DeviceTest() {
  const [names, setNames] = useState({})
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState(null)
  const [msg, setMsg] = useState('')

  async function loadBase() {
    const a = await supabase.from('members').select('id,full_name').limit(2000)
    const nm = {}
    ;(a.data || []).forEach((m) => { nm[m.id] = m.full_name })
    setNames(nm)
    const b = await supabase.from('push_subscriptions').select('endpoint,member_id').limit(5000)
    return b.data || []
  }

  async function testAll() {
    setBusy(true); setRes(null); setMsg('')
    const list = await loadBase()
    setProg({ done: 0, total: list.length })
    const out = []
    let i = 0
    const one = async () => {
      while (i < list.length) {
        const row = list[i]
        i += 1
        let d = {}
        try {
          const x = await supabase.functions.invoke('daily-push', { body: { mode: 'manual', key: 'test', cfg: 'daily', endpoint: row.endpoint } })
          d = x.error ? { reason: 'push_error', detail: x.error.message } : (x.data || {})
        } catch (e) {
          d = { reason: 'push_error', detail: (e && e.message) || '' }
        }
        out.push({
          endpoint: row.endpoint,
          member_id: row.member_id || null,
          live: !!d.delivered,
          status: d.status || d.code || null,
          reason: d.reason || '',
          detail: d.detail || '',
        })
        setProg({ done: out.length, total: list.length })
      }
    }
    await Promise.all([one(), one(), one(), one()])
    setProg(null); setBusy(false); setRes(out)
  }

  async function removeDead() {
    const dead = (res || []).filter((x) => !x.live)
    if (!dead.length) return
    if (!(await ask(`أمسح ${dead.length} اشتراك ميت؟ الأجهزة دي هتحتاج تفعّل الإشعارات من جديد.`))) return
    setBusy(true)
    let n = 0
    for (const d of dead) {
      let okDel = false
      try {
        const r = await supabase.rpc('push_unsub', { p_endpoint: d.endpoint })
        okDel = !r.error
      } catch { /* جرّب الحذف المباشر */ }
      if (!okDel) {
        const r2 = await supabase.from('push_subscriptions').delete().eq('endpoint', d.endpoint)
        okDel = !r2.error
      }
      if (okDel) n += 1
    }
    setBusy(false)
    setMsg(`اتمسح ${n} من ${dead.length} اشتراك ميت`)
    setRes((old) => (old || []).filter((x) => x.live))
  }

  const dead = (res || []).filter((x) => !x.live)
  const live = (res || []).filter((x) => x.live)
  const groups = {}
  ;(res || []).forEach((x) => { const k = x.member_id || '_none'; (groups[k] = groups[k] || []).push(x) })
  const keys = Object.keys(groups).sort((a, b) => groups[b].filter((x) => !x.live).length - groups[a].filter((x) => !x.live).length)

  return (
    <div className="card stack gap8" style={{ padding: 14 }}>
      <b>🧪 اختبر كل الأجهزة</b>
      <span className="small muted">
        بيبعت تجربة قصيرة لكل اشتراك محفوظ ويسجّل رد جوجل لكل جهاز. الأجهزة الحية هيظهر عليها إشعار «اختبار الإشعارات» —
        «حي» معناه إن جوجل قبلت الطلب، مش مضمون إن الإشعار ظهر (لو الإشعارات مقفولة من إعدادات الموبايل أو التطبيق في توفير طاقة، الجهاز يبقى حي ومش بيوصله).
      </span>
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        <Btn kind="p" disabled={busy} onClick={testAll}>{busy ? (prog ? `بيختبر ${prog.done} من ${prog.total}…` : 'بيختبر…') : 'اختبر كل الأجهزة'}</Btn>
        {res && dead.length > 0 && <Btn disabled={busy} onClick={removeDead}>امسح الميت ({dead.length})</Btn>}
      </div>
      {msg && <span className="small">{msg}</span>}
      {res && (
        <>
          <div className="row between" style={{ alignItems: 'baseline' }}>
            <span style={{ fontSize: 22, fontWeight: 800 }}>{live.length.toLocaleString('ar-EG')} حي · {dead.length.toLocaleString('ar-EG')} ميت</span>
            <span className="small muted">{res.length.toLocaleString('ar-EG')} جهاز · {keys.length.toLocaleString('ar-EG')} عضو</span>
          </div>
          <div className="stack gap8" style={{ maxHeight: 420, overflowY: 'auto' }}>
            {keys.map((k) => (
              <div key={k} className="stack gap8" style={{ borderTop: '1px dashed var(--line)', paddingTop: 8 }}>
                <div className="row between" style={{ alignItems: 'baseline', gap: 8 }}>
                  <b className="small">{k === '_none' ? 'بدون عضو مربوط' : (names[k] || k)}</b>
                  <span className="small muted">{groups[k].length.toLocaleString('ar-EG')} جهاز</span>
                </div>
                {groups[k].map((x) => (
                  <div key={x.endpoint} className="row between small" style={{ gap: 8, alignItems: 'baseline' }}>
                    <span dir="ltr" style={{ overflowWrap: 'anywhere', opacity: 0.75, fontSize: 11 }}>{epLabel(x.endpoint)}</span>
                    <span style={{ flex: 'none', color: x.live ? 'var(--ok, #1f7a3d)' : 'var(--danger, #b3261e)', fontWeight: 700 }}>
                      {x.live ? 'حي ✓' : 'ميت ✗'}
                      {!x.live && (TEST_WHY[x.reason] || x.reason) ? <span className="muted" style={{ fontWeight: 400 }}> · {TEST_WHY[x.reason] || x.reason}</span> : null}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// شيت التذكير التاني: مفتاح + المدة + النص + معاينة + تجربة على الجهاز
function RemindSheet({ v, who, onSave, onClose }) {
  const [on, setOn] = useState(v.push_remind_on === '1')
  const [mins, setMins] = useState(v.push_remind_mins || '60')
  const [tt, setTt] = useState(v.push_remind_title || '')
  const [bb, setBb] = useState(v.push_remind_body || '')
  const [busy, setBusy] = useState(false)
  const filled = (s) => String(s || '').replace(/\{name\}/g, who)
  const save = async () => {
    setBusy(true)
    const okSaved = await onSave({ push_remind_on: on ? '1' : '0', push_remind_mins: mins, push_remind_title: tt, push_remind_body: bb })
    setBusy(false)
    if (okSaved) onClose()
  }
  return (
    <Modal title="التذكير التاني" onClose={onClose}>
      <div className="stack gap12">
        <div className="row between" style={{ alignItems: 'center' }}>
          <span className="small">شغال</span>
          <Toggle on={on} onChange={setOn} label="التذكير التاني" />
        </div>
        <div>
          <label className="label" htmlFor="rem-mins">يبعت التذكير بعد</label>
          <select id="rem-mins" className="input" value={mins} onChange={(e) => setMins(e.target.value)}>
            {REM_MINS.map((m) => <option key={m} value={String(m)}>{m} دقيقة</option>)}
          </select>
          <p className="small muted" style={{ margin: '4px 0 0' }}>بيتحسب من ميعاد الإشعار، وبيتبعت للإشعارات التلقائية بس (اليومي، الفعاليات، المكتبة) — مش للرسائل اليدوية.</p>
        </div>
        <div>
          <label className="label" htmlFor="rem-tt">عنوان التذكير</label>
          <input id="rem-tt" className="input" value={tt} onChange={(e) => setTt(e.target.value)} placeholder="عنوان التذكير" />
        </div>
        <div>
          <label className="label" htmlFor="rem-bb">نص التذكير</label>
          <textarea id="rem-bb" className="input" rows={2} style={{ height: 'auto', padding: 12 }} value={bb} onChange={(e) => setBb(e.target.value)} placeholder="نص التذكير" />
          <p className="small muted" style={{ margin: '4px 0 0' }}>تقدر تكتب <code dir="ltr" style={{ display: 'inline-block' }}>{'{name}'}</code> وهيتحوّل لاسم العضو الأول.</p>
        </div>
        <Preview title={filled(tt)} body={filled(bb)} kind="daily" />
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <Btn kind="p" disabled={busy} onClick={save}>{busy ? '...' : 'حفظ'}</Btn>
          <Btn disabled={busy} onClick={() => testPush({ cfg: 'daily', title: filled(tt), body: filled(bb) })}>🧪 جرّب عليّا</Btn>
        </div>
      </div>
    </Modal>
  )
}

export function PushCfgTab({ go }) {
  const [cfgs, setCfgs] = useState([])
  const [days, setDays] = useState([])
  const [vars, setVars] = useState({})
  const [dlg, setDlg] = useState(null)
  const [ddlg, setDdlg] = useState(null)
  const [man, setMan] = useState(false)
  const [rem, setRem] = useState(null)
  const [remDlg, setRemDlg] = useState(false)
  const [busyKey, setBusyKey] = useState('')
  const [who, setWho] = useState('صديقنا')
  const load = useCallback(async () => {
    const a = await supabase.from('push_cfg').select('*').order('key')
    const b = await supabase.from('push_days').select('*').gte('day', cairoDay()).order('day')
    setCfgs((a.data || []).filter((x) => ORDER.includes(x.key)).sort((x, y) => ORDER.indexOf(x.key) - ORDER.indexOf(y.key))); setDays(b.data || [])
  }, [])
  useEffect(() => { load() }, [load])
  // التذكير التاني (نفس مفاتيح site_settings اللي كانت في كارت «اسم العضو والتذكير»)
  const loadRem = useCallback(async () => {
    const r = await supabase.from('site_settings').select('key,value').in('key', REMK)
    const o = { ...REMDEF }
    ;(r.data || []).forEach((x) => { if (x.value !== null && x.value !== undefined && String(x.value) !== '') o[x.key] = String(x.value) })
    setRem(o)
  }, [])
  useEffect(() => { loadRem() }, [loadRem])
  useEffect(() => {
    (async () => {
      const v = await supabase.rpc('verse_of_day'); const s = await supabase.rpc('story_of_day')
      const vr = v.data && v.data[0]; const st = s.data && s.data[0]
      setVars({ verse: String(vr?.text || '').replace(/\s*\n\s*/g, ' '), ref: vr?.ref || '', story: st?.title || '', story_ref: st?.ref || '', summary: st?.summary || '', lesson: st?.lesson || '', question: '❓ سؤال اليوم متاح، ادخل جاوب!', events: '⏳ اجتماع الأسرة (17/12 18:00) — باقي 16 يوم و4 ساعة', item: 'اسم الملف', section: 'القسم', name: 'عوني' })
    })()
  }, [])
  // الاسم الأول للأمين نفسه — بيتحط في تجربة التذكير وفي المعاينة
  useEffect(() => {
    supabase.rpc('my_member').then((r) => {
      const m = (r.data && r.data[0]) || null
      const n = String((m && m.full_name) || '').trim().split(/\s+/)[0]
      if (n) setWho(n)
    }, () => {})
  }, [])
  const fill = (t) => String(t || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  const patch = async (key, p) => { const r = await supabase.from('push_cfg').update({ ...p, updated_at: new Date().toISOString() }).eq('key', key); if (r.error) window.alert(r.error.message); await load(); return !r.error }
  const saveRem = async (p) => {
    const next = { ...rem, ...p }
    setRem(next)
    const r = await supabase.from('site_settings').upsert(Object.entries(next).map(([key, value]) => ({ key, value: String(value) })), { onConflict: 'key' })
    if (r.error) { window.alert('ماتحفظش: ' + r.error.message); return false }
    return true
  }
  const on = (c) => (c.enabled === null || c.enabled === undefined ? c.key !== 'story' : c.enabled)
  const remOn = rem ? rem.push_remind_on === '1' : false
  const live = cfgs.filter(on).length + (remOn ? 1 : 0)
  const total = cfgs.length + (rem ? 1 : 0)
  const sub = (c) => {
    const t = hhmm(c.send_time)
    const mode = c.mode === 'fixed' ? 'نص ثابت' : 'قالب بيتغير كل يوم'
    if (c.key === 'daily') return `كل يوم ${t} · آية + قصة + سؤال · ${mode}`
    if (NOTIME.includes(c.key)) {
      const when = c.auto_on ? (c.key === 'events' && c.period === 'weekly' ? `كل ${WEEK[Number(c.weekday)] || ''} ${t}` : `كل يوم ${t}`) : 'يدوي — انت اللي بتبعته'
      return `${when} · ${mode}`
    }
    return `كل يوم ${t} · ${mode}`
  }
  const toggle = async (c) => {
    setBusyKey(c.key)
    await patch(c.key, { enabled: !on(c) })
    setBusyKey('')
  }
  const fields = (c) => [
    ...(NOTIME.includes(c.key) ? [{ name: 'auto', label: 'الإرسال التلقائي', type: 'select', options: [['0', 'متوقف (يدوي بس)'], ['1', 'شغال في الميعاد اللي تحدده']], hint: c.key === 'birthday' ? 'بيبعت تهنئة لكل عضو عيد ميلاده النهارده (على جهازه هو). مفيش حاجة بتتبعت لوحدها غير لما تختار «شغال» وتحفظ.' : c.key === 'library' ? 'بيبعت مرة واحدة ملخص الملفات الجديدة في المكتبة في الميعاد ده، بدل ما كل ملف يبعت لوحده. مفيش حاجة بتتبعت لوحدها غير لما تختار «شغال» وتحفظ.' : 'مفيش حاجة بتتبعت لوحدها غير لما تختار «شغال» وتحفظ.' }, ...(c.key === 'events' ? [{ name: 'period', label: 'كل قد إيه', type: 'select', options: [['daily', 'كل يوم'], ['weekly', 'مرة في الأسبوع']] }, { name: 'weekday', label: 'يوم الأسبوع (لو مرة في الأسبوع)', type: 'select', options: [['6', 'السبت'], ['0', 'الأحد'], ['1', 'الاتنين'], ['2', 'التلات'], ['3', 'الأربع'], ['4', 'الخميس'], ['5', 'الجمعة']] }] : []), { name: 'send_time', label: 'ميعاد الإرسال (بتوقيت القاهرة)', type: 'time', hint: 'بدقة حوالي دقيقة. لو اخترت ميعاد عدّى النهارده بيتبعت أول مرة بكرة.' }] : [{ name: 'send_time', label: 'ميعاد الإرسال كل يوم (بتوقيت القاهرة)', type: 'time', hint: 'بيتبعت في الميعاد ده (بدقة حوالي دقيقة). لو اخترت ميعاد عدّى النهارده بيتبعت بكرة.' }]),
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
        <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
          <b>🔔 كل الإشعارات من الشاشة دي</b>
          <span className="chip" style={{ height: 26, padding: '0 12px', fontSize: 12 }}>{live} شغالة من {total}</span>
        </div>
        <span className="small muted">
          لكل نوع: مفتاح تشغيل/إيقاف، ميعاد بتوقيت القاهرة، نص أو قالب، ومعاينة قبل الحفظ. النوع اللي مفتاحه مقفول مش بيتبعت في معاده.
          الإرسال اليدوي (رسالة مخصصة وتهنئة ميلاد) تحت في آخر الشاشة.
        </span>
        <span className="small muted">
          شكل الإشعار عند العضو زي ما هو: لوجو الأسرة أيقونة، وعلامة صليب صغيرة في شريط الحالة، ورقم على أيقونة التطبيق (لو الموبايل بيدعم).
        </span>
      </div>

      {cfgs.map((c) => {
        const ds = days.filter((d) => d.key === c.key)
        return (
          <TypeRow key={c.key} icon={ICON[c.key] || '🔔'} title={c.label} on={on(c)} sub={sub(c)} busy={busyKey === c.key} onToggle={() => toggle(c)}>
            <Btn onClick={() => setDlg(c)}>تعديل النص والشكل</Btn>
            <Btn onClick={() => testOnMe(c.key)}>🧪 جرّب عليّا</Btn>
            {c.key === 'daily' && <Btn onClick={() => setDdlg({ key: c.key, day: cairoDay() })}>نص ليوم معين</Btn>}
            {c.key === 'events' && <Btn kind="p" onClick={async () => {
              const n = (await supabase.from('push_subscriptions').select('endpoint', { count: 'exact', head: true })).count ?? 0
              if (!(await ask(`إرسال إشعار الفعاليات الآن لكل الأعضاء (${n} جهاز مفعّل)؟`))) return
              const r = await supabase.functions.invoke('daily-push', { body: { mode: 'manual', key: 'events' } })
              const m = r.data?.error ? 'مفيش فعاليات جاية تتبعت' : r.error ? 'ماتبعتش: ' + r.error.message : `تم الإرسال ✓ وصل لـ ${r.data?.sent ?? 0} جهاز`
              window.alert(m)
            }}>📅 إرسال الفعاليات الآن</Btn>}
            {c.image_url && <Btn onClick={() => patch(c.key, { image_url: null })}>شيل الصورة</Btn>}
            {!!ds.length && <span className="small muted">{ds.length} نص ليوم معين متسجل — من «نص ليوم معين»</span>}
          </TypeRow>
        )
      })}

      {rem && (
        <TypeRow icon="⏰" title="التذكير التاني" on={remOn} sub={`لو الإشعار ما اتفتحش بعد ${rem.push_remind_mins} دقيقة`} onToggle={() => saveRem({ push_remind_on: remOn ? '0' : '1' })}>
          <Btn onClick={() => setRemDlg(true)}>تعديل النص والميعاد</Btn>
          <Btn onClick={() => testPush({ cfg: 'daily', title: String(rem.push_remind_title || '').replace(/\{name\}/g, who), body: String(rem.push_remind_body || '').replace(/\{name\}/g, who) })}>🧪 جرّب عليّا</Btn>
        </TypeRow>
      )}

      <div className="card stack gap8" style={{ padding: 14 }}>
        <b>✍️ إرسال يدوي</b>
        <span className="small muted">بيتبعت في اللحظة اللي تدوس فيها، ومش مرتبط بميعاد.</span>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <Btn kind="p" onClick={() => go && go('bc')}>📣 رسالة مخصصة</Btn>
          <Btn onClick={() => setMan(true)}>🎂 تهنئة ميلاد يدوي</Btn>
        </div>
        <span className="small muted">الرسالة المخصصة (واتساب أو إشعار تطبيق) في تبويب «إرسال رسالة» — الزرار بيفتحه. تهنئة الميلاد بتتبعت من هنا.</span>
      </div>

      <OpenStats />
      <NotifStats go={go} />
      <DeviceTest />
      <PushExtras />

      {man && <ManualSend onClose={() => setMan(false)} />}
      {remDlg && rem && <RemindSheet v={rem} who={who} onSave={saveRem} onClose={() => setRemDlg(false)} />}
      {dlg && (
        <FormDialog title={'تعديل: ' + dlg.label} fields={fields(dlg)} initial={{ ...dlg, auto: dlg.auto_on ? '1' : '0', weekday: String(dlg.weekday ?? 0), send_time: String(dlg.send_time || '10:00').slice(0, 5) }} onClose={() => setDlg(null)}
          extra={(v) => (
            <div className="stack gap8">
              <Preview
                title={fill(v.mode === 'fixed' ? v.fixed_title : v.title_tpl)}
                body={fill(v.mode === 'fixed' ? v.fixed_body : v.body_tpl)}
                image={dlg.image_url && !v.image__rm ? pubUrl(dlg.image_url) : ''}
                kind={dlg.key}
              />
              <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                <Btn onClick={() => testOnMe(dlg.key)}>🧪 جرّب عليّا (بالإعدادات المحفوظة)</Btn>
              </div>
            </div>
          )}
          onSave={async (v) => {
            const p = { mode: v.mode || 'auto', title_tpl: v.title_tpl, body_tpl: v.body_tpl, fixed_title: v.fixed_title, fixed_body: v.fixed_body, ...(NOTIME.includes(dlg.key) ? { auto_on: v.auto === '1', send_time: /^\d{2}:\d{2}/.test(v.send_time || '') ? v.send_time.slice(0, 5) : '10:00', ...(dlg.key === 'events' ? { period: v.period === 'weekly' ? 'weekly' : 'daily', weekday: parseInt(v.weekday, 10) || 0 } : {}) } : { send_time: /^\d{2}:\d{2}/.test(v.send_time || '') ? v.send_time.slice(0, 5) : '10:00' }), badge: Math.max(1, parseInt(v.badge, 10) || 1) }
            if (v.image__file) p.image_url = await upImg(v.image__file, 'push')
            if (v.image__rm) p.image_url = null
            await patch(dlg.key, p); setDlg(null)
            if (NOTIME.includes(dlg.key) && !p.auto_on) { if (dlg.auto_on) window.alert('اتحفظ. الإرسال التلقائي اتوقف، الإشعار ده يدوي بس.') }
            else if (p.send_time && (p.send_time !== String(dlg.send_time || '').slice(0, 5) || (NOTIME.includes(dlg.key) && !dlg.auto_on))) {
              const nowC = new Date().toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false })
              window.alert(p.send_time <= nowC ? `اتحفظ. الميعاد ${p.send_time} عدّى النهارده، فهيشتغل بكرة ${p.send_time}. لو عايز تجرب دلوقتي استخدم زر "جرّب عليّا" أو اختار ميعاد لسه جاي.` : `اتحفظ. ${dlg.key === 'birthday' ? 'التهنئة هتتبعت لأصحاب أعياد الميلاد' : dlg.key === 'library' ? 'ملخص الملفات الجديدة هيتبعت لكل الأعضاء' : 'الإشعار هيتبعت لكل الأعضاء'} النهارده الساعة ${p.send_time} بتوقيت القاهرة (بدقة حوالي دقيقة).`)
            }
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
