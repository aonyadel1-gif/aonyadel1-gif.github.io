import { useEffect, useMemo, useState } from 'react'
import { useMembers } from './members.jsx'
import { Btn, Tag, ask } from './kit.jsx'
import { supabase } from '../../lib/supabase.js'
import { saveManualNotifications } from '../../lib/notif.js'

// رقم مصري بصيغة دولية بدون + (للرابط wa.me). null لو الرقم مش صالح.
export function waNumber(p) {
  let d = String(p || '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('20') && d.length >= 11) { /* دولي جاهز */ } else if (d.startsWith('0')) d = '20' + d.slice(1)
  else if (d.length === 10 && d.startsWith('1')) d = '20' + d
  return /^20\d{9,10}$/.test(d) ? d : null
}
const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h) }
const KEY = 'ava_bc_sent' // علامات «تم» في واتساب
const AKEY = 'ava_bc_app' // آخر إرسال للتطبيق: علامات «تم» + وقته
const DEF_TITLE = '📣 رسالة من أسرة آڤا مينا'
const readSent = (k, app) => {
  try {
    const o = JSON.parse(localStorage.getItem(app ? AKEY : KEY) || '{}')
    return o.k === k ? o.ids || [] : []
  } catch { return [] }
}
// {الاسم} هي اللي الأمين بيكتبها، والسيرفر والموبايل بيفهموا {name}
const withName = (s) => String(s || '').replace(/\{الاسم\}/g, '{name}')

