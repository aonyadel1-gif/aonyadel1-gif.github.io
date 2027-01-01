import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { useCdOn, occasionTarget } from '../lib/countdowns.js'
import Countdown, { BigCountdown, Cd, startsAtOf } from '../components/Countdown.jsx'
import { demo, load, eventFromRow } from '../lib/data.js'
import { readCache, writeCache } from '../lib/net.js'
import { Icon, BackBtn, Avatar, Skeleton, EmptyState, ErrorState, useOnline } from '../components/ui.jsx'
import { useMe } from '../lib/member.js'
import StoryCard from '../components/StoryCard.jsx'
import StoriesBar from '../components/StoriesBar.jsx'
import { useVerseOfDay } from '../lib/verses.js'
import { CustomSections } from './Sections.jsx'
import { supabase, isConfigured } from '../lib/supabase.js'
import { makeVersePoster, POSTER_STYLES } from '../lib/versePoster.js'
import { makeWishCard } from '../lib/wishCard.js'
import { useUnread, refreshUnread } from '../lib/notif.js'
import NotifPrompt from '../components/NotifPrompt.jsx'
import PushOnboard from '../components/PushOnboard.jsx'
import MyReminders from '../components/MyReminders.jsx'
import NeedCard from '../components/NeedCard.jsx'
import { setPendingAdminTab } from '../lib/adminnav.js'
import { groupsForYear } from '../lib/groups.js'
import { FT, isOn } from '../lib/features.js'
import { media } from '../lib/settings.js'
import AttReminder from '../components/AttReminder.jsx'
import MonthlyBoard from '../components/MonthlyBoard.jsx'
import MyTools from '../components/MyTools.jsx'
import XmasCard from '../components/XmasCard.jsx'
import { XMAS_MARK } from '../lib/xmasCard.js'
import BirthdayWishBox, { BdayAdminCard } from '../components/BirthdayWishBox.jsx'

function greetingKey() {
  const h = new Date().getHours()
  return h < 12 ? 'goodMorning' : 'goodEvening'
}

// مشاركة أو نسخ الآية. لو الجهاز مش بيدعم المشاركة، بننسخ.
async function shareVerse(verse, onNotify, copiedText, t, style) {
  const text = `${verse.text}\n— ${verse.ref}`
  // الأول نحاول صورة البوستر (زي النسخة القديمة)، ولو فشلت نرجع للنص.
  try {
    const blob = await makeVersePoster(verse.text, verse.ref, style)
    if (blob) {
      const file = new File([blob], 'aya.jpg', { type: 'image/jpeg' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: t ? t('آية اليوم') : 'آية اليوم', text })
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'aya.jpg'
      a.click()
      try {
        await navigator.clipboard.writeText(text)
        onNotify(copiedText)
      } catch {
        /* الصورة اتحفظت والنص مش ضروري */
      }
      return
    }
  } catch {
    /* نكمل بالمشاركة النصية */
  }
  try {
    if (navigator.share) {
      await navigator.share({ text })
      return
    }
    await navigator.clipboard.writeText(text)
    onNotify(copiedText)
  } catch {
    /* المستخدم لغى المشاركة أو الصلاحية مرفوضة: مفيش داعي لرسالة */
  }
}


// شاشة اختيار شكل صورة الآية قبل المشاركة
function PosterSheet({ verse, onClose, onNotify, t }) {
  const [style, setStyle] = useState(() => {
    try { return localStorage.getItem('ava_poster_style') || 'night' } catch { return 'night' }
  })
  const [img, setImg] = useState('')
  useEffect(() => {
    let alive = true
    let url = ''
    setImg('')
    makeVersePoster(verse.text, verse.ref, style).then((b) => {
      if (!alive || !b) return
      url = URL.createObjectURL(b)
      setImg(url)
    })
    try { localStorage.setItem('ava_poster_style', style) } catch { /* */ }
    return () => { alive = false; if (url) URL.revokeObjectURL(url) }
  }, [style, verse.text, verse.ref])
  return (
    <>
      <div className="sheet-back" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label="مشاركة الآية" style={{ maxHeight: '92%', overflowY: 'auto', paddingBottom: 110 }}>
        <div className="sheet-grip" />
        <p className="h3" style={{ margin: '0 0 8px' }}>اختار شكل الصورة</p>
        <div className="row gap8" style={{ marginBottom: 10, flexWrap: 'wrap' }}>
          {POSTER_STYLES.map(([k, l]) => (
            <button key={k} type="button" className={`chip ${style === k ? 'on' : ''}`} onClick={() => setStyle(k)}>{l}</button>
          ))}
        </div>
        <div style={{ borderRadius: 14, overflow: 'hidden', background: '#0b1226', aspectRatio: '1080 / 1350', maxWidth: 300, margin: '0 auto' }}>
          {img ? <img src={img} alt="" style={{ width: '100%', display: 'block' }} /> : <p className="small" style={{ color: '#fff', textAlign: 'center', paddingTop: '45%' }}>جاري التجهيز…</p>}
        </div>
        <div className="row gap8" style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-p" style={{ flex: 1 }} onClick={async () => { await shareVerse(verse, onNotify, t('copied'), t, style); onClose() }}>
            <Icon name="share" size="sm" /> {t('share')}
          </button>
          <button type="button" className="btn btn-soft" onClick={onClose}>إغلاق</button>
        </div>
      </div>
    </>
  )
}

