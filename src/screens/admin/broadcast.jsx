import { useMemo, useState } from 'react'
import { useMembers } from './members.jsx'
import { Btn, Tag, ask } from './kit.jsx'

// رقم مصري بصيغة دولية بدون + (للرابط wa.me). null لو الرقم مش صالح.
export function waNumber(p) {
  let d = String(p || '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('20') && d.length >= 11) { /* دولي جاهز */ } else if (d.startsWith('0')) d = '20' + d.slice(1)
  else if (d.length === 10 && d.startsWith('1')) d = '20' + d
  return /^20\d{9,10}$/.test(d) ? d : null
}
const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h) }
const KEY = 'ava_bc_sent'
const readSent = (k) => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o.k === k ? o.ids || [] : [] } catch { return [] } }

function Inner() {
  const { all, linked } = useMembers()
  const [text, setText] = useState(() => { try { return localStorage.getItem('ava_bc_text') || '' } catch { return '' } })
  const [link, setLink] = useState(() => { try { return localStorage.getItem('ava_bc_link') || '' } catch { return '' } })
  const [aud, setAud] = useState('all')
  const [onlyApp, setOnlyApp] = useState(false)
  const [q, setQ] = useState('')
  const [pick, setPick] = useState(() => new Set())
  const [msgDone, setMsgDone] = useState('')
  const body = [text.trim(), link.trim()].filter(Boolean).join('\n')
  const k = hash(body)
  const [sent, setSent] = useState(() => readSent(k))
  const save = (t, l) => { try { localStorage.setItem('ava_bc_text', t); localStorage.setItem('ava_bc_link', l) } catch { /* ignore */ } }
  const sortedAll = useMemo(() => [...all].sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar')), [all])
  const pool = onlyApp ? sortedAll.filter((m) => linked.has(m.id)) : sortedAll
  const shownPick = pool.filter((m) => !q.trim() || [m.full_name, m.phone].some((x) => (x || '').includes(q.trim())))
  const recips = aud === 'all' ? pool : pool.filter((m) => pick.has(m.id))
  const msgFor = (m) => body.replace(/\{الاسم\}/g, (m.full_name || '').trim().split(/\s+/)[0] || '')
  const mark = (id) => {
    const ids = sent.includes(id) ? sent : [...sent, id]
    setSent(ids)
    try { localStorage.setItem(KEY, JSON.stringify({ k, ids })) } catch { /* ignore */ }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(body); setMsgDone('اتنسخت ✓') } catch { setMsgDone('مقدرتش أنسخ، انسخها يدوي') }
    setTimeout(() => setMsgDone(''), 2500)
  }
  const onText = (v) => { setText(v); save(v, link); setSent(readSent(hash([v.trim(), link.trim()].filter(Boolean).join('\n')))) }
  const onLink = (v) => { setLink(v); save(text, v); setSent(readSent(hash([text.trim(), v.trim()].filter(Boolean).join('\n')))) }
  const togglePick = (id) => setPick((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const done = recips.filter((m) => sent.includes(m.id)).length

  return (
    <div className="stack gap12">
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>📣 الرسالة</b>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>بتتبعت من واتساب بتاعك أنت لكل عضو برقمه (مجاناً)، بضغطة واحدة لكل عضو. تقدر تكتب {'{الاسم}'} في الرسالة وهيتبدل باسم العضو الأول.</p>
        <textarea className="input" rows={5} value={text} onChange={(e) => onText(e.target.value)} placeholder="اكتب الرسالة هنا" style={{ resize: 'vertical' }} />
        <input className="input" dir="ltr" type="url" value={link} onChange={(e) => onLink(e.target.value)} placeholder="رابط (اختياري): لينك أو رابط صورة" />
        <span className="small muted">الصورة: حط رابطها هنا وهتظهر في واتساب كمعاينة. ولو عايز ترفق صورة نفسها، ابعتها بنفسك من واتساب بعد الرسالة.</span>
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
        <label className="small row gap8" style={{ alignItems: 'center' }}><input type="checkbox" checked={onlyApp} onChange={(e) => setOnlyApp(e.target.checked)} /> اللي دخلوا التطبيق بس ({sortedAll.filter((m) => linked.has(m.id)).length})</label>
        {aud === 'pick' && (
          <div className="stack gap8">
            <input className="input" type="search" placeholder="ابحث بالاسم أو الرقم" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="row gap8" style={{ flexWrap: 'wrap' }}>
              <Btn onClick={() => setPick((s) => new Set([...s, ...shownPick.map((m) => m.id)]))}>اختار المعروضين</Btn>
              <Btn onClick={() => setPick(new Set())}>مسح الاختيار</Btn>
            </div>
            <div className="stack gap8" style={{ maxHeight: 260, overflowY: 'auto' }}>
              {shownPick.map((m) => (
                <label key={m.id} className="small row gap8" style={{ alignItems: 'center' }}><input type="checkbox" checked={pick.has(m.id)} onChange={() => togglePick(m.id)} /> {m.full_name}</label>
              ))}
              {!shownPick.length && <span className="small muted">لا يوجد أعضاء.</span>}
            </div>
          </div>
        )}
      </section>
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
    </div>
  )
}
export const BroadcastTab = Inner
