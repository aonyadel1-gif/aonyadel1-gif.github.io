import { useStore } from '../lib/store.jsx'
import { Icon } from './ui.jsx'
import CollageIcon from './CollageIcon.jsx'

// الشريط السفلي: 6 أزرار. المكتبة بتظهر بس لو الأمين فعّلها. زر الحضور فتح مكان سؤال اليوم، وسؤال اليوم فضل في الرئيسية.
export default function Dock({ active, onTab, onMore, onAssistant, assistantOn, libraryVisible, staff }) {
  const { t, theme } = useStore()
  const collage = theme === 'collage' || theme === 'collage-night'
  const items = [
    { id: 'home', label: t('home'), icon: 'home' },
    { id: 'attendance', label: t('حضور'), icon: 'check' },
    !staff && { id: 'join', label: t('join'), icon: 'join' },
    libraryVisible && { id: 'library', label: t('library'), icon: 'library' },
    { id: 'archive', label: t('archive'), icon: 'archive' },
    { id: 'more', label: t('more'), icon: 'more' },
    { id: 'assistant', label: 'Assistant', icon: 'sparkle', ai: true },
  ].filter(Boolean)

  return (
    <nav className="dock" aria-label={t('home')} style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map((it) => {
        const on = it.ai ? !!assistantOn : active === it.id
        return (
          <button
            key={it.id}
            type="button"
            className={`tab ${on ? 'on' : ''}${it.ai ? ' tab-ai' : ''}`}
            aria-current={on ? 'page' : undefined}
            aria-label={it.ai ? 'Assistant' : undefined}
            onClick={() => (it.ai ? onAssistant() : it.id === 'more' ? onMore() : onTab(it.id))}
          >
            <span className="w">
              {collage ? <CollageIcon name={it.icon} /> : <Icon name={it.icon} size="sm" />}
            </span>
            {it.label}
          </button>
        )
      })}
    </nav>
  )
}