// شريط إعلان من لوحة الأدمن. بيتقفل لحد ما النص يتغير (زي القديم ava_ann).
// إعلان صوتي من الأمين: كارت ورقة أعلى الرئيسية لكل الأعضاء، ومفتاحه في «مميزات الأسرة».
function VoiceAnn() {
  const { S } = useStore()
  const raw = S.voice_ann || ''
  const [gone, setGone] = useState(false)
  const [on, setOn] = useState(false)
  const el = useRef(null)
  let ann = null
  try {
    ann = JSON.parse(raw || 'null')
  } catch {
    ann = null
  }
  useEffect(() => {
    setGone(!!raw && readCache('vann') === raw)
  }, [raw])
  if (!isOn(S, FT.vann) || !ann || !ann.path || gone) return null
  const toggle = () => {
    const a = el.current
    if (!a) return
    if (a.paused) a.play().catch(() => {})
    else a.pause()
  }
  const close = () => {
    writeCache('vann', raw)
    setGone(true)
  }
  const day = ann.at ? new Date(ann.at).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }) : ''
  return (
    <div className="vann">
      <span className="vann-tape" aria-hidden="true" />
      <button type="button" className={'vann-play' + (on ? ' on' : '')} onClick={toggle} aria-label={on ? 'إيقاف الإعلان' : 'تشغيل الإعلان'}>
        {on ? '❚❚' : '▶'}
      </button>
      <div className="vann-txt">
        <b>📢 إعلان من الأمين</b>
        <span className="small">{[day, ann.dur ? ann.dur + ' ثانية' : ''].filter(Boolean).join(' · ')}</span>
      </div>
      <button type="button" className="vann-x" onClick={close} aria-label="إخفاء">×</button>
      <audio ref={el} src={media(ann.path)} preload="none" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} />
    </div>
  )
}

function AnnounceBar({ text, link }) {
  const [dismissed, setDismissed] = useState(() => readCache('ann') === text)
  if (!text || dismissed) return null
  const close = () => {
    writeCache('ann', text)
    setDismissed(true)
  }
  const body = (
    <>
      <span style={{ flex: 1 }}>{text}</span>
      <button type="button" className="btn btn-soft btn-sm" aria-label={t('إغلاق')} onClick={close}>
        ×
      </button>
    </>
  )
  const style = {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 14px',
    borderRadius: 14,
    background: 'var(--gold-soft)',
    color: 'var(--gold-text)',
    fontWeight: 600,
    textDecoration: 'none',
    marginBottom: 12,
  }
  if (link) {
    return (
      <a href={link} target="_blank" rel="noopener noreferrer" style={style} className="reveal">
        {body}
      </a>
    )
  }
  return (
    <div style={style} className="reveal">
      {body}
    </div>
  )
}


// بوسترات أعياد الميلاد: بتظهر بس للأعضاء اللي الأمين سمح لهم، ومحترمة إخفاء الأدمن (hide_bday)
function bdMsg(g, t) {
  if (g === 'بنت')
    return t('كل سنة وانتِ طيبة وبخير وعقبال سنين كتير حلوة وتحققي كل اللي نفسكِ فيه وتلمسي ايدين ربنا فيها أكتر واكتر وتكوني دايما معانا وجودك دايما فارق❤️❤️\nأسرة آڤا مينا بتحبك أوي وبتتمنالك سنة سعيدة يا صديقتي🥰❤️')
  return t('كل سنة وانت طيب وبخير وعقبال سنين كتير حلوة وتحقق كل اللي نفسك فيه وتلمس ايدين ربنا فيها أكتر واكتر وتكون دايما معانا وجودك دايما فارق❤️❤️\nأسرة آڤا مينا بتحبك أوي وبتتمنالك سنة سعيدة يا صديقي🥰❤️')
}

function MemberQuotes() {
  const [list, setList] = useState([])
  const [i, setI] = useState(0)
  const [fade, setFade] = useState(false)
  useEffect(() => {
    if (!isConfigured) return
    supabase
      .from('member_quotes')
      .select('id,name,text')
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data, error }) => {
        if (!error && data?.length) setList(data)
      })
  }, [])
  useEffect(() => {
    if (list.length < 2) return
    const id = setInterval(() => {
      setFade(true)
      setTimeout(() => {
        setI((n) => (n + 1) % list.length)
        setFade(false)
      }, 300)
    }, 7000)
    return () => clearInterval(id)
  }, [list])
  if (!list.length) return null
  const q = list[i % list.length]
  return (
    <section className="card reveal" style={{ padding: 16, transition: 'opacity .3s', opacity: fade ? 0 : 1 }} aria-live="polite">
      <p className="h3" style={{ margin: 0, lineHeight: 1.7 }}>«{q.text}»</p>
      <p className="small muted" style={{ margin: '6px 0 0' }}>— {q.name}</p>
    </section>
  )
}

// لوحة أعياد اليوم (من الدالة birthday_board): الأسماء + البوستر لو مسموح + عدد التهاني
export async function fetchBdBoard() {
  const { data, error } = await supabase.rpc('birthday_board')
  if (error) throw error
  const out = []
  for (const rw of data || []) {
    let url = null
    if (rw.photo_path) {
      const { data: s, error: se } = await supabase.storage.from('birthday-private').createSignedUrl(rw.photo_path, 300)
      if (!se && s?.signedUrl) url = s.signedUrl
    }
    out.push({ ...rw, full_name: rw.name, url })
  }
  return out
}

export function useBdPosters() {
  const { S } = useStore()
  const [rows, setRows] = useState([])
  useEffect(() => {
    if (S.hide_bday === '1' || !isConfigured) return
    let alive = true
    fetchBdBoard().then((r) => alive && setRows(r.filter((x) => x.url)), () => {})
    return () => {
      alive = false
    }
  }, [S.hide_bday])
  return rows
}

