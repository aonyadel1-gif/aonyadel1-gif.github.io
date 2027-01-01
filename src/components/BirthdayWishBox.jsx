// كارت عيد الميلاد في الرئيسية (للأعضاء)
// ==================================
// ١) اللي عيد ميلادهم النهارده: تهنئة سريعة أو كلام من عندك — التهنئة بتوصل لصاحب العيد
//    في إشعاراته (والتريجر في السيرفر بيحطها في صندوقه أول ما تتكتب).
// ٢) لو النهارده عيد ميلادك: التهاني اللي وصلتك، وترد على كل واحدة، والرد بيوصل لصاحب التهنئة.
// ٣) مشاركة البوستر على واتساب: الصورة + النص مع بعض، وزرار يفتح جروب فرقتك.
//    المنشن (@) في واتساب مفيش تطبيق يقدر يكتبه بدالك — بيتكتب بإيدك في المحادثة.
import { useCallback, useEffect, useState } from 'react'
import { supabase, isConfigured } from '../lib/supabase.js'
import { useMe } from '../lib/member.js'
import { useStore } from '../lib/store.jsx'
import { byGender, firstName, birthdayWish } from '../lib/wording.js'
import { groupsForYear, openGroup } from '../lib/groups.js'
import { myReceived, mySent, addWish, replyWish, prepReady, bdayPeople, feed, cairoDay, num } from '../lib/bday.js'
import { setPendingAdminTab } from '../lib/adminnav.js'

const MSG = {
  ok: '',
  self: 'مينفعش تهنّي نفسك',
  limit: 'وصلت للحد الأقصى النهارده',
  closed: 'التهنئة مقفولة',
  bad: 'اكتب تهنئة قصيرة (لحد ٢٠٠ حرف)',
  no: 'لازم تسجل دخول الأول',
}

// بوسترات النهارده من الدالة الموجودة (نفس اللي بيستخدمها باقي التطبيق)
async function board() {
  const { data, error } = await supabase.rpc('birthday_board')
  if (error) throw error
  return data || []
}

