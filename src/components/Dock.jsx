import { useStore } from '../lib/store.jsx'
import { Icon } from './ui.jsx'

// الشريط السفلي: 6 أزرار. المكتبة بتظهر بس لو الأمين فعّلها.
export default function Dock({ active, onTab, onMore, libraryVisible, staff }) {
  const { t } = useStore()
  const items = [
    { id: 'home', label: t('home'), icon: 'home' },
    { id: 'quiz', label: t('quiz'), icon: 'quiz' },
    !staff && { id: 'join', label: t('join'), icon: 'join' },
    libraryVisible && { id: 'library', label: t('library'), icon: 'library' },
    { id: 'archive', label: t('archive'), icon: 'archive' },
    { id: 'more', label: t('more'), icon: 'more' },
  ].filter(Boolean)

  return (
    <nav className="dock" aria-label={t('home')} style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map((it) => {
        const on = active === it.id
        return (
          <button
            key={it.id}
            type="button"
            className={`tab ${on ? 'on' : ''}`}
            aria-current={on ? 'page' : undefined}
            onClick={() => (it.id === 'more' ? onMore() : onTab(it.id))}
          >
            <span className="w">
              <Icon name={it.icon} size="sm" />
            </span>
            {it.label}
          </button>
        )
      })}
    </nav>
  )
}