// الخدام والأمناء بس: فرقة صاحب العيد ورقمه جنب البوستر (العضو العادي مش بيشوفهم)
function useBdStaff(rows, on) {
  const [info, setInfo] = useState({})
  const ids = rows.map((r) => r.member_id).filter(Boolean).join(',')
  useEffect(() => {
    if (!on || !isConfigured || !supabase || !ids) return undefined
    let alive = true
    supabase
      .from('members')
      .select('id,year,phone')
      .in('id', ids.split(','))
      .then(({ data }) => {
        if (!alive) return
        const m = {}
        ;(data || []).forEach((x) => { m[x.id] = x })
        setInfo(m)
      }, () => {})
    return () => { alive = false }
  }, [on, ids])
  return info
}

// المالك (الأمين) بيشوف الشير والحفظ زي صاحب العيد
let ownerCache = null
export function useBdOwner() {
  const [o, setO] = useState(ownerCache === true)
  useEffect(() => {
    if (ownerCache !== null || !isConfigured) return
    supabase.rpc('is_amin').then((r) => { ownerCache = r.data === true; setO(ownerCache) }, () => {})
  }, [])
  return o
}

function BdImg({ rw, t, style }) {
  return (
    <div style={{ position: 'relative' }}>
      <img src={rw.url} alt={t('بوستر عيد ميلاد') + ' ' + rw.full_name} loading="lazy" draggable={false} onContextMenu={(e) => e.preventDefault()} style={{ width: '100%', borderRadius: 12, userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', ...style }} />
      <span aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none', color: 'rgba(255,255,255,.55)', textShadow: '0 1px 4px rgba(0,0,0,.6)', fontWeight: 800, fontSize: 22, transform: 'rotate(-24deg)', letterSpacing: 1 }}>أسرة آڤا مينا</span>
    </div>
  )
}

async function shareBdPoster(rw, t, onNotify) {
  const msg = bdMsg(rw.gender, t)
  const name = (rw.full_name || '').trim()
  try {
    const blob = await (await fetch(rw.url)).blob()
    const file = new File([blob], 'birthday-' + name + '.png', { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: '🎂 ' + t('كل سنة') + ' ' + name, text: msg })
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'birthday-' + name + '.png'
    a.click()
    try {
      await navigator.clipboard.writeText(msg)
      onNotify?.(t('posterSavedCopied'))
    } catch {
      onNotify?.(t('posterSaved'))
    }
  } catch {
    /* المستخدم لغى المشاركة */
  }
}

// التهاني: زرار تهنئة سريعة + خانة كتابة، وتهاني اليوم بالاسم الأول والتاني
export function BdWishes({ rw }) {
  const { t } = useStore()
  const [list, setList] = useState(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const load = async () => {
    const { data, error } = await supabase.rpc('birthday_wishes_list_v2', { p_member: rw.member_id })
    if (!error) setList(data || [])
  }
  useEffect(() => { load() }, [rw.member_id])
  const MSG = { ok: '', self: 'مينفعش تهنّي نفسك', limit: 'وصلت للحد الأقصى النهارده', closed: 'التهنئة مقفولة', bad: 'اكتب تهنئة قصيرة (لحد 200 حرف)', no: 'لازم تسجل دخول الأول' }
  const send = async (body) => {
    if (busy) return
    setBusy(true)
    setNote('')
    try {
      const { data, error } = await supabase.rpc('birthday_wish_add', { p_member: rw.member_id, p_body: body })
      if (error) throw error
      if (data === 'ok') { setText(''); await load() } else setNote(t(MSG[data] || 'حصلت مشكلة'))
    } catch {
      setNote(t('حصلت مشكلة، جرّب تاني'))
    }
    setBusy(false)
  }
  const heart = async (w) => {
    const on = !w.hearted
    setList((l) => l.map((x) => (x.id === w.id ? { ...x, hearted: on } : x)))
    const { data, error } = await supabase.rpc('birthday_wish_heart', { p_wish: w.id, p_on: on })
    if (error || data !== 'ok') load()
  }
  const owner = useBdOwner()
  const canKeep = rw.is_own || owner
  const keep = async () => {
    if (!list?.length) return
    try {
      const blob = await makeWishCard(rw.full_name, list)
      const file = new File([blob], 'wishes-' + (rw.full_name || '') + '.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: '💌 ' + t('التهاني') + ' ' + rw.full_name }); return }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      a.click()
    } catch { /* المستخدم لغى */ }
  }
  const quick = rw.gender === 'بنت' ? 'كل سنة وانتِ طيبة 🎂🎉' : 'كل سنة وانت طيب 🎂🎉'
  return (
    <div style={{ marginTop: 10, textAlign: 'start' }}>
      <b className="small" style={{ display: 'block', marginBottom: 6 }}>💌 {t('التهاني')}{list?.length ? ' (' + list.length + ')' : ''}</b>
      {list?.length > 0 && (
        <div className="stack gap8" style={{ marginBottom: 8 }}>
          {list.map((w) => (
            <div key={w.id} className="small" style={{ background: 'var(--surface2, rgba(0,0,0,.04))', borderRadius: 10, padding: '6px 10px' }}>
              <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
                <span><b>{w.author_first}</b>: <span style={{ whiteSpace: 'pre-line' }}>{w.body}</span></span>
                {w.reply ? <div className="small muted" style={{ marginTop: 4 }}>رد {w.author_first ? 'صاحب العيد' : ''}: {w.reply}</div> : null}
                {w.can_heart ? (
                  <button type="button" onClick={() => heart(w)} aria-label="قلب" style={{ background: 'none', border: 0, fontSize: 20, lineHeight: 1, cursor: 'pointer', flex: 'none', opacity: w.hearted ? 1 : 0.5 }}>{w.hearted ? '❤️' : '🤍'}</button>
                ) : w.hearted ? <span aria-label="قلب" style={{ fontSize: 18, flex: 'none' }}>❤️</span> : null}
              </div>
            </div>
          ))}
        </div>
      )}
      {canKeep && list?.length > 0 && (
        <button type="button" className="btn btn-gold btn-sm" onClick={keep} style={{ marginBottom: 8 }}>💾 {t('حفظ التهاني كصورة')}</button>
      )}
      {!rw.is_own && (
        <>
          <button type="button" className="btn btn-gold btn-sm" disabled={busy} onClick={() => send(quick)} style={{ marginBottom: 8 }}>🎉 {t('تهنئة سريعة')}</button>
          <div className="row gap8" style={{ alignItems: 'center' }}>
            <input className="input" dir="auto" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('اكتب تهنئتك')} style={{ flex: 1 }} aria-label={t('اكتب تهنئتك')} />
            <button type="button" className="btn btn-sm" disabled={busy || !text.trim()} onClick={() => send(text)}>{t('إرسال')}</button>
          </div>
        </>
      )}
      {note && <p className="small" style={{ color: 'var(--danger)', margin: '6px 0 0' }} role="alert">{note}</p>}
    </div>
  )
}

// تفاصيل بوستر واحد (الصورة + الرسالة + مشاركة + التهاني)
export function BdPosterDetail({ rw, onNotify, width = 100, staff = false, info = null }) {
  const { t } = useStore()
  const owner = useBdOwner()
  const gs = groupsForYear(info?.year)
  const grp = gs.length === 2 ? gs[1] : gs[0]
  return (
    <div style={{ width: width + '%', marginInline: 'auto' }}>
      {rw.url && (
        <>
          <BdImg rw={rw} t={t} />
          <p className="small muted" style={{ whiteSpace: 'pre-line' }}>{bdMsg(rw.gender, t)}</p>
          {(rw.is_own || owner || staff) && (
            <button type="button" className="btn btn-gold btn-sm" onClick={() => shareBdPoster(rw, t, onNotify)}>
              📤 {t('posterShare')}
            </button>
          )}
          {staff && (
            <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap', marginTop: 8, background: 'var(--surface2, rgba(0,0,0,.04))', borderRadius: 10, padding: '8px 10px' }}>
              <span className="small"><b>{gs.length === 2 ? grp.label : 'الجروب العام'}</b></span>
              {info?.phone ? <span className="small" dir="ltr">{info.phone}</span> : null}
              {info?.phone ? (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(String(info.phone))
                      onNotify?.('اتنسخ الرقم — اعمله منشن في واتساب')
                    } catch {
                      onNotify?.('مقدرتش أنسخ الرقم')
                    }
                  }}
                >
                  {t('نسخ الرقم')}
                </button>
              ) : null}
            </div>
          )}
        </>
      )}
      <BdWishes rw={rw} />
    </div>
  )
}

