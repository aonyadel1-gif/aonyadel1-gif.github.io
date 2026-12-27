// صفحة «الأمناء والصلاحيات»: مين معاه التحكم، إضافة/شيل أمين بموافقة أمين تاني،
// صلاحيات كل أمين في اللوحة، ومين بيدخل اللوحة أصلاً، وسجل مين عمل إيه.
// كل اللي هنا بيمر على دوال السيرفر (admin_people / admin_amin_* ) —
// مفيش أي كتابة مباشرة على الجداول، والقفل الحقيقي على السيرفر مش الشاشة.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Tag, ask } from './kit.jsx'

const ACT = {
  assign: 'تعيين مخدوم لخادم',
  att_open: 'فتح/قفل اجتماع',
  request_add: 'طلب إضافة أمين',
  request_remove: 'طلب شيل أمين',
  approve_add: 'وافق على إضافة أمين',
  approve_remove: 'وافق على شيل أمين',
  reject_add: 'رفض إضافة أمين',
  reject_remove: 'رفض شيل أمين',
  set_tabs: 'ظبط صلاحيات أمين',
  amin_set_pw: 'تعيين كلمة سر أمين',
}

// ردود دالة السيرفر amin_set_pw بالعربي
const PW_MSG = {
  not_amin: 'مش مسموح — لازم تكون أمين نشط.',
  not_amin_target: 'الإيميل ده مش أمين نشط.',
  no_account: 'مفيش حساب دخول بالإيميل ده. لازم يتعمل حساب في Supabase الأول، وبعدها الكلمة تتحفظ.',
  weak: 'كلمة السر ٨ أحرف على الأقل.',
  no_pgcrypto: 'السيرفر مش لاقي دالة التشفير. كلم المطوّر.',
}
const when = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

function TabsPicker({ email, tabs, all, onClose, onSave }) {
  const [pick, setPick] = useState(() => (Array.isArray(tabs) ? [...tabs] : all.map((x) => x[0])))
  const [every, setEvery] = useState(!Array.isArray(tabs))
  const toggle = (id) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  return (
    <div className="card stack gap8" style={{ padding: 14 }}>
      <div className="row between" style={{ alignItems: 'center' }}>
        <b>صلاحيات {email}</b>
        <Btn kind="s" onClick={onClose}>اقفل</Btn>
      </div>
      <label className="row gap8 small" style={{ alignItems: 'center' }}>
        <input type="checkbox" checked={every} onChange={(e) => setEvery(e.target.checked)} style={{ width: 20, height: 20 }} />
        كل الصفحات
      </label>
      {!every && (
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          {all.map(([id, em, label]) => (
            <button key={id} type="button" className={'chip' + (pick.includes(id) ? ' on' : '')} onClick={() => toggle(id)}>{em} {label}</button>
          ))}
        </div>
      )}
      <span className="small muted">ده بيمنع فتح الصفحة من اللوحة. القفل الحقيقي على البيانات (التعيين وفتح الحضور) على السيرفر للأمين مهما كانت الصفحات المفتوحة.</span>
      <Btn kind="p" onClick={() => onSave(every ? null : pick)}>حفظ</Btn>
    </div>
  )
}

