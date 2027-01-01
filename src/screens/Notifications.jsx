import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { Icon, Skeleton, useOnline } from '../components/ui.jsx'
import { fetchNotifications, markRead, markAllRead, clearMine, seedNotifications, refreshUnread, notifTime } from '../lib/notif.js'
import { pushEnv, pushState, pushEnable, pushErrKey } from '../lib/push.js'
import PushSteps from '../components/PushSteps.jsx'
import { setPendingAdminTab } from '../lib/adminnav.js'
import '../styles/notif.css'

// نوع الإشعار: أيقونة ولون
const KINDS = {
  daily: { icon: 'book', label: 'آية اليوم' },
  verse: { icon: 'book', label: 'آية اليوم' },
  event: { icon: 'calendar', label: 'فعالية' },
  library: { icon: 'library', label: 'المكتبة' },
  birthday: { icon: 'cake', label: 'عيد ميلاد' },
  bday: { icon: 'cake', label: 'عيد ميلاد' },
  bwish: { icon: 'cake', label: 'تهنئة' },
  bwreply: { icon: 'bell', label: 'رد على تهنئتك' },
  manual: { icon: 'bell', label: 'رسالة' },
  remind: { icon: 'bell', label: 'تذكير' },
  task: { icon: 'check', label: 'تاسك' },
}
const kindOf = (k) => KINDS[k] || KINDS.manual

const kclass = (kind) => (kind === 'daily' || kind === 'verse' ? 'verse' : kind === 'event' ? 'event' : kind === 'library' ? 'library' : kind === 'birthday' || kind === 'bday' || kind === 'bwish' ? 'birthday' : 'manual')

function Card({ n, onOpen, index }) {
  const { t } = useStore()
  const k = kindOf(n.kind)
  const unread = !n.read_at
  return (
    <button
      type="button"
      className={`ncard press k-${kclass(n.kind)}${unread ? ' new' : ''}`}
      style={{ animationDelay: Math.min(index * 45, 320) + 'ms' }}
      onClick={() => onOpen(n)}
    >
      <span className="nchip"><Icon name={k.icon} /></span>
      <span className="ntxt">
        <span className="nrow1">
          <span className="nlab">{t(k.label)}</span>
          <span className="ntime">{notifTime(n.created_at)}</span>
        </span>
        <span className="nttl">{n.title}</span>
        {n.body && <span className="nbody">{n.body}</span>}
        {n.go && (
          <span className="nopen">
            {t('افتح')}
            <Icon name="back" size="sm" />
          </span>
        )}
      </span>
    </button>
  )
}


// شريط «فعّل الإشعارات» فوق صندوق الإشعارات.
// مكان ظاهر كل مرة العضو يفتح الإشعارات، وبيختفي خلاص أول ما يفعّلها.
function PushBanner({ onNotify }) {
  const { t } = useStore()
  const [st, setSt] = useState('')
  const [busy, setBusy] = useState(false)
  const env = pushEnv()
  const mode = env.inapp
    ? 'inapp'
    : env.ios && !env.standalone
      ? 'ios'
      : env.android && !env.standalone && !env.supported
        ? 'install'
        : 'on'
  useEffect(() => {
    let alive = true
    pushState().then((s) => { if (alive) setSt(s) }).catch(() => { if (alive) setSt('off') })
    return () => { alive = false }
  }, [])
  if (st !== 'off') return null
  const go = async () => {
    setBusy(true)
    try {
      await pushEnable()
      setSt('on')
      onNotify?.(t('pushOnOk'))
    } catch (e) {
      onNotify?.(t(pushErrKey(e)))
    }
    setBusy(false)
  }
  return (
    <section className="card stack gap8 reveal" style={{ padding: 14, marginBottom: 12 }}>
      <p className="h3" style={{ margin: 0, fontSize: 15 }}>🔔 {t('pushBannerTitle')}</p>
      <p className="small muted" style={{ margin: 0, lineHeight: 1.7 }}>{t('pushBannerText')}</p>
      <PushSteps mode={mode} />
      {mode === 'on' && (
        <button type="button" className="btn btn-p btn-sm" disabled={busy} onClick={go} style={{ marginTop: 4 }}>
          {busy ? t('لحظة…') : t('pushBannerBtn')}
        </button>
      )}
    </section>
  )
}

