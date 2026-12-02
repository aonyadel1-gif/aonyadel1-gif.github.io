import { Icon } from './ui.jsx'
import { useStore } from '../lib/store.jsx'

// شاشة كاملة بتظهر لما التطبيق ميفتحش من غير نت (مفيش نسخة محفوظة على الجهاز)
export function OfflineScreen() {
  const { t } = useStore()
  const retry = () => window.location.reload()
  return (
    <div className="shell" style={{ alignItems: 'center', justifyContent: 'center', padding: '0 26px' }}>
      <div style={{ width: '100%', maxWidth: 380, textAlign: 'center' }}>
        <div
          style={{
            width: 96, height: 96, margin: '0 auto 20px', borderRadius: 28, display: 'grid', placeItems: 'center',
            background: 'linear-gradient(145deg, var(--gold), var(--gold-text))', color: 'var(--navy)',
            boxShadow: '0 18px 40px -20px var(--gold)',
          }}
        >
          <Icon name="wifi" style={{ width: 44, height: 44 }} />
        </div>
        <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 10, lineHeight: 1.4 }}>{t('offTitle')}</div>
        <div className="small muted" style={{ lineHeight: 1.9 }}>{t('offBody')}</div>
        <div className="small muted" style={{ lineHeight: 1.9, marginTop: 4 }}>{t('offHint')}</div>
        <button type="button" className="btn btn-gold" style={{ marginTop: 22, width: '100%' }} onClick={retry}>
          {t('retry')}
        </button>
      </div>
    </div>
  )
}

// شريط صغير فوق أي شاشة لما النت يقطع، عشان الشخص يعرف إن البيانات اللي شايفها قديمة
export function OfflineBar({ onRetry }) {
  const { t } = useStore()
  return (
    <button
      type="button"
      onClick={onRetry || (() => window.location.reload())}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', border: 0,
        background: 'var(--gold-soft)', color: 'var(--gold-text)', padding: '7px 56px', fontSize: 12.5,
        fontWeight: 700, cursor: 'pointer',
      }}
    >
      <Icon name="wifi" size="sm" />
      <span>{t('offBar')}</span>
      <span style={{ textDecoration: 'underline', opacity: 0.85 }}>{t('retry')}</span>
    </button>
  )
}