export function AdminsTab({ tabs = [] }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [staffNew, setStaffNew] = useState('')
  const [pickFor, setPickFor] = useState(null)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const r = await supabase.rpc('admin_people')
    if (r.error) {
      setErr(r.error.message)
      return
    }
    setErr('')
    setD(r.data || null)
  }, [])
  useEffect(() => { load() }, [load])

  // تعيين كلمة سر لأمين: الأمين بيكتب الكلمة بنفسه، والسيرفر بيحفظها على حساب الدخول،
  // وبعدها بيبعتها للأمين التاني بإيده — مفيش إيميل في الطريق.
  async function setAminPassword(em) {
    const np = window.prompt(`اكتب كلمة سر جديدة لـ ${em} (٨ أحرف على الأقل).\nهتتحفظ على السيرفر على طول، وابعتها له بنفسك — مفيش إيميل في الطريق.`)
    if (np == null) return
    if (np.trim().length < 8) return window.alert('كلمة السر ٨ أحرف على الأقل')
    setBusy(true)
    setMsg('')
    const r = await supabase.rpc('amin_set_pw', { p_email: em, p_password: np.trim() })
    setBusy(false)
    if (r.error) return window.alert(r.error.message)
    if (r.data !== 'ok') return window.alert(PW_MSG[r.data] || ('تعذر التنفيذ: ' + r.data))
    window.alert('تم تعيين كلمة السر ✓ ابعتها له يدخل بيها من «دخول الخدام».')
    await load()
  }

  const call = async (fn, args, okMsg) => {
    setBusy(true)
    setMsg('')
    const r = await supabase.rpc(fn, args)
    setBusy(false)
    if (r.error) return window.alert(r.error.message)
    if (okMsg) setMsg(okMsg)
    await load()
  }

  if (err) {
    return (
      <div className="card stack gap8" style={{ padding: 14 }}>
        <b>🛡️ الأمناء والصلاحيات</b>
        <span className="small muted">
          {/not_amin/.test(err)
            ? 'الصفحة دي للأمناء بس.'
            : /could not find|does not exist|schema cache/i.test(err)
              ? 'الصفحة محتاجة لصقة SQL مرة واحدة (docs/sql/2026-12-27-amins-and-locks.sql).'
              : 'حصل خطأ: ' + err}
        </span>
      </div>
    )
  }
  if (!d) return <span className="small muted">بيحمّل…</span>

  const amins = d.amins || []
  const pending = d.pending || []
  const staff = d.staff || []
  const log = d.log || []
  const isStaff = (em) => staff.some((s) => String(s).toLowerCase() === String(em).toLowerCase())

  return (
    <div className="stack gap12">
      <div className="card stack gap8" style={{ padding: 14 }}>
        <b>🛡️ مين معاه التحكم</b>
        <span className="small muted">
          الأمين بيشوف كل حاجة، وبيعيّن مخدومين للخدامين، ويفتح ويقفل الحضور، ويضيف أمناء. الخادم بيكمل شغله على مخدوميه بس.
          إضافة أو شيل أمين محتاجة موافقة أمين تاني، ومينفعش يتشال آخر أمين.
          و«تعيين كلمة سر» بيحفظ كلمة جديدة على حساب الدخول بتاع الأمين ده، وانت اللي تبعتها له — من غير أي إيميل.
        </span>
      </div>

      <section className="card stack gap8" style={{ padding: 14 }}>
        <div className="row between" style={{ alignItems: 'center' }}>
          <b>الأمناء ({amins.length})</b>
          <Tag>أنت: {d.me || '—'}</Tag>
        </div>
        {amins.map((a) => (
          <div key={a.email} className="stack gap8" style={{ borderTop: '1px dashed var(--line)', paddingTop: 8 }}>
            <div className="row between" style={{ alignItems: 'baseline', gap: 8 }}>
              <span dir="ltr" className="small" style={{ overflowWrap: 'anywhere' }}>{a.email}{String(a.email).toLowerCase() === d.me ? ' (أنت)' : ''}</span>
              <span className="small muted">{a.name || ''}</span>
            </div>
            <div className="row gap8" style={{ flexWrap: 'wrap' }}>
              <Tag>{Array.isArray(a.tabs) ? `صفحات محددة (${a.tabs.length})` : 'كل الصفحات'}</Tag>
              {!isStaff(a.email) && <Tag>مش في قايمة اللي بيدخلوا اللوحة</Tag>}
              <Btn kind="s" onClick={() => setPickFor(a)}>صلاحياته</Btn>
              <Btn kind="s" disabled={busy} onClick={() => setAminPassword(a.email)}>تعيين كلمة سر</Btn>
              {amins.length > 1 && String(a.email).toLowerCase() !== d.me && (
                <Btn onClick={async () => {
                  if (!(await ask(`تطلب شيل ${a.email} من الأمناء؟ الطلب محتاج موافقة أمين تاني.`))) return
                  call('admin_amin_request', { p_email: a.email, p_kind: 'remove' }, 'الطلب اتحفظ، مستني موافقة أمين تاني')
                }}>شيل</Btn>
              )}
            </div>
          </div>
        ))}
      </section>

      {!!pending.length && (
        <section className="card stack gap8" style={{ padding: 14 }}>
          <b>طلبات مستنية موافقة ({pending.length})</b>
          {pending.map((p) => {
            const mine = String(p.by).toLowerCase() === d.me
            return (
              <div key={p.id} className="stack gap8" style={{ borderTop: '1px dashed var(--line)', paddingTop: 8 }}>
                <div className="small" style={{ overflowWrap: 'anywhere' }}>
                  <b>{p.kind === 'add' ? 'إضافة أمين' : 'شيل أمين'}</b> · <span dir="ltr">{p.target}</span>
                </div>
                <div className="small muted">طلبه {p.by} · {when(p.at)}</div>
                {mine ? (
                  <span className="small muted">لازم أمين تاني هو اللي يوافق على طلبك.</span>
                ) : (
                  <div className="row gap8">
                    <Btn kind="p" disabled={busy} onClick={() => call('admin_amin_decide', { p_id: p.id, p_ok: true }, 'اتنفذ ✓')}>موافق</Btn>
                    <Btn disabled={busy} onClick={() => call('admin_amin_decide', { p_id: p.id, p_ok: false }, 'اترفض')}>رفض</Btn>
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}

      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>ضيف أمين</b>
        <span className="small muted">الأمين الجديد بيبقى زيك بالظبط: يشوف كل حاجة، ويعيّن، ويفتح الحضور. لازم يكون له حساب دخول بنفس الإيميل.</span>
        <div className="row gap8">
          <input className="input" type="email" dir="ltr" placeholder="email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button
            type="button"
            className="btn btn-p btn-sm"
            style={{ flex: 'none' }}
            disabled={busy || !email.trim()}
            onClick={async () => {
              if (!(await ask(`تطلب إضافة ${email.trim()} أمين؟ محتاج موافقة أمين تاني.`))) return
              await call('admin_amin_request', { p_email: email.trim(), p_kind: 'add' }, 'الطلب اتحفظ، مستني موافقة أمين تاني')
              setEmail('')
            }}
          >اطلب إضافة</button>
        </div>
        {msg && <span className="small">{msg}</span>}
      </section>

      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>مين بيدخل لوحة الأمين ({staff.length})</b>
        <span className="small muted">أي إيميل هنا يقدر يفتح اللوحة، بس اللي في «الأمناء» فوق هو اللي عنده التحكم الكامل.</span>
        {staff.map((s) => (
          <div key={s} className="row between" style={{ alignItems: 'center' }}>
            <span dir="ltr" className="small" style={{ overflowWrap: 'anywhere' }}>{s}{String(s).toLowerCase() === d.me ? ' (أنت)' : ''}</span>
            {String(s).toLowerCase() !== d.me && !amins.some((a) => String(a.email).toLowerCase() === String(s).toLowerCase()) && (
              <Btn onClick={async () => {
                if (!(await ask(`تشيل ${s} من اللي بيدخلوا اللوحة؟`))) return
                const r = await supabase.from('staff').delete().eq('email', s)
                if (r.error) return window.alert(r.error.message)
                load()
              }}>شيل</Btn>
            )}
          </div>
        ))}
        <div className="row gap8">
          <input className="input" type="email" dir="ltr" placeholder="email@example.com" value={staffNew} onChange={(e) => setStaffNew(e.target.value)} />
          <button
            type="button"
            className="btn btn-sm"
            style={{ flex: 'none' }}
            disabled={!staffNew.trim()}
            onClick={async () => {
              const em = staffNew.trim().toLowerCase()
              const r = await supabase.from('staff').insert({ email: em })
              if (r.error) return window.alert(r.error.code === '23505' ? 'الإيميل ده مضاف قبل كده' : r.error.message)
              setStaffNew('')
              load()
            }}
          >＋ إضافة</button>
        </div>
      </section>

      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>آخر اللي حصل</b>
        {!log.length && <span className="small muted">لسه مفيش حاجة متسجلة.</span>}
        {log.map((x, i) => (
          <div key={i} className="small" style={{ borderTop: '1px dashed var(--line)', paddingTop: 6 }}>
            <b>{ACT[x.action] || x.action}</b>{x.target ? <span dir="ltr"> · {x.target}</span> : null}
            <div className="muted">{x.actor || '—'} · {when(x.at)}</div>
          </div>
        ))}
      </section>

      {pickFor && (
        <TabsPicker
          email={pickFor.email}
          tabs={pickFor.tabs}
          all={tabs}
          onClose={() => setPickFor(null)}
          onSave={async (v) => {
            await call('admin_amin_tabs', { p_email: pickFor.email, p_tabs: v }, 'الصلاحيات اتحفظت ✓')
            setPickFor(null)
          }}
        />
      )}
    </div>
  )
}