export default function BirthdayWishBox({ onNotify }) {
  const { me } = useMe()
  const { S } = useStore()
  const [rows, setRows] = useState([])
  const [got, setGot] = useState([])
  const [sent, setSent] = useState([])
  const [open, setOpen] = useState('')
  const [text, setText] = useState('')
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')
  const [poster, setPoster] = useState('')
  const [canShare, setCanShare] = useState(false) // المشاركة في جروب الدفعة للخدام والأمناء بس

  const load = useCallback(async () => {
    if (!isConfigured || !supabase) return
    try {
      const b = await board()
      setRows(b)
      const mine = b.find((x) => x.is_own)
      if (mine?.photo_path) {
        const s = await supabase.storage.from('birthday-private').createSignedUrl(mine.photo_path, 600)
        if (s?.data?.signedUrl) setPoster(s.data.signedUrl)
      }
      const [g, s2] = await Promise.all([myReceived(), mySent()])
      setGot(g)
      setSent(s2)
    } catch {
      /* الدالة لسه ما اتنفذتش في السيرفر — الكارت مش بيظهر */
    }
  }, [])
  useEffect(() => { load() }, [load])
  // الخادم أو الأمين بس هما اللي بيشوفوا زرار المشاركة في جروب الدفعة
  useEffect(() => {
    if (!isConfigured || !supabase) return
    let alive = true
    ;(async () => {
      try {
        const [a, p] = await Promise.all([supabase.rpc('is_amin'), supabase.rpc('my_perms')])
        if (alive) setCanShare(a?.data === true || p?.data != null)
      } catch {
        /* عضو عادي */
      }
    })()
    return () => { alive = false }
  }, [])

  const mine = rows.find((x) => x.is_own)
  const others = rows.filter((x) => !x.is_own)
  if (!isConfigured || S?.hide_bday === '1' || (!rows.length && !sent.length)) return null

  const wish = async (m) => {
    const body = text.trim()
    if (!body) return
    setBusy(m.member_id)
    setNote('')
    try {
      const r = await addWish(m.member_id, body)
      if (r === 'ok') {
        setText('')
        setOpen('')
        onNotify?.(`اتبعتت تهنيتك لـ ${firstName({ full_name: m.name })} 🎉`)
        await load()
      } else {
        setNote(MSG[r] || 'حصلت مشكلة، جرّب تاني')
      }
    } catch {
      setNote('حصلت مشكلة، جرّب تاني')
    }
    setBusy('')
  }

  const doReply = async (w) => {
    const body = reply.trim()
    if (!body) return
    setBusy(w.id)
    setNote('')
    try {
      const r = await replyWish(w.id, body)
      if (r === 'ok') {
        setReply('')
        setOpen('')
        onNotify?.('وصل ردك لصاحب التهنئة 💬')
        await load()
      } else {
        setNote(r === 'bad' ? 'اكتب رد قصير (لحد ٣٠٠ حرف)' : 'الرد محتاج ملف الـ SQL في السيرفر')
      }
    } catch {
      setNote('حصلت مشكلة، جرّب تاني')
    }
    setBusy('')
  }

  // جروب الدفعة: لو الفرقة معروفة بنفتح جروبها، ولو مش معروفة بنفتح الجروب العام (مش جروب فرقة تانية)
  const gs = groupsForYear(me?.year)
  const grp = gs.length === 2 ? gs[1] : gs[0]

  // مشاركة البوستر نفسه مع النص: share sheet فيه الملف، وواتساب يفتح وهو يختار الجروب
  const sharePoster = async (extra) => {
    const msg = '@ \n' + (extra || birthdayWish(me || {}))
    const title = '🎂 عيد ميلاد'
    try {
      if (poster) {
        const blob = await (await fetch(poster)).blob()
        const file = new File([blob], 'birthday.png', { type: blob.type || 'image/png' })
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title, text: msg })
          return
        }
        // المتصفح مش بيدعم مشاركة الملفات: ننزّل الصورة وننسخ النص ونفتح الجروب
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = 'birthday.png'
        a.click()
        try { await navigator.clipboard.writeText(msg) } catch { /* الكليبورد مقفول */ }
        onNotify?.('الصورة اتنزلت — ارفقها من المعرض والنص متسخ')
        if (grp) openGroup(grp.url)
        return
      }
      // مفيش بوستر متاح: ننسخ النص ونفتح الجروب
      await navigator.clipboard.writeText(msg)
      onNotify?.('مفيش بوستر ليك لسه — النص اتنسخ وافتح الجروب')
      if (grp) openGroup(grp.url)
    } catch {
      /* المستخدم لغى الشير */
    }
  }

  // المشاركة: النص اللي بيبدأ بـ @ بيتنسخ على الكليبورد، وبعدها بنفتح جروب دفعة العضو على طول
  const share = async () => {
    const msg = '@ \n' + birthdayWish(me || {})
    try {
      await navigator.clipboard.writeText(msg)
      onNotify?.('النص اتنسخ — الصقه في واتساب واختار الاسم')
    } catch {
      onNotify?.('مقدرتش أنسخ النص — انسخه من الشاشة')
    }
    if (grp) openGroup(grp.url)
  }

  return (
    <section id="n-bday" className="card stack gap8" style={{ padding: 14, marginTop: 18, scrollMarginTop: 70 }}>
      {mine && (
        <>
          <b className="small">🎂 عيد ميلادك النهارده</b>
          <p className="small" style={{ margin: 0 }}>
            {byGender(me || {}, 'كل سنة وإنت طيب يا ', 'كل سنة وإنتِ طيبة يا ')}
            <b>{firstName({ full_name: mine.name })}</b> 🎉
          </p>
          {canShare && (
            <>
              <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-gold btn-sm" onClick={sharePoster}>🖼️ ابعت البوستر مع الكلام</button>
                <button type="button" className="btn btn-sm" onClick={share}>💬 جروب {gs.length === 2 ? grp.label.replace('جروب ', '') : 'الأسرة'}</button>
              </div>
              <p className="small muted" style={{ margin: 0 }}>
                «ابعت البوستر» بيفتح مشاركة واتساب بالصورة والنص مع بعض وبتختار الجروب بنفسك. «جروب …» بينسخ النص ويفتح الجروب على طول. في الحالتين النص بيبدأ بـ @ — الصقه واختار اسمك عشان المنشن يتم.
              </p>
              <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap', background: 'var(--surface2, rgba(0,0,0,.04))', borderRadius: 10, padding: '8px 10px' }}>
                <span className="small"><b>{gs.length === 2 ? grp.label : 'الجروب العام'}</b></span>
                {me?.phone ? <span className="small" dir="ltr">{me.phone}</span> : null}
                {me?.phone ? (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={async () => { try { await navigator.clipboard.writeText(String(me.phone)); onNotify?.('اتنسخ رقمك — اعمله منشن في واتساب') } catch { onNotify?.('مقدرتش أنسخ الرقم') } }}
                  >
                    نسخ الرقم
                  </button>
                ) : null}
              </div>
            </>
          )}
          <b className="small" style={{ marginTop: 8 }}>💌 تهاني وصلتك {got.length ? `(${num(got.length)})` : ''}</b>
          {!got.length && <span className="small muted">لسه محدش كتبلك تهنئة النهارده.</span>}
          {got.map((w) => (
            <div key={w.id} className="small" style={{ background: 'var(--surface2, rgba(0,0,0,.04))', borderRadius: 10, padding: '8px 10px' }}>
              <div className="row between" style={{ alignItems: 'flex-start', gap: 8 }}>
                <span style={{ flex: 1 }}><b>{w.author_first}</b>: <span style={{ whiteSpace: 'pre-line' }}>{w.body}</span></span>
                {canShare && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ whiteSpace: 'nowrap', flex: 'none' }}
                    onClick={() => sharePoster(`${w.body}\n— ${w.author_first}`)}
                    aria-label="شارك التهنئة"
                  >
                    📤 شير
                  </button>
                )}
              </div>
              {w.reply ? (
                <div style={{ marginTop: 6, borderInlineStart: '3px solid var(--gold)', paddingInlineStart: 8 }}>
                  <b>ردك:</b> {w.reply}
                </div>
              ) : (
                <div style={{ marginTop: 6 }}>
                  {open === w.id ? (
                    <div className="row gap8" style={{ alignItems: 'center' }}>
                      <input
                        className="input"
                        dir="auto"
                        maxLength={300}
                        value={reply}
                        onChange={(e) => setReply(e.target.value)}
                        placeholder="اكتب ردك"
                        aria-label="رد على التهنئة"
                        style={{ flex: 1 }}
                      />
                      <button type="button" className="btn btn-sm btn-p" disabled={busy === w.id || !reply.trim()} onClick={() => doReply(w)}>رد</button>
                    </div>
                  ) : (
                    <button type="button" className="btn btn-sm" onClick={() => { setOpen(w.id); setReply(''); setNote('') }}>💬 رد</button>
                  )}
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {!!others.length && (
        <>
          <b className="small">🎈 عيد ميلاد النهارده</b>
          {others.map((m) => (
            <div key={m.member_id} className="stack gap8" style={{ borderTop: '1px solid var(--line, rgba(0,0,0,.08))', paddingTop: 8 }}>
              <b className="small">{m.name}</b>
              <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-gold btn-sm" style={{ whiteSpace: 'nowrap' }} disabled={busy === m.member_id} onClick={() => wish(m)}>🎉 تهنئة سريعة</button>
                <button type="button" className="btn btn-sm" style={{ whiteSpace: 'nowrap' }} onClick={() => { setOpen(open === m.member_id ? '' : m.member_id); setText(''); setNote('') }}>✍️ اكتب</button>
              </div>
              {open === m.member_id && (
                <div className="row gap8" style={{ alignItems: 'center' }}>
                  <input
                    className="input"
                    dir="auto"
                    maxLength={200}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="اكتب تهنئتك"
                    aria-label="نص التهنئة"
                    style={{ flex: 1 }}
                  />
                  <button type="button" className="btn btn-sm btn-p" disabled={busy === m.member_id || !text.trim()} onClick={() => wish(m)}>إرسال</button>
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {!!sent.length && (
        <>
          <b className="small" style={{ marginTop: 10 }}>✍️ تهاني كتبتها</b>
          {sent.map((w) => (
            <div key={w.id} className="small" style={{ background: 'var(--surface2, rgba(0,0,0,.04))', borderRadius: 10, padding: '8px 10px' }}>
              <div className="muted">{w.to_name} · {new Date(w.created_at).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short' })}</div>
              <div style={{ whiteSpace: 'pre-line' }}>{w.body}</div>
              {w.reply && (
                <div style={{ marginTop: 6, borderInlineStart: '3px solid var(--gold)', paddingInlineStart: 8 }}>
                  <b>رد {firstName({ full_name: w.to_name })}:</b> {w.reply}
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {note && <p className="small" style={{ margin: 0, color: 'var(--danger)' }} role="alert">{note}</p>}
    </section>
  )
}

// كارت الأمين في الرئيسية: «القايمة اتجهّزت، ابعت التهنئة»
export function BdayAdminCard({ onOpen }) {
  const { isAdmin, S } = useStore()
  const [n, setN] = useState(0)
  const [left, setLeft] = useState(0)
  const ready = prepReady(S)
  useEffect(() => {
    if (!isAdmin || !isConfigured) return
    let alive = true
    ;(async () => {
      try {
        const [people, f] = await Promise.all([bdayPeople(), feed(200)])
        const today = cairoDay()
        const sent = new Set(
          f.filter((x) => x.kind === 'bday' && cairoDay(new Date(x.created_at)) === today).map((x) => x.member_id),
        )
        if (!alive) return
        setN(people.length)
        setLeft(people.filter((m) => !sent.has(m.id)).length)
      } catch {
        /* مش مشكلة — الكارت مش أساسي */
      }
    })()
    return () => { alive = false }
  }, [isAdmin])
  if (!isAdmin || !n || !ready || !left) return null
  return (
    <button
      type="button"
      className="card row between press"
      style={{ padding: '14px 16px', width: '100%', textAlign: 'start', marginTop: 12 }}
      onClick={() => { setPendingAdminTab('bdc'); onOpen?.('adminPanel') }}
    >
      <span className="row gap12" style={{ alignItems: 'center' }}>
        <span className="av" style={{ width: 44, height: 44, background: 'var(--gold-soft)' }} aria-hidden="true">🎂</span>
        <span>
          <b className="small" style={{ display: 'block' }}>عيد ميلاد النهارده: {num(n)}</b>
          <span className="small muted">{num(left)} لسه ما اتبعتلهمش تهنئة — اضغط تبعت</span>
        </span>
      </span>
      <span className="small" style={{ color: 'var(--gold-text)', fontWeight: 700 }}>ابعت</span>
    </button>
  )
}