// الرئيسية: مصغّرات جنب بعض، والضغط على واحد بيفتحه كبير
export function BirthdayPosters({ onNotify }) {
  const { t, isAdmin } = useStore()
  const rows = useBdPosters()
  const info = useBdStaff(rows, isAdmin === true)
  const [open, setOpen] = useState(null)
  const grpOf = (id) => {
    const gs = groupsForYear(info[id]?.year)
    return gs.length === 2 ? gs[1].label : 'الجروب العام'
  }
  if (!rows.length) return null
  return (
    <section style={{ marginTop: 18 }}>
      <p className="eyebrow" style={{ margin: '0 0 8px' }}>{t('posterTitle')}</p>
      <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))' }}>
        {rows.map((rw, i) => (
          <button type="button" key={rw.member_id} className="card" onClick={() => setOpen(open === i ? null : i)} style={{ padding: 4, textAlign: 'center', border: open === i ? '1px solid var(--gold)' : undefined }} aria-label={t('بوستر عيد ميلاد') + ' ' + rw.full_name}>
            <img src={rw.url} alt="" loading="lazy" draggable={false} style={{ width: '100%', aspectRatio: '4 / 5', objectFit: 'cover', borderRadius: 8, display: 'block' }} />
            <span className="small" style={{ display: 'block', marginTop: 4, lineHeight: 1.3 }}>{rw.full_name}</span>
            {isAdmin === true && <span className="small muted" style={{ display: 'block', lineHeight: 1.25 }}>{grpOf(rw.member_id)}</span>}
          </button>
        ))}
      </div>
      {open != null && rows[open] && (
        <div className="card" style={{ padding: 10, marginTop: 10 }}>
          <b style={{ display: 'block', marginBottom: 8 }}>🎂 {rows[open].full_name}</b>
          <BdPosterDetail rw={rows[open]} onNotify={onNotify} width={80} staff={isAdmin === true} info={info[rows[open].member_id] || null} />
          <button type="button" className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setOpen(null)}>{t('إغلاق')}</button>
        </div>
      )}
    </section>
  )
}



