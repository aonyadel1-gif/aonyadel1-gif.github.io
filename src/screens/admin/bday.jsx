// تبويب «عيد الميلاد اليومي» في لوحة الأمين
// =====================================
// ١) قايمة اللي عيد ميلادهم النهارده بتتجهّز لوحدها كل يوم في وقت ثابت (افتراضي ٨ الصبح،
//    والأمين بيغيّره من هنا). القايمة محسوبة من تاريخ الميلاد نفسه، فمفيش حاجة تتنسى.
// ٢) الأمين يختار مين، ويكتب الرسالة بنفسه، ويبعت: بتوصل في صندوق إشعارات كل عضو وعلى الموبايل.
// ٣) سجل كامل: كل رسالة اتبعتت امتى وبأي نص، ومين شافها والساعة كام، مع تعديل ومسح.
// ٤) تهاني الأعضاء: الأمين يشوف كل التهاني، ويعدّل نصها أو يخفيها أو يمسحها، ويشوف مين وصله.
// مفيش أي شاشة أو وظيفة قديمة اتلمست — ده تبويب جديد بيقرا ويكتب في نفس الجداول.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useStore } from '../../lib/store.jsx'
import { Btn, Loading, ask } from './kit.jsx'
import {
  PREP_KEY, PREP_DEF, cairoDay, hm12, stamp, prepTime, prepReady, ageToday, num,
  bdayPeople, memberNames, feed, sendBdays, editNotifs, deleteNotifs, memberPoster,
  allWishes, editWish, hideWish, delWish, saveSetting,
} from '../../lib/bday.js'
import { firstName, birthdayPushTitle, birthdayPushBody, birthdayWish } from '../../lib/wording.js'
import { groupsForYear, openGroup } from '../../lib/groups.js'

const SEC = [
  ['send', '✍️ الإرسال'],
  ['log', '📋 السجل'],
  ['wish', '💌 تهاني الأعضاء'],
  ['msg', '📣 رسايل الإدارة'],
]

