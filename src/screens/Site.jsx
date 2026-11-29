import { useStore } from '../lib/store.jsx'
import { Icon, Logo } from '../components/ui.jsx'
import { Head } from './Main.jsx'

// لينك الموقع الحالي. ممكن يتغير من VITE_SITE_URL في .env.local
const SITE_URL = 'https://aonyadel1-gif.github.io/'
const SITE_LABEL = SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, '')

const FEATURES = [
  { icon: 'join', title: 'تسجيل الأعضاء', text: 'سجّل بياناتك كاملة وانضم إلى الأسرة' },
  { icon: 'calendar', title: 'الفعاليات', text: 'مواعيد الأسرة واجتماعاتها القادمة' },
  { icon: 'quiz', title: 'المسابقات', text: 'المسابقات المفتوحة والفائزين' },
  { icon: 'archive', title: 'الأرشيف', text: 'صور الأسرة وذكرياتها' },
]

// مشاركة الرابط. لو الجهاز مش بيدعم المشاركة بننسخه.
async function shareSite(onNotify, copiedText) {
  try {
    if (navigator.share) {
      await navigator.share({ title: 'أسرة آڤا مينا', url: SITE_URL })
      return
    }
    await navigator.clipboard.writeText(SITE_URL)
    onNotify?.(copiedText)
  } catch {
    /* المستخدم لغى المشاركة: مفيش داعي لرسالة */
  }
}

export default function SiteScreen({ onBack, onNotify }) {
  const { t } = useStore()

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow="الموقع الرسمي" title="موقع الأسرة" />

      <section
        className="reveal d1"
        style={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: 24,
          padding: '28px 22px',
          background: 'linear-gradient(160deg, var(--navy, #1f2a3a), #2b3a52)',
          color: 'var(--on-navy, #f6efd9)',
          boxShadow: '0 16px 36px rgba(31,42,58,0.28)',
          textAlign: 'center',
          display: 'grid',
          justifyItems: 'center',
          gap: 12,
        }}
      >
        <Logo size={84} ring />
        <h2 className="h2" style={{ margin: 0, fontFamily: 'var(--f-disp)' }}>أسرة آڤا مينا</h2>
        <p className="small" style={{ margin: 0, opacity: 0.85 }}>علوم مالية وإدارية · سوهاج</p>

        <a
          href={SITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          dir="ltr"
          style={{
            marginTop: 4,
            padding: '8px 16px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.12)',
            border: '1px solid rgba(232,176,74,0.5)',
            color: 'inherit',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: 14,
            wordBreak: 'break-all',
          }}
        >
          {SITE_LABEL}
        </a>

        <div className="row gap8" style={{ justifyContent: 'center', flexWrap: 'wrap', marginTop: 6 }}>
          <a
            className="btn btn-p btn-sm"
            href={SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{ background: 'var(--gold)', color: '#1c1503' }}
          >
            <Icon name="play" size="sm" /> افتح الموقع
          </a>
          <button
            type="button"
            className="btn btn-sm btn-soft"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(SITE_URL)
                onNotify?.(t('copied'))
              } catch {
                onNotify?.(t('loadError'))
              }
            }}
          >
            <Icon name="copy" size="sm" /> نسخ الرابط
          </button>
          <button type="button" className="btn btn-sm btn-soft" onClick={() => shareSite(onNotify, t('copied'))}>
            <Icon name="share" size="sm" /> مشاركة
          </button>
        </div>
      </section>

      <p className="h3 reveal d2" style={{ margin: '26px 0 12px' }}>ماذا في الموقع؟</p>
      <div className="stack gap12 reveal d2">
        {FEATURES.map((f) => (
          <div key={f.title} className="card row gap12" style={{ padding: 14 }}>
            <span className="av" style={{ width: 44, height: 44, background: 'var(--gold-soft)' }}>
              <Icon name={f.icon} size="sm" />
            </span>
            <div style={{ minWidth: 0 }}>
              <p className="h3" style={{ margin: 0 }}>{f.title}</p>
              <p className="small muted" style={{ margin: 0 }}>{f.text}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="small muted" style={{ textAlign: 'center', marginTop: 22, lineHeight: 1.8 }}>
        يفتح الموقع في المتصفح، ويبقى التطبيق يعمل حتى دون إنترنت.
      </p>
    </div>
  )
}