// تاسكات الخدام المفتوحة: كارت في الرئيسية بيوديهم على تبويب «تسليم تاسكات».
// الكارت بيفتح التبويب بس — كلمة سر القسم بتفضل زي ما هي، ومفيش تسليم من هنا.
function StaffTasks({ onOpen }) {
  const [list, setList] = useState([])
  const [more, setMore] = useState(false)
  useEffect(() => {
    if (!isConfigured || !supabase) return
    let alive = true
    ;(async () => {
      const r = await supabase.from('servant_tasks').select('id,title,deadline').order('deadline', { ascending: true })
      if (!alive || r.error) return
      const now = Date.now()
      setList((r.data || []).filter((t) => t.deadline && new Date(t.deadline).getTime() > now))
    })()
    return () => { alive = false }
  }, [])
  if (!list.length) return null
  // باقي كام يوم بتوقيت القاهرة (يوم التسليم نفسه = «النهاردة»)
  const left = (iso) => {
    const day = (d) => {
      const p = new Date(new Date(d).toLocaleString('en-US', { timeZone: 'Africa/Cairo' }))
      return new Date(p.getFullYear(), p.getMonth(), p.getDate()).getTime()
    }
    const n = Math.round((day(iso) - day(Date.now())) / 864e5)
    if (n <= 0) return 'آخر ميعاد النهاردة'
    if (n === 1) return 'باقي يوم'
    if (n === 2) return 'باقي يومين'
    return `باقي ${n.toLocaleString('ar-EG')} أيام`
  }
  const open = () => { setPendingAdminTab('tsk'); onOpen && onOpen('adminPanel') }
  const shown = more ? list : list.slice(0, 3)
  return (
    <section className="card stack gap8" style={{ padding: 14, marginTop: 18, border: '1px solid var(--gold, #d4af5a)' }}>
      <b className="small">📋 تاسكات مطلوبة منك ({list.length.toLocaleString('ar-EG')})</b>
      {shown.map((t) => (
        <div key={t.id} className="stack gap8" style={{ borderTop: '1px dashed var(--line)', paddingTop: 8 }}>
          <div className="row between" style={{ alignItems: 'baseline', gap: 8 }}>
            <b className="small" style={{ overflowWrap: 'anywhere' }}>{t.title}</b>
            <span className="small muted" style={{ flex: 'none' }}>{left(t.deadline)}</span>
          </div>
          <button type="button" className="btn btn-p btn-sm" style={{ alignSelf: 'flex-start' }} onClick={open}>سلّم</button>
        </div>
      ))}
      {list.length > 3 && !more && (
        <button type="button" className="btn-ghost btn-sm" style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: 'var(--gold-text)', fontWeight: 600, padding: 0 }} onClick={() => setMore(true)}>
          وفيه {(list.length - 3).toLocaleString('ar-EG')} كمان
        </button>
      )}
    </section>
  )
}

