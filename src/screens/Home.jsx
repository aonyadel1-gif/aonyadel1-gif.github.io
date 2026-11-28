import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { demo, load, eventFromRow } from '../lib/data.js'
import { readCache, writeCache } from '../lib/net.js'
import { Icon, Avatar, Skeleton, EmptyState, ErrorState, useOnline } from '../components/ui.jsx'
import { useMe } from '../lib/member.js'
import { verseOfDay } from '../lib/verses.js'
import { CustomSections } from './Sections.jsx'
import { supabase, isConfigured } from '../lib/supabase.js'
import { makeVersePoster } from '../lib/versePoster.js'

function greetingKey() {
  const h = new Date().getHours()
  return h < 12 ? 'goodMorning' : 'goodEvening'
}

// مشاركة أو نسخ الآية. لو الجهاز مش بيدعم المشاركة، بننسخ.
async function shareVerse(verse, onNotify, copiedText, t) {
  const text = `${verse.text}\n— ${verse.ref}`
  // الأول نحاول صورة البوستر (زي النسخة القديمة)، ولو فشلت نرجع للنص.
  try {
    const blob = await makeVersePoster(verse.text, verse.ref)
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

// شريط إعلان من لوحة الأدمن. بيتقفل لحد ما النص يتغير (زي القديم ava_ann).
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

function BirthdayPosters({ onNotify }) {
  const { t, S } = useStore()
  const [rows, setRows] = useState([])
  useEffect(() => {
    if (S.hide_bday === '1' || !isConfigured) return
    let alive = true
    ;(async () => {
      try {
        const { data, error } = await supabase.rpc('my_birthday_posters')
        if (error || !data?.length || !alive) return
        const withUrls = []
        for (const rw of data.filter((x) => x.photo_path)) {
          const { data: s, error: se } = await supabase.storage.from('birthday-private').createSignedUrl(rw.photo_path, 600)
          if (!se && s?.signedUrl) withUrls.push({ ...rw, url: s.signedUrl })
        }
        if (alive) setRows(withUrls)
      } catch {
        /* مفيش بوسترات */
      }
    })()
    return () => {
      alive = false
    }
  }, [S.hide_bday])
  if (!rows.length) return null
  const share = async (rw) => {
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
  return (
    <section style={{ marginTop: 18 }}>
      <p className="eyebrow" style={{ margin: '0 0 8px' }}>{t('posterTitle')}</p>
      <div style={{ display: 'grid', gap: 12 }}>
        {rows.map((rw, i) => (
          <div key={i} className="card" style={{ padding: 14 }}>
            <img src={rw.url} alt={t('بوستر عيد ميلاد') + ' ' + rw.full_name} loading="lazy" style={{ width: '100%', borderRadius: 12 }} />
            <b style={{ display: 'block', marginTop: 8 }}>🎂 {rw.full_name}</b>
            <p className="small muted" style={{ whiteSpace: 'pre-line' }}>{bdMsg(rw.gender, t)}</p>
            <button type="button" className="btn btn-gold btn-sm" onClick={() => share(rw)}>
              📤 {t('posterShare')}
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}


// بوسترات عامة بيوجّهها الأمين لأعضاء معينين (جدول member_posters)
function MemberPosters({ onNotify }) {
  const { t } = useStore()
  const [rows, setRows] = useState([])
  useEffect(() => {
    if (!isConfigured) return
    let alive = true
    ;(async () => {
      try {
        const { data, error } = await supabase.rpc('my_posters')
        if (error || !data?.length || !alive) return
        const withUrls = []
        for (const rw of data.filter((x) => x.image_path)) {
          const { data: s2, error: se } = await supabase.storage.from('member-posters').createSignedUrl(rw.image_path, 600)
          if (!se && s2?.signedUrl) withUrls.push({ ...rw, url: s2.signedUrl })
        }
        if (alive) setRows(withUrls)
      } catch {
        /* مفيش بوسترات */
      }
    })()
    return () => {
      alive = false
    }
  }, [])
  if (!rows.length) return null
  const share = async (rw) => {
    const msg = rw.caption || ''
    try {
      const blob = await (await fetch(rw.url)).blob()
      const file = new File([blob], 'poster.jpg', { type: 'image/jpeg' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: t('posterTitle'), text: msg })
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'poster.jpg'
      a.click()
      if (msg) {
        try {
          await navigator.clipboard.writeText(msg)
          onNotify?.(t('posterSavedCopied'))
        } catch {
          onNotify?.(t('posterSaved'))
        }
      } else {
        onNotify?.(t('posterSaved'))
      }
    } catch {
      /* المستخدم لغى المشاركة */
    }
  }
  return (
    <section style={{ marginTop: 18 }}>
      <p className="eyebrow" style={{ margin: '0 0 8px' }}>{t('memberPosterTitle')}</p>
      <div style={{ display: 'grid', gap: 12 }}>
        {rows.map((rw) => (
          <div key={rw.id} className="card" style={{ padding: 14 }}>
            <img src={rw.url} alt={rw.caption || t('memberPosterTitle')} loading="lazy" style={{ width: '100%', borderRadius: 12 }} />
            {rw.caption ? <p className="small" style={{ whiteSpace: 'pre-line', margin: '8px 0' }}>{rw.caption}</p> : null}
            <button type="button" className="btn btn-gold btn-sm" onClick={() => share(rw)}>
              📤 {t('posterShare')}
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Home({ onOpen, onNotify }) {
  const { t, S, session, lang } = useStore()
  const { me, photo } = useMe()
  const online = useOnline()
  const verse = verseOfDay()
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
      </div>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="row gap12">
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

      <div className="stack gap16" style={{ marginTop: 16 }}>
        <button type="button" className="reveal" onClick={() => onOpen('assistant')}
          style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 14px', borderRadius: 16, border: '1px solid var(--gold-text, #b8923a)', background: 'var(--navy)', color: 'var(--on-navy, #fff)', textAlign: 'start', cursor: 'pointer' }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(255,255,255,.12)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="question" /></span>
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontWeight: 700 }}>{t('مساعد الأسرة')}</span>
            <span className="small" style={{ opacity: .8 }}>{t('اسأل عن أي حاجة في التطبيق')}</span>
          </span>
        </button>
        <section className="verse reveal d1">
          <p className="small" style={{ margin: '0 0 10px', opacity: 0.75 }}>{t('verseOfDay')}</p>
          <p className="disp" style={{ fontFamily: 'var(--f-disp)', whiteSpace: 'pre-line' }}>«{verse.text}»</p>
          <p className="small" style={{ margin: '12px 0 0', opacity: 0.8 }}>{verse.ref}</p>
          <div className="row gap8" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn btn-sm btn-soft"
              onClick={() => shareVerse(verse, onNotify, t('copied'), t)}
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
        </section>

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
            <div className="row gap12" style={{ overflowX: 'auto', paddingBottom: 4 }}>
              {events.data.map((e) => (
                <div key={e.id} className="card press" style={{ minWidth: 210, padding: 16 }}>
                  <span className={`tag ${e.tone || ''}`}>{e.when}</span>
                  <p className="h3" style={{ margin: '8px 0 0' }}>{e.title}</p>
                  <p className="small muted" style={{ margin: '4px 0 0' }}>{e.where}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <CustomSections />
        <BirthdayPosters onNotify={onNotify} />
        <MemberPosters onNotify={onNotify} />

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
              <span className="small muted">{birthdays[0].name} · {birthdays[0].count} {t('أعضاء بيهنوه')}</span>
            </span>
            <Icon name="back" size="sm" className="muted" style={{ transform: lang === 'en' ? 'scaleX(-1)' : 'none' }} />
          </button>
        )}
      </div>
    </div>
  )
}