export function BdayTab({ initial = 'send', only = null, hidePrep = false }) {
  const { S } = useStore()
  const [sec, setSec] = useState(initial)
  // only: لو الصفحة الموحّدة طلبت أقسام معيّنة بس، بنعرضها مفتوحة من غير شريط تنقّل
  const onlyList = Array.isArray(only) && only.length ? only : null
  const shown = (k) => (onlyList ? onlyList.includes(k) : sec === k)
  const [time, setTime] = useState(() => prepTime(S))
  const [people, setPeople] = useState([])
  const [names, setNames] = useState({})
  const [notifs, setNotifs] = useState([])
  const [wishes, setWishes] = useState([])
  const [picked, setPicked] = useState({})
  const [text, setText] = useState(() => String(S?.bday_msg_default || ''))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [miss, setMiss] = useState(false)
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState('')
  const today = cairoDay()

  const reload = useCallback(async () => {
    setLoading(true)
    const [pp, nm, fd, ws] = await Promise.all([bdayPeople(), memberNames(), feed(), allWishes()])
    setPeople(pp)
    setNames(nm)
    setNotifs(fd)
    setWishes(ws)
    setLoading(false)
  }, [])
  useEffect(() => { reload() }, [reload])

  const ready = prepReady({ [PREP_KEY]: time })
  const chosen = people.filter((m) => picked[m.id])
  const sentToday = useMemo(() => {
    const s = new Set()
    notifs.forEach((n) => { if (n.kind === 'bday' && cairoDay(new Date(n.created_at)) === today) s.add(n.member_id) })
    return s
  }, [notifs, today])

  // كل ضغطة إرسال = دفعة واحدة، وبنعرضها في السجل مجمّعة
  const batches = useMemo(() => {
    const g = {}
    notifs.forEach((n) => {
      if (n.kind !== 'bday') return
      const k = String(n.ref_key || n.id).split(':').slice(0, 2).join(':')
      ;(g[k] = g[k] || []).push(n)
    })
    return Object.entries(g)
      .map(([key, rows]) => ({ key, rows }))
      .sort((a, b) => new Date(b.rows[0].created_at) - new Date(a.rows[0].created_at))
  }, [notifs])

  // رسايل الإدارة: بتتجمّع بنفس العنوان ونفس الدقيقة (الصفوف القديمة مش متجمّعة في دفعات)
  const msgs = useMemo(() => {
    const g = {}
    notifs.forEach((n) => {
      if (n.kind !== 'manual') return
      const k = String(n.title || '') + '|' + String(n.created_at || '').slice(0, 16)
      ;(g[k] = g[k] || []).push(n)
    })
    return Object.values(g).sort((a, b) => new Date(b[0].created_at) - new Date(a[0].created_at)).slice(0, 20)
  }, [notifs])

  const wishRead = useMemo(() => {
    const m = {}
    notifs.forEach((n) => { if (n.kind === 'bwish' && n.ref_key) m[String(n.ref_key)] = n.read_at })
    return m
  }, [notifs])

  const saveTime = async () => {
    const ok = await saveSetting(PREP_KEY, time)
    setMsg(ok ? `✅ القايمة هتتجهّز كل يوم الساعة ${hm12(time)}` : 'ماتحفظش الوقت، جرّب تاني')
  }

  const send = async () => {
    setMsg('')
    if (!chosen.length) return setMsg('اختار عضو واحد على الأقل')
    if (!(await ask(`تبعت التهنئة لـ ${chosen.length} عضو؟\nهتوصل في صندوق إشعارات كل واحد، وعلى الموبايل لو مفعّل.`))) return
    setBusy(true)
    try {
      const r = await sendBdays(chosen, text)
      if (r.error) throw new Error(r.error)
      setMsg(`✅ اتبعتت لـ ${r.ok} عضو${r.pushed ? ` · ${r.pushed} منهم على الموبايل` : ''}`)
      setPicked({})
      setText('')
      await reload()
    } catch (e) {
      setMsg('حصل خطأ: ' + (e.message || 'جرّب تاني'))
    }
    setBusy(false)
  }

  const editBatch = async (rows) => {
    const first = rows[0]
    const nt = window.prompt('عنوان الرسالة', first.title || '')
    if (nt == null) return
    const nb = window.prompt('نص الرسالة', first.body || '')
    if (nb == null) return
    try {
      await editNotifs(rows.map((r) => r.id), nt, nb)
      await reload()
    } catch (e) {
      setMiss(true)
      window.alert('التعديل محتاج ملف الـ SQL: ' + (e.message || ''))
    }
  }

  const removeBatch = async (rows, label) => {
    if (!(await ask(`مسح "${label}"؟ هتختفي من صندوق الأعضاء ومش هينفع ترجع.`))) return
    try {
      await deleteNotifs(rows.map((r) => r.id))
      await reload()
    } catch (e) {
      setMiss(true)
      window.alert('المسح محتاج ملف الـ SQL: ' + (e.message || ''))
    }
  }

  const member = (id) => names[id] || 'عضو'

  // مشاركة بوستر عضو مع النص: share sheet بالصورة، ولو مش مدعوم ينزّل الصورة وينسخ النص ويفتح جروب فرقته
  const shareOne = async (m) => {
    const gs = groupsForYear(m.year)
    const grp = gs.length === 2 ? gs[1] : gs[0]
    const msg = '@ \n' + birthdayWish(m)
    try {
      const url = await memberPoster(m.id)
      if (url) {
        const blob = await (await fetch(url)).blob()
        const file = new File([blob], 'birthday.png', { type: blob.type || 'image/png' })
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: '🎂 عيد ميلاد', text: msg })
          return
        }
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = 'birthday.png'
        a.click()
      }
      try { await navigator.clipboard.writeText(msg) } catch { /* الكليبورد مقفول */ }
      setMsg(url ? 'الصورة اتنزلت والنص اتنسخ — ارفقها وابعتها في الجروب' : 'مفيش بوستر للعضو ده — النص اتنسخ')
      if (grp) openGroup(grp.url)
    } catch {
      /* المستخدم لغى */
    }
  }

  return (
    <div className="stack gap12">
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        {!onlyList && SEC.map(([k, l]) => (
          <button key={k} type="button" className={`chip ${sec === k ? 'on' : ''}`} aria-pressed={sec === k} onClick={() => setSec(k)}>{l}</button>
        ))}
        <Btn onClick={reload}>{loading ? '…' : '🔄 تحديث'}</Btn>
      </div>

      {miss && (
        <p className="small" style={{ margin: 0, color: 'var(--danger)' }}>
          التعديل والمسح والرد محتاجين لصقة SQL مرة واحدة: <code>docs/sql/2027-01-01-birthday-daily.sql</code>
        </p>
      )}

      {shown('send') && (
        <>
          {!hidePrep && <section className="card stack gap8" style={{ padding: 14 }}>
            <b>⏰ وقت تجهيز القايمة اليومي</b>
            <p className="small muted" style={{ margin: 0 }}>
              كل يوم في الوقت ده التطبيق بيجهّز قايمة اللي عيد ميلادهم النهارده، وبيظهر للأمين كارت في الرئيسية.
            </p>
            <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <input className="input" type="time" dir="ltr" value={time} onChange={(e) => setTime(e.target.value || PREP_DEF)} style={{ maxWidth: 140 }} aria-label="وقت التجهيز" />
              <Btn kind="p" onClick={saveTime}>حفظ الوقت</Btn>
              <span className="small muted">{ready ? `✅ قايمة النهارده جاهزة (${hm12(time)})` : `⏳ هتتجهّز الساعة ${hm12(time)}`}</span>
            </div>
          </section>}

          <section className="card stack gap8" style={{ padding: 14 }}>
            <div className="row between" style={{ alignItems: 'center' }}>
              <b>🎂 عيد ميلاد النهارده ({num(people.length)})</b>
              {!!people.length && (
                <Btn onClick={() => setPicked(Object.fromEntries(people.filter((m) => !sentToday.has(m.id)).map((m) => [m.id, true])))}>
                  اختيار الباقي
                </Btn>
              )}
            </div>
            <Loading loading={loading} />
            {!loading && !people.length && <p className="small muted" style={{ margin: 0 }}>مفيش عيد ميلاد النهارده.</p>}
            {people.map((m) => (
              <div key={m.id} className="stack gap8" style={{ borderTop: '1px solid var(--line, rgba(0,0,0,.08))', paddingTop: 8, opacity: sentToday.has(m.id) ? 0.7 : 1 }}>
                <div className="row gap8" style={{ alignItems: 'center' }}>
                  <input type="checkbox" checked={Boolean(picked[m.id])} onChange={(e) => setPicked((p) => ({ ...p, [m.id]: e.target.checked }))} aria-label={m.full_name} />
                  <b className="small" style={{ flex: 1, minWidth: 0 }}>{m.full_name}</b>
                  {sentToday.has(m.id) && <span className="chip on" style={{ height: 22, fontSize: 11, flex: 'none' }}>اتبعتله</span>}
                </div>
                <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap', paddingInlineStart: 24 }}>
                  {m.birth_date ? <span className="small muted">{num(ageToday(m.birth_date))} سنة</span> : null}
                  {m.phone ? (
                    <>
                      <span className="small muted" dir="ltr">{m.phone}</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ padding: '2px 8px', minHeight: 0, height: 'auto', fontSize: 12 }}
                        aria-label="نسخ الرقم"
                        onClick={async () => { try { await navigator.clipboard.writeText(String(m.phone)); setMsg(`اتنسخ رقم ${firstName({ full_name: m.full_name })}`) } catch { setMsg('مقدرتش أنسخ الرقم') } }}
                      >📋 نسخ</button>
                    </>
                  ) : null}
                  <Btn onClick={() => shareOne(m)}>📤 شير</Btn>
                </div>
              </div>
            ))}
          </section>

          {!!people.length && (
            <section className="card stack gap8" style={{ padding: 14 }}>
              <b>✍️ الرسالة</b>
              <textarea
                className="input"
                rows={3}
                dir="auto"
                style={{ height: 'auto', padding: 12 }}
                placeholder="اكتب تهنئتك هنا… (لو سيبتها فاضية هيتبعت النص الافتراضي)"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <p className="small muted" style={{ margin: 0 }}>
                {`{الاسم} بتتحوّل لاسم كل واحد. العنوان: ${chosen[0] ? birthdayPushTitle(chosen[0]) : 'كل سنة وإنت طيب يا …'}`}
              </p>
              <p className="small muted" style={{ margin: 0 }}>
                {`النص اللي هيوصل: ${(chosen[0] ? String(text || '').replace(/\{(الاسم|name)\}/g, firstName(chosen[0])) || birthdayPushBody(chosen[0]) : String(text || '') || 'كل سنة وإنت طيب…')}`}
              </p>
              <Btn kind="p" disabled={busy || !chosen.length} onClick={send}>
                {busy ? '...' : `إرسال للمختارين (${num(chosen.length)})`}
              </Btn>
              {msg && <p className="small" style={{ margin: 0, color: msg.startsWith('✅') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
            </section>
          )}
        </>
      )}

      {shown('log') && (
        <>
          <b>📋 سجل رسايل عيد الميلاد</b>
          {!batches.length && <p className="small muted">لسه مفيش رسايل عيد ميلاد اتبعتت من هنا.</p>}
          {batches.map(({ key, rows }) => {
            const seen = rows.filter((r) => r.read_at).length
            const first = rows[0]
            const isOpen = open === key
            return (
              <div key={key} className="card stack gap8" style={{ padding: 12 }}>
                <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
                  <b className="small">{stamp(first.created_at)}</b>
                  <span className="small muted">{num(rows.length)} عضو · {num(seen)} شافوها</span>
                </div>
                <div className="small" style={{ whiteSpace: 'pre-line' }}>{first.title}<br />{first.body}</div>
                {(() => {
                  const day = cairoDay(new Date(first.created_at))
                  const ws = wishes.filter((w) => cairoDay(new Date(w.created_at)) === day)
                  const rp = ws.filter((w) => w.reply).length
                  if (!ws.length) return null
                  return <div className="small muted">💌 {num(ws.length)} تهنئة من الأعضاء في نفس اليوم · {num(rp)} منها اترد عليها</div>
                })()}
                <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                  <Btn onClick={() => setOpen(isOpen ? '' : key)}>{isOpen ? 'إخفاء الأسماء' : 'مين شاف ومين لأ'}</Btn>
                  <Btn onClick={() => editBatch(rows)}>تعديل النص</Btn>
                  <Btn onClick={() => removeBatch(rows, first.title || 'الرسالة')}>مسح</Btn>
                </div>
                {isOpen && (
                  <div className="stack gap8" style={{ borderTop: '1px solid var(--line, rgba(0,0,0,.08))', paddingTop: 8 }}>
                    {rows.map((r) => (
                      <div key={r.id} className="row between small" style={{ alignItems: 'center' }}>
                        <span>{member(r.member_id)}</span>
                        <span className="muted">{r.read_at ? `✅ شافها ${stamp(r.read_at)}` : '⏳ لسه ما فتحهاش'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </>
      )}

      {shown('wish') && (
        <>
          <b>💌 تهاني الأعضاء ({num(wishes.length)})</b>
          <p className="small muted" style={{ margin: 0 }}>كل تهنئة بتوصل لصاحب عيد الميلاد في إشعاراته، وهو اللي يرد عليها من التطبيق.</p>
          {!wishes.length && <p className="small muted">لسه مفيش تهاني.</p>}
          {wishes.map((w) => {
            const rd = wishRead['bwish:' + w.id]
            return (
              <div key={w.id} className="card stack gap8" style={{ padding: 12, opacity: w.hidden ? 0.6 : 1 }}>
                <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
                  <b className="small">{w.author_first || 'عضو'} → {member(w.poster_member_id)}</b>
                  <span className="small muted">{stamp(w.created_at)}</span>
                </div>
                <div className="small" style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{w.body}</div>
                {w.reply && (
                  <div className="small" style={{ borderInlineStart: '3px solid var(--gold)', paddingInlineStart: 8 }}>
                    <b>رد {firstName({ full_name: member(w.poster_member_id) })}:</b> {w.reply}
                  </div>
                )}
                <div className="row between" style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="small muted">{rd ? `✅ صاحب العيد شافها ${stamp(rd)}` : '⏳ صاحب العيد لسه ما فتحهاش'}</span>
                  <span className="row gap8" style={{ flexWrap: 'wrap' }}>
                    <Btn onClick={async () => {
                      const nb = window.prompt('عدّل نص التهنئة (لحد 200 حرف)', w.body)
                      if (nb == null) return
                      const v = nb.trim()
                      if (!v || v.length > 200) return window.alert('اكتب تهنئة من ١ لـ ٢٠٠ حرف')
                      try { await editWish(w.id, v); await reload() } catch (e) { window.alert(e.message || 'حصل خطأ') }
                    }}>تعديل</Btn>
                    <Btn onClick={async () => { try { await hideWish(w.id, !w.hidden); await reload() } catch (e) { window.alert(e.message || 'حصل خطأ') } }}>{w.hidden ? 'إظهار' : 'إخفاء'}</Btn>
                    <Btn onClick={async () => {
                      if (!(await ask('حذف التهنئة دي؟'))) return
                      try { await delWish(w.id); await reload() } catch (e) { window.alert(e.message || 'حصل خطأ') }
                    }}>حذف</Btn>
                  </span>
                </div>
              </div>
            )
          })}
        </>
      )}

      {shown('msg') && (
        <>
          <b>📣 رسايل الإدارة</b>
          <p className="small muted" style={{ margin: 0 }}>آخر الرسايل اللي اتبعتت من «إرسال رسالة»، ومين شافها والساعة كام.</p>
          {!msgs.length && <p className="small muted">لسه مفيش رسايل إدارة.</p>}
          {msgs.map((rows) => {
            const seen = rows.filter((r) => r.read_at).length
            const key = String(rows[0].title || '') + rows[0].created_at
            const isOpen = open === key
            return (
              <div key={key} className="card stack gap8" style={{ padding: 12 }}>
                <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
                  <b className="small">{rows[0].title}</b>
                  <span className="small muted">{num(rows.length)} عضو · {num(seen)} شافوها</span>
                </div>
                {rows[0].body && <div className="small" style={{ whiteSpace: 'pre-line' }}>{rows[0].body}</div>}
                <span className="small muted">{stamp(rows[0].created_at)}</span>
                <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                  <Btn onClick={() => setOpen(isOpen ? '' : key)}>{isOpen ? 'إخفاء الأسماء' : 'مين شاف ومين لأ'}</Btn>
                  <Btn onClick={() => editBatch(rows)}>تعديل النص</Btn>
                  <Btn onClick={() => removeBatch(rows, rows[0].title || 'الرسالة')}>مسح</Btn>
                </div>
                {isOpen && (
                  <div className="stack gap8" style={{ borderTop: '1px solid var(--line, rgba(0,0,0,.08))', paddingTop: 8 }}>
                    {rows.map((r) => (
                      <div key={r.id} className="row between small" style={{ alignItems: 'center' }}>
                        <span>{member(r.member_id)}</span>
                        <span className="muted">{r.read_at ? `✅ شافها ${stamp(r.read_at)}` : '⏳ لسه ما فتحهاش'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}