// تنبيهات الخادم: تسليم تدريب قرب معاده + غرامات اتبعتتله + توضيح الغرامة
function StaffReminders({ onOpen }) {
  const { S } = useStore()
  const [due, setDue] = useState([])
  const [fines, setFines] = useState([])
  const [aps, setAps] = useState({}) // fine_id → توضيح الخادم عليه
  const [canAppeal, setCanAppeal] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const loadAps = async () => {
    const r = await supabase.rpc('my_fine_appeals')
    if (r.error) { setCanAppeal(false); return }
    const m = {}
    ;(r.data || []).forEach((a) => { m[a.fine_id] = a })
    setAps(m)
    setCanAppeal(true)
  }
  useEffect(() => {
    if (!isConfigured) return
    let alive = true
    ;(async () => {
      try {
        const it = await supabase.from('training_items').select('id,title,due_at,assignment').not('due_at', 'is', null).gt('due_at', new Date().toISOString()).lt('due_at', new Date(Date.now() + 3 * 86400000).toISOString())
        const sb = await supabase.from('training_submissions').select('item_id,submitted_at,done_at').limit(500)
        const mine = new Map((sb.data || []).map((x) => [x.item_id, x]))
        if (alive) setDue((it.data || []).filter((x) => (x.assignment ? !mine.get(x.id)?.submitted_at : !mine.get(x.id)?.done_at)))
        const f = await supabase.rpc('my_fines')
        if (alive) setFines((f.data || []).filter((x) => !x.paid))
        if (alive && isOn(S, FT.appeal)) await loadAps()
      } catch { /* مفيش تنبيهات */ }
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const send = async (id) => {
    const t = note.trim()
    if (t.length < 5) return setMsg('اكتب توضيحك في سطرين على الأقل')
    setBusy(true); setMsg('')
    const { data: r, error } = await supabase.rpc('fine_appeal_add', { p_fine_id: id, p_note: t })
    setBusy(false)
    if (error || r !== 'ok') {
      const say = {
        too_short: 'اكتب توضيحك في سطرين على الأقل',
        already: 'عندك توضيح مفتوح على الغرامة دي',
        not_sent: 'الغرامة لسه ما وصلتش ليك من الأمين',
        paid: 'الغرامة دي مدفوعة',
        not_yours: 'الغرامة دي مش عليك',
        no_member: 'حسابك مش مربوط بعضو، كلّم الأمين',
      }
      return setMsg(say[r] || 'تعذر الإرسال، جرّب تاني')
    }
    setNote(''); setOpenId(null)
    await loadAps()
  }
  const apLabel = (a) => a.status === 'open'
    ? '📨 توضيحك وصل للأمين، مستني قراره'
    : a.status === 'accepted'
      ? '✅ الأمين قبل توضيحك'
      : 'الأمين رفض التوضيح، الغرامة زي ما هي'
  if (!due.length && !fines.length) return null
  return (
    <section style={{ marginTop: 18 }} className="stack gap8">
      {due.map((d) => (
        <button key={d.id} type="button" className="card" style={{ padding: 14, textAlign: 'start', width: '100%', border: '1px solid var(--gold, #d4af5a)' }} onClick={() => onOpen?.('training')}>
          <b className="small">⏰ {d.assignment ? 'تسليم' : 'تدريب'}: {d.title}</b>
          <div><Cd to={d.due_at} k="deadlines" pre="باقي" /></div>
          <div className="small muted">آخر معاد {new Date(d.due_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' })}</div>
        </button>
      ))}
      {fines.length > 0 && (
        <div className="card" style={{ padding: 14 }}>
          <b className="small">💸 غرامات عليك: {fines.reduce((a, x) => a + Number(x.amount), 0).toLocaleString('ar-EG')} ج</b>
          {fines.map((x) => {
            const a = aps[x.id]
            return (
              <div key={x.id} className="stack gap8" style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line, rgba(255,255,255,.08))' }}>
                <div className="small muted">{Number(x.amount).toLocaleString('ar-EG')} ج · {x.reason}</div>
                {a ? <span className="small">{apLabel(a)}</span> : canAppeal && (
                  openId === x.id ? (
                    <div className="stack gap8">
                      <textarea className="input" rows={3} dir="auto" style={{ height: 'auto', padding: 12 }} placeholder="اكتب توضيحك للأمين: الغرامة ليه مش مستحقة؟" value={note} onChange={(e) => setNote(e.target.value)} aria-label="توضيح الغرامة" />
                      {msg && <p className="hint" style={{ margin: 0 }} role="alert">{msg}</p>}
                      <div className="row gap8">
                        <button type="button" className="btn btn-p btn-sm" disabled={busy} onClick={() => send(x.id)}>{busy ? '...' : 'ابعت التوضيح'}</button>
                        <button type="button" className="btn btn-sm" onClick={() => { setOpenId(null); setMsg('') }}>إلغاء</button>
                      </div>
                    </div>
                  ) : (
                    <div className="row gap8"><button type="button" className="btn btn-sm" onClick={() => { setOpenId(x.id); setNote(''); setMsg('') }}>✍️ وضّح</button></div>
                  )
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

// تهاني الأمين للأعضاء (جدول greetings)
function MemberGreetings() {
  const [rows, setRows] = useState([])
  const { me, photo } = useMe()
  useEffect(() => {
    if (!isConfigured) return
    let alive = true
    ;(async () => {
      try {
        const { data, error } = await supabase.rpc('my_greetings')
        if (error || !data?.length || !alive) return
        const out = []
        for (const g of data) {
          const urls = []
          for (const pth of g.image_paths || []) {
            if (pth === XMAS_MARK) continue // كارت الكريسماس بيتولد عند العضو، مش ملف في التخزين
            const { data: s2 } = await supabase.storage.from('member-posters').createSignedUrl(pth, 600)
            if (s2?.signedUrl) urls.push(s2.signedUrl)
          }
          out.push({ ...g, urls })
        }
        if (!alive) return
        setRows(out)
        if (data.some((g) => !g.seen)) setTimeout(() => supabase.rpc('greetings_seen').then(() => {}, () => {}), 4000)
      } catch {
        /* لا توجد تهاني */
      }
    })()
    return () => { alive = false }
  }, [])
  if (!rows.length) return null
  return (
    <section id="n-greeting" style={{ marginTop: 18, scrollMarginTop: 70 }}>
      <p className="eyebrow" style={{ margin: '0 0 8px' }}>💌 تهنئة من الأسرة</p>
      <div style={{ display: 'grid', gap: 12 }}>
        {rows.map((g) => {
          const isCard = (g.image_paths || []).includes(XMAS_MARK)
          return (
            <div key={g.id} className="card" style={{ padding: 14 }}>
              <p className="h3" style={{ margin: '0 0 8px' }}>{g.occasion} {!g.seen && <span className="tag" style={{ marginInlineStart: 6 }}>جديد</span>}</p>
              {isCard ? (
                <XmasCard name={me?.full_name || ''} photo={photo} memberId={me?.id} gender={me?.gender} text={g.message} />
              ) : (
                <>
                  {g.urls.map((u) => <img key={u} src={u} alt={g.occasion} loading="lazy" style={{ width: '100%', borderRadius: 12, marginBottom: 8 }} />)}
                  {g.message ? <p className="small" style={{ whiteSpace: 'pre-line', margin: '4px 0 0' }}>{g.message}</p> : null}
                </>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

// الشهادات والبوسترات اللي وصلت للعضو: بند واحد مدمج بيفتح قايمة كاملة، بدل كروت كبيرة في الرئيسية
function MemberPostersEntry({ onOpen }) {
  const { t } = useStore()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!isConfigured) return
    let alive = true
    supabase.rpc('my_posters').then(
      (r) => {
        if (alive) setN(((r && r.data) || []).filter((x) => x.image_path).length)
      },
      () => {},
    )
    return () => {
      alive = false
    }
  }, [])
  if (!n) return null
  return (
    <section style={{ marginTop: 18 }}>
      <button
        type="button"
        className="card row between"
        onClick={() => onOpen('posters')}
        style={{ padding: 14, width: '100%', textAlign: 'start', alignItems: 'center', gap: 10 }}
      >
        <span className="row" style={{ gap: 10, alignItems: 'center', minWidth: 0 }}>
          <span style={{ fontSize: 20 }}>🎓</span>
          <span style={{ minWidth: 0 }}>
            <b className="small" style={{ display: 'block' }}>{t('الشهادات والبوسترات')}</b>
            <span className="small muted" style={{ display: 'block' }}>{t('كل اللي وصلّك في مكان واحد')}</span>
          </span>
        </span>
        <span className="row" style={{ gap: 8, alignItems: 'center', flex: '0 0 auto' }}>
          <span className="tag">{n}</span>
          <span aria-hidden="true" style={{ color: 'var(--muted)', fontSize: 18 }}>‹</span>
        </span>
      </button>
    </section>
  )
}

function CdExtras({ onOpen }) {
  const onOcc = useCdOn('occasions')
  const onBd = useCdOn('birthdays')
  const [occ, setOcc] = useState([])
  const [bd, setBd] = useState([])
  useEffect(() => {
    if (!isConfigured || !supabase) return
    supabase.from('occasions').select('*').eq('enabled', true).then((r) => setOcc(r.data || []), () => {})
    supabase.rpc('birthdays_upcoming', { p_limit: 2 }).then((r) => setBd(r.data || []), () => {})
  }, [])
  const list = onOcc ? occ.map((o) => ({ o, st: occasionTarget(o) })).filter((x) => x.st && x.st.ts > Date.now()).sort((a, b) => a.st.ts - b.st.ts).slice(0, 3) : []
  const bds = onBd ? bd.filter((x) => x.days_left > 0 && x.days_left <= 30).slice(0, 1) : []
  if (!list.length && !bds.length) return null
  return (
    <section className="stack gap8">
      {list.map(({ o, st }) => (
        <div key={o.id} className="card row between" style={{ padding: 14, alignItems: 'center' }}>
          <b>{o.emoji || '🎉'} {o.title}</b>
          <Cd to={st.ts} k="occasions" pre="باقي" />
        </div>
      ))}
      {bds.map((b) => (
        <div key={b.first_name + b.on_date} className="card row between" style={{ padding: 14, alignItems: 'center' }} role="button" onClick={() => onOpen('birthdays')}>
          <b>🎂 عيد ميلاد {b.first_name}</b>
          <span className="small" style={{ color: 'var(--gold-text)', fontWeight: 700 }}>⏳ باقي {b.days_left} يوم</span>
        </div>
      ))}
    </section>
  )
}

function AttBanner({ onOpen }) {
  const [rows, setRows] = useState([])
  useEffect(() => {
    if (!isConfigured || !supabase) return
    supabase.rpc('att_open').then((r) => setRows((r.data || []).filter((x) => x.status !== 'present')))
  }, [])
  if (!rows.length) return null
  return (
    <section className="card row between" style={{ padding: 14, alignItems: 'center', borderColor: 'var(--gold)' }} role="button" tabIndex={0} onClick={() => onOpen('attendance')}>
      <div>
        <p className="eyebrow" style={{ margin: 0 }}>تسجيل الحضور مفتوح</p>
        <p className="h3" style={{ margin: '4px 0 0' }}>{rows[0].title}</p>
        <Cd to={rows[0].open_until} k="attendance" pre="يقفل بعد" />
      </div>
      <button type="button" className="btn btn-p btn-sm" onClick={(e) => { e.stopPropagation(); onOpen('attendance') }}>أنا حاضر ✋</button>
    </section>
  )
}

export default function Home({ onOpen, onNotify }) {
  const [poster, setPoster] = useState(false)
  const { t, S, session, lang, isAdmin } = useStore()
  const { me, photo } = useMe()
  const online = useOnline()
  const unread = useUnread()
  useEffect(() => { refreshUnread() }, [])
  const verse = useVerseOfDay(S.hide_verse === '1')
  const [events, setEvents] = useState(() => {
    const saved = readCache('events')
    return saved ? { state: 'ok', data: saved } : { state: 'loading', data: [] }
  })
  const [birthdays, setBirthdays] = useState([])

  useEffect(() => {
    let alive = true
    load(
      async (sb) => {
        const today = new Date().toISOString().slice(0, 10)
        const { data, error } = await sb
          .from('events')
          .select('id,title,kind,event_date,event_time,place')
          .gte('event_date', today)
          .order('event_date')
          .limit(3)
        if (error) throw error
        return data.map(eventFromRow)
      },
      demo.events,
    ).then(({ data, error, live }) => {
      if (!alive) return
      if (live) {
        writeCache('events', data)
        setEvents({ state: 'ok', data })
        return
      }
      // مفيش نت: بنفضل على آخر فعاليات اتحفظت
      const saved = readCache('events')
      setEvents({ state: error && !saved ? 'error' : 'ok', data: saved || data })
    })
    load(
      async (sb) => {
        // الدالة بترجع full_name / gender / photo_path لكل عيد النهارده
        const { data, error } = await sb.rpc('birthdays_today')
        if (error) throw error
        if (!data?.length) return []
        return [{ id: 'today', name: data[0].full_name.split(' ')[0], count: data.length }]
      },
      demo.birthdays,
    ).then(({ data }) => alive && setBirthdays(data))
    return () => {
      alive = false
    }
  }, [])

  const name = me?.full_name || session?.user?.user_metadata?.full_name || ''
  const initial = name.trim().charAt(0)

  return (
    <div className="scroll">
      <div style={{ paddingTop: 20 }}>
        <AnnounceBar text={(S.announce_text || '').trim()} link={(S.announce_link || '').trim()} />
        <VoiceAnn />
      </div>
      <div className="row between home-top" style={{ alignItems: 'flex-start' }}>
        <div className="row gap12">
          <BackBtn label="رجوع" onClick={() => window.history.back()} />
          <Avatar src={photo} name={name} size={56} />
          <div>
            <p
              className="small reveal"
              style={{
                margin: '0 0 10px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 12px',
                borderRadius: 999,
                background: 'var(--gold-soft)',
                color: 'var(--gold-text)',
                fontWeight: 600,
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)' }} />
              {t(greetingKey())}
            </p>
            <h1 className="title reveal d1" style={{ fontSize: 28 }}>{name}</h1>
          </div>
        </div>
        <div className="row gap8" style={{ paddingTop: 4 }}>
          <button
            type="button"
            className={`ibtn nbell${unread ? ' on' : ''}`}
            aria-label={t('الإشعارات')}
            onClick={() => onOpen('notifications')}
          >
            <Icon name="bell" />
            {unread > 0 && <span className="nbadge">{unread > 9 ? '9+' : unread}</span>}
          </button>
          <button type="button" className="ibtn" aria-label={t('search')} onClick={() => onOpen('search')}>
            <Icon name="search" />
          </button>
          <button type="button" className="av" aria-label={t('account')} onClick={() => onOpen('account')}>
            {initial}
          </button>
        </div>
      </div>

      {!online && (
        <div className="banner mt16 reveal" style={{ background: 'var(--navy)', color: 'var(--on-navy)' }}>
          <Icon name="wifi" size="sm" /> <span className="small">{t('offline')}</span>
        </div>
      )}

      <NotifPrompt onNotify={onNotify} />
      <PushOnboard onNotify={onNotify} />

      <MyReminders onOpen={onOpen} />
      <NeedCard onOpen={onOpen} />

      <div style={{ marginTop: 12 }}>
        <StoriesBar />
      </div>

      <div className="stack gap16" style={{ marginTop: 16 }}>
        {S.hide_verse !== '1' && <section id="n-verse" className="verse reveal d1">
          <p className="small" style={{ margin: '0 0 10px', opacity: 0.75 }}>{t('verseOfDay')}</p>
          <p className="disp" style={{ fontFamily: 'var(--f-disp)', whiteSpace: 'pre-line' }}>«{verse.text}»</p>
          <p className="small" dir="auto" style={{ margin: '12px 0 0', opacity: 0.8 }}>{verse.ref}</p>
          <div className="row gap8" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn btn-sm btn-soft"
              onClick={() => setPoster(true)}
            >
              <Icon name="share" size="sm" />
              {t('share')}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-soft"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`${verse.text}\n— ${verse.ref}`)
                  onNotify(t('copied'))
                } catch {
                  onNotify(t('loadError'))
                }
              }}
            >
              <Icon name="copy" size="sm" />
              {t('copy')}
            </button>
          </div>
        </section>}

        {S.hide_stories !== '1' && <div id="n-story"><StoryCard /></div>}

        <section
          className="card row between breathe reveal d2"
          style={{ padding: '16px 18px', cursor: 'pointer' }}
          role="button"
          tabIndex={0}
          onClick={() => onOpen('quiz')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onOpen('quiz')
            }
          }}
        >
          <div>
            <p className="eyebrow" style={{ margin: 0 }}>{t('questionOfDay')}</p>
            <p className="h3" style={{ margin: '4px 0 0' }}>{t('answerIn30')}</p>
            <p className="small muted" style={{ margin: '2px 0 0' }}>{t('plus10')}</p>
          </div>
          <button
            type="button"
            className="btn btn-p btn-sm"
            onClick={(e) => {
              e.stopPropagation()
              onOpen('quiz')
            }}
          >
            {t('start')}
          </button>
        </section>

        <AttBanner onOpen={onOpen} />

        <AttReminder onOpen={onOpen} />

        <MonthlyBoard onOpen={onOpen} />

        <CdExtras onOpen={onOpen} />

        <section className="reveal d2">
          <div className="row between" style={{ marginBottom: 12 }}>
            <p className="h3" style={{ margin: 0 }}>{t('upcoming')}</p>
            <button type="button" className="btn-ghost btn-sm" style={{ color: 'var(--gold-text)', fontWeight: 600, background: 'none', border: 'none' }} onClick={() => onOpen('events')}>
              {t('seeAll')}
            </button>
          </div>
          {events.state === 'loading' && <Skeleton rows={2} />}
          {events.state === 'error' && <ErrorState text={t('loadError')} onRetry={() => location.reload()} retryLabel={t('retry')} />}
          {events.state === 'ok' && events.data.length === 0 && <EmptyState text={t('empty')} />}
          {events.state === 'ok' && events.data.length > 0 && (
            <div style={{ marginBottom: 12 }}>{(() => { const live = events.data.filter((x) => { const s = startsAtOf(x.date, x.time); return s && s.ts + (s.hasTime ? 3 * 3600e3 : 86400e3) > Date.now() }); const n = live.find((x) => x.kind === 'meeting') || live[0]; if (!n) return null; return <BigCountdown date={n.date} time={n.time} title={n.title} /> })()}</div>
          )}
          {events.state === 'ok' && events.data.length > 0 && (
            <div className="row gap12" style={{ overflowX: 'auto', paddingBottom: 4 }}>
              {events.data.map((e) => (
                <div key={e.id} className="card press" style={{ minWidth: 210, padding: 16 }}>
                  <span className={`tag ${e.tone || ''}`}>{e.when}</span>
                  <p className="h3" style={{ margin: '8px 0 0' }}>{e.title}</p>
                  <p className="small muted" style={{ margin: '4px 0 0' }}>{e.where}</p>
                  <Countdown date={e.date} time={e.time} />
                </div>
              ))}
            </div>
          )}
        </section>

        {birthdays.length > 0 && (
          <button
            type="button"
            className="card row gap12 press reveal d3"
            style={{ padding: '14px 16px', textAlign: 'start', width: '100%' }}
            onClick={() => onOpen('birthdays')}
          >
            <span className="av" style={{ width: 44, height: 44, background: 'var(--gold-soft)' }}>
              <Icon name="cake" />
            </span>
            <span style={{ flex: 1 }}>
              <span className="h3" style={{ display: 'block' }}>{t('birthdayToday')}</span>
              <span className="small muted">{birthdays[0].name} · {birthdays[0].count} {t('أعضاء يهنئونه')}</span>
            </span>
            <Icon name="back" size="sm" className="muted" style={{ transform: lang === 'en' ? 'scaleX(-1)' : 'none' }} />
          </button>
        )}

        <MyTools onOpen={onOpen} onNotify={onNotify} />
        <BdayAdminCard onOpen={onOpen} />
        <BirthdayWishBox onNotify={onNotify} />

        <MemberQuotes />
        <CustomSections />
        <BirthdayPosters onNotify={onNotify} />
        {isAdmin && <StaffTasks onOpen={onOpen} />}
        {isAdmin && <StaffReminders onOpen={onOpen} />}
        <MemberGreetings />
        <MemberPostersEntry onOpen={onOpen} />

      </div>
      {poster && <PosterSheet verse={verse} onClose={() => setPoster(false)} onNotify={onNotify} t={t} />}
    </div>
  )
                                         }