function Inner() {
  const { all, linked } = useMembers()
  const [text, setText] = useState(() => { try { return localStorage.getItem('ava_bc_text') || '' } catch { return '' } })
  const [link, setLink] = useState(() => { try { return localStorage.getItem('ava_bc_link') || '' } catch { return '' } })
  const [title, setTitle] = useState(() => { try { return localStorage.getItem('ava_bc_title') || '' } catch { return '' } })
  const [ch, setCh] = useState(() => { try { return localStorage.getItem('ava_bc_ch') === 'app' ? 'app' : 'wa' } catch { return 'wa' } })
  const [aud, setAud] = useState('all')
  const [onlyApp, setOnlyApp] = useState(false)
  const [q, setQ] = useState('')
  const [pick, setPick] = useState(() => new Set())
  const [msgDone, setMsgDone] = useState('')
  const [dev, setDev] = useState({}) // مين عنده إشعارات مفعّلة على فونه
  const [busy, setBusy] = useState(false)
  const [appMsg, setAppMsg] = useState('')
  const app = ch === 'app'
  const body = [text.trim(), link.trim()].filter(Boolean).join('\n')
  const k = hash(app ? 'app|' + title.trim() + '|' + body : body)
  const [sent, setSent] = useState(() => readSent(k, app))
  const save = (t, l, ti) => { try { localStorage.setItem('ava_bc_text', t); localStorage.setItem('ava_bc_link', l); localStorage.setItem('ava_bc_title', ti) } catch { /* ignore */ } }
  const sortedAll = useMemo(() => [...all].sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar')), [all])
  const pool = app || onlyApp ? sortedAll.filter((m) => linked.has(m.id)) : sortedAll
  const shownPick = pool.filter((m) => !q.trim() || [m.full_name, m.phone].some((x) => (x || '').includes(q.trim())))
  const recips = aud === 'all' ? pool : pool.filter((m) => pick.has(m.id))
  const msgFor = (m) => body.replace(/\{الاسم\}/g, (m.full_name || '').trim().split(/\s+/)[0] || '')
  const done = recips.filter((m) => sent.includes(m.id)).length
  const withDev = recips.filter((m) => dev[m.id]).length

  useEffect(() => { setSent(readSent(k, app)) }, [k, app])
  useEffect(() => {
    // كام عضو عنده إشعارات مفعّلة — عشان يبان قبل الإرسال مين هيوصله على فونه
    (async () => {
      if (!supabase) return
      try {
        const r = await supabase.from('push_subscriptions').select('member_id').limit(5000)
        const d = {}
        ;(r.data || []).forEach((x) => { if (x.member_id) d[x.member_id] = (d[x.member_id] || 0) + 1 })
        setDev(d)
      } catch { /* مش أساسي */ }
    })()
  }, [])

  const setChannel = (v) => {
    setCh(v); setAppMsg('')
    try { localStorage.setItem('ava_bc_ch', v) } catch { /* ignore */ }
  }
  const mark = (id) => {
    const ids = sent.includes(id) ? sent : [...sent, id]
    setSent(ids)
    try { localStorage.setItem(app ? AKEY : KEY, JSON.stringify({ k, ids, at: Date.now() })) } catch { /* ignore */ }
  }
  const markMany = (ids) => {
    const next = [...new Set([...sent, ...ids])]
    setSent(next)
    try { localStorage.setItem(AKEY, JSON.stringify({ k, ids: next, at: Date.now() })) } catch { /* ignore */ }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(body); setMsgDone('اتنسخت ✓') } catch { setMsgDone('مقدرتش أنسخ، انسخها يدوي') }
    setTimeout(() => setMsgDone(''), 2500)
  }
  const onText = (v) => { setText(v); save(v, link, title); setAppMsg('') }
  const onLink = (v) => { setLink(v); save(text, v, title); setAppMsg('') }
  const onTitle = (v) => { setTitle(v); save(text, link, v); setAppMsg('') }
  const togglePick = (id) => setPick((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  // إرسال في التطبيق: صندوق إشعارات كل عضو + إشعار على فونه بنفس نظام الإشعارات
  const sendApp = async () => {
    if (!body || !recips.length || busy) return
    const ttl = withName(title.trim()) || DEF_TITLE
    const bdy = withName(body)
    const ids = recips.map((m) => m.id)
    if (!(await ask(`إرسال الرسالة كإشعار تطبيق لـ ${ids.length} عضو؟\nهتوصل في صندوق الإشعارات جوه التطبيق، وعلى فون كل عضو مفعّل الإشعارات.`))) return
    setBusy(true); setAppMsg('')
    // 1) صندوق الإشعارات: «{name}» بيتحوّل لاسم كل عضو على السيرفر
    const saved = await saveManualNotifications({ memberIds: ids, title: ttl, body: bdy, go: 'home' })
    if (!saved) { setBusy(false); setAppMsg('مقدرتش أحفظ الإشعارات — جرّب تاني.'); return }
    // 2) الإشعار على الموبايل: نفس دالة الإشعارات اللي بيستخدمها تبويب «الإشعارات»
    let sentDev = 0
    let pushErr = ''
    try {
      const r = await supabase.functions.invoke('daily-push', { body: { mode: 'manual', member_ids: ids, title: ttl, body: bdy } })
      if (r.error) pushErr = r.error.message
      else sentDev = Number(r.data?.sent) || 0
    } catch (e) { pushErr = e?.message || 'خطأ غير معروف' }
    setBusy(false)
    markMany(ids)
    setAppMsg(pushErr
      ? `اتحفظت في صندوق الإشعارات لـ ${saved} عضو ✓ — بس الإشعار على الموبايل ماتبعتش (${pushErr}).`
      : `تم ✓ ${saved} عضو في صندوق الإشعارات، ووصل على ${sentDev} جهاز.`)
  }

  return (
    <div className="stack gap12">
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>📣 الرسالة</b>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <button type="button" className={'chip' + (!app ? ' on' : '')} onClick={() => setChannel('wa')}>💬 واتساب</button>
          <button type="button" className={'chip' + (app ? ' on' : '')} onClick={() => setChannel('app')}>📱 التطبيق</button>
        </div>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
          {app
            ? 'بتتبعت جوه التطبيق: إشعار في صندوق إشعارات كل عضو، وكمان على فونه لو مفعّل الإشعارات (مجاناً). تقدر تكتب {الاسم} في الرسالة وهيتبدل باسم العضو الأول.'
            : 'بتتبعت من واتساب بتاعك أنت لكل عضو برقمه (مجاناً)، بضغطة واحدة لكل عضو. تقدر تكتب {الاسم} في الرسالة وهيتبدل باسم العضو الأول.'}
        </p>
        <textarea className="input" rows={5} value={text} onChange={(e) => onText(e.target.value)} placeholder="اكتب الرسالة هنا" style={{ resize: 'vertical', height: 'auto', minHeight: 118, padding: 12, lineHeight: 1.7 }} />
        <input className="input" dir="ltr" type="url" value={link} onChange={(e) => onLink(e.target.value)} placeholder="رابط (اختياري): لينك أو رابط صورة" />
        {app ? (
          <input className="input" value={title} onChange={(e) => onTitle(e.target.value)} placeholder={'عنوان الإشعار (اختياري) — الافتراضي: ' + DEF_TITLE} />
        ) : (
          <span className="small muted">الصورة: حط رابطها هنا وهتظهر في واتساب كمعاينة. ولو عايز ترفق صورة نفسها، ابعتها بنفسك من واتساب بعد الرسالة.</span>
        )}
        {app && <span className="small muted">الرابط بيظهر جوه نص الإشعار، والعضو بيدوس على الإشعار فيفتح التطبيق.</span>}
        <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Btn onClick={copy} disabled={!body}>📋 نسخ الرسالة</Btn>
          {msgDone && <span className="small">{msgDone}</span>}
        </div>
      </section>
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>👥 إلى مين؟</b>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <button type="button" className={'chip' + (aud === 'all' ? ' on' : '')} onClick={() => setAud('all')}>ابعت للكل ({pool.length})</button>
          <button type="button" className={'chip' + (aud === 'pick' ? ' on' : '')} onClick={() => setAud('pick')}>ناس محددين ({[...pick].filter((id) => pool.some((m) => m.id === id)).length})</button>
        </div>
        {app ? (
          <span className="small muted">إشعار التطبيق بيوصل للأعضاء اللي دخلوا التطبيق بس ({sortedAll.filter((m) => linked.has(m.id)).length} عضو)، ومنهم {sortedAll.filter((m) => linked.has(m.id) && dev[m.id]).length} مفعّلين الإشعارات على فونهم.</span>
        ) : (
          <label className="small row gap8" style={{ alignItems: 'center' }}><input type="checkbox" checked={onlyApp} onChange={(e) => setOnlyApp(e.target.checked)} /> اللي دخلوا التطبيق بس ({sortedAll.filter((m) => linked.has(m.id)).length})</label>
        )}
        {aud === 'pick' && (
          <div className="stack gap8">
            <input className="input" type="search" placeholder="ابحث بالاسم أو الرقم" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="row gap8" style={{ flexWrap: 'wrap' }}>
              <Btn onClick={() => setPick((s) => new Set([...s, ...shownPick.map((m) => m.id)]))}>اختار المعروضين</Btn>
              <Btn onClick={() => setPick(new Set())}>مسح الاختيار</Btn>
            </div>
            <div className="stack gap8" style={{ maxHeight: 260, overflowY: 'auto' }}>
              {shownPick.map((m) => (
                <label key={m.id} className="small row gap8" style={{ alignItems: 'center' }}>
                  <input type="checkbox" checked={pick.has(m.id)} onChange={() => togglePick(m.id)} /> {m.full_name}
                  {app && dev[m.id] ? ' 📱' : ''}
                </label>
              ))}
              {!shownPick.length && <span className="small muted">لا يوجد أعضاء.</span>}
            </div>
          </div>
        )}
      </section>
      {app ? (
        <section className="stack gap8">
          <div className="row between" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <b>📱 الإرسال ({done}/{recips.length})</b>
            {!!done && <Btn onClick={async () => { if (await ask('مسح علامات "تم" لهذه الرسالة؟ (ده مش بيمسح الإشعار من عند الأعضاء)')) { setSent([]); try { localStorage.removeItem(AKEY) } catch { /* ignore */ } } }}>مسح العلامات</Btn>}
          </div>
          {!body && <p className="small muted">اكتب الرسالة الأول.</p>}
          {!!body && !recips.length && <p className="small muted">اختار ناس تبعتلهم.</p>}
          {!!body && !!recips.length && (
            <div className="card stack gap8" style={{ padding: 14 }}>
              <span className="small muted">هيوصل لـ {recips.length} عضو ({withDev} منهم الإشعارات مفعّلة على فونه). الإرسال مجاني ومش بيحتاج واتساب.</span>
              <Btn kind="p" disabled={busy} onClick={sendApp}>{busy ? 'جاري الإرسال…' : `📨 ابعت كإشعار تطبيق (${recips.length})`}</Btn>
              {appMsg && <span className="small" style={{ lineHeight: 1.7 }}>{appMsg}</span>}
            </div>
          )}
          {!!body && recips.map((m) => (
            <div key={m.id} className="card row between" style={{ padding: 10, alignItems: 'center', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <b style={{ overflowWrap: 'anywhere' }}>{m.full_name}</b> {sent.includes(m.id) && <Tag tone="ok">تم</Tag>}
                <div className="small muted">{dev[m.id] ? '📱 الإشعارات مفعّلة على فونه' : 'لسه ما فعّلش الإشعارات — هيشوفها في صندوق الإشعارات جوه التطبيق'}</div>
              </div>
            </div>
          ))}
        </section>
      ) : (
        <section className="stack gap8">
          <div className="row between" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <b>💬 الإرسال ({done}/{recips.length})</b>
            <Btn onClick={async () => { if (await ask('مسح علامات "تم" لهذه الرسالة؟')) { setSent([]); try { localStorage.removeItem(KEY) } catch { /* ignore */ } } }}>مسح العلامات</Btn>
          </div>
          {!body && <p className="small muted">اكتب الرسالة الأول.</p>}
          {!!body && !recips.length && <p className="small muted">اختار ناس تبعتلهم.</p>}
          {!!body && recips.map((m) => {
            const n = waNumber(m.phone)
            const isDone = sent.includes(m.id)
            return (
              <div key={m.id} className="card row between" style={{ padding: 10, alignItems: 'center', gap: 8, opacity: isDone ? 0.6 : 1 }}>
                <div style={{ minWidth: 0 }}>
                  <b style={{ overflowWrap: 'anywhere' }}>{m.full_name}</b> {isDone && <Tag tone="ok">تم</Tag>}
                  <div className="small muted" dir="ltr" style={{ textAlign: 'start' }}>{n ? '+' + n : (m.phone || 'بدون رقم')}</div>
                  {!n && <div className="small" style={{ color: 'var(--danger)' }}>الرقم مش صالح</div>}
                </div>
                {n ? (
                  <a className="btn btn-p btn-sm" style={{ flex: 'none' }} href={`https://wa.me/${n}?text=${encodeURIComponent(msgFor(m))}`} target="_blank" rel="noopener noreferrer" onClick={() => mark(m.id)}>💬 واتساب</a>
                ) : <span className="small muted">—</span>}
              </div>
            )
          })}
        </section>
      )}
    </div>
  )
}
export const BroadcastTab = Inner