export default function Notifications({ onBack, onOpen, onNotify }) {
  const { t } = useStore()
  const online = useOnline()
  const [state, setState] = useState('loading') // loading | ok | error
  const [items, setItems] = useState([])
  const [sure, setSure] = useState(false)
  const alive = useRef(true)

  const load = useCallback(async () => {
    try {
      await seedNotifications()
      const rows = await fetchNotifications()
      if (!alive.current) return
      setItems(rows)
      setState('ok')
      refreshUnread()
    } catch {
      if (alive.current) setState('error')
    }
  }, [])

  useEffect(() => {
    alive.current = true
    load()
    return () => { alive.current = false }
  }, [load])

  const open = async (n) => {
    if (!n.read_at) {
      setItems((old) => old.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)))
      markRead(n.id)
    }
    if (n.go === 'task') { // إشعار تاسك: نفتح تبويب «تسليم تاسكات» جوّه اللوحة (كلمة السر زي ما هي)
      setPendingAdminTab('tsk')
      onOpen?.('adminPanel')
      return
    }
    if (n.go) onOpen?.(n.go)
  }

  const allRead = async () => {
    setItems((old) => old.map((x) => ({ ...x, read_at: x.read_at || new Date().toISOString() })))
    await markAllRead()
    onNotify?.(t('اتقروا كلهم ✓'))
  }

  const wipe = async () => {
    if (!sure) { setSure(true); setTimeout(() => { if (alive.current) setSure(false) }, 4000); return }
    setSure(false)
    setItems([])
    await clearMine()
    onNotify?.(t('اتمسحوا'))
  }

  const fresh = items.filter((x) => !x.read_at)
  const old = items.filter((x) => x.read_at)

  return (
    <div className="scroll">
      <header className="row between reveal" style={{ padding: '18px 0 14px', gap: 12 }}>
        <button type="button" className="ibtn" onClick={onBack} aria-label={t('back')}>
          <span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}><Icon name="back" /></span>
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="title" style={{ fontSize: 26, margin: 0 }}>{t('الإشعارات')}</h1>
        </div>
      </header>

      <PushBanner onNotify={onNotify} />

      {state === 'loading' && <Skeleton rows={4} />}

      {state === 'error' && (
        <div className="card stack gap12">
          <p className="small muted" style={{ margin: 0 }}>{online ? t('loadError') : t('offline')}</p>
          <button type="button" className="btn btn-d btn-sm" onClick={() => { setState('loading'); load() }}>{t('retry')}</button>
        </div>
      )}

      {state === 'ok' && !items.length && (
        <div className="card empty reveal">
          <div className="empty-ico"><Icon name="bell" /></div>
          <p className="muted" style={{ margin: 0 }}>{t('مفيش إشعارات لسه')}</p>
          <p className="small muted" style={{ margin: '6px 0 0' }}>{t('أي إشعار هيوصلك هيظهر هنا ويفضل محفوظ.')}</p>
        </div>
      )}

      {state === 'ok' && !!items.length && (
        <div className="nwrap">
          <div className="nbar">
            <span className="ncount">{fresh.length ? `${fresh.length} ${t('جديد')}` : t('كله مقروء')}</span>
            <span className="nacts">
              {!!fresh.length && <button type="button" className="nbtn" onClick={allRead}>{t('الكل مقروء')}</button>}
              <button type="button" className={`nbtn s${sure ? ' danger' : ''}`} onClick={wipe} style={sure ? { color: 'var(--danger)', borderColor: 'var(--danger)' } : undefined}>
                {sure ? t('متأكد؟ امسح') : t('مسح الكل')}
              </button>
            </span>
          </div>

          {!!fresh.length && <div className="ngrp">{t('جديد')} <b>{fresh.length}</b></div>}
          {fresh.map((n, i) => <Card key={n.id} n={n} index={i} onOpen={open} />)}
          {!!old.length && <div className="ngrp" style={{ marginTop: 14 }}>{t('مقروء')}</div>}
          {old.map((n, i) => <Card key={n.id} n={n} index={i} onOpen={open} />)}
        </div>
      )}
    </div>
  )
}
