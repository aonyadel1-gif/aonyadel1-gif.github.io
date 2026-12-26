// ترتيب الشهر في الرئيسية: بيتقرأ من إعدادات الموقع (بيحدّثه الأمين من لوحة الأرقام)،
// فكل الأعضاء بيشوفوا نفس الترتيب من غير صلاحيات زيادة.
import { useStore } from '../lib/store.jsx'
import { useMe } from '../lib/member.js'
import { FT, isOn } from '../lib/features.js'
import { readBoard, monthLabel } from '../lib/board.js'

export default function MonthlyBoard({ onOpen }) {
  const { t, S } = useStore()
  const { me } = useMe()
  const board = readBoard(S)
  if (!isOn(S, FT.board) || !board || !board.rows.length) return null
  const mine = String(me?.full_name || '').trim().split(/\s+/).slice(0, 2).join(' ')
  const myRow = board.rows.find((r) => r.n === mine)

  return (
    <section className="card board reveal d2" aria-label={t('ترتيب الشهر')}>
      <div className="board-top">
        <span className="board-tape" aria-hidden="true" />
        <b className="board-title">🏆 {t('ترتيب الشهر')}</b>
        <span className="board-month">{monthLabel(board.month)}</span>
      </div>
      <ol className="board-list">
        {board.rows.map((r) => (
          <li key={r.n + r.i} className={'board-row' + (myRow && myRow.n === r.n ? ' mine' : '')}>
            <span className={'board-i' + (r.i <= 3 ? ' top' : '')}>{r.i}</span>
            <span className="board-n">{r.n}</span>
            <span className="board-p">{r.p}</span>
          </li>
        ))}
      </ol>
      {myRow ? (
        <p className="board-me">
          {t('انت رقم')} <b>{myRow.i}</b> {t('بـ')} <b>{myRow.p}</b> {t('نقطة')}
        </p>
      ) : (
        <p className="board-me muted">{t('حضر اجتماع أو شارك في مسابقة عشان تدخل الترتيب')}</p>
      )}
      {onOpen && (
        <button type="button" className="board-link" onClick={() => onOpen('attendance')}>
          {t('اعرف حضورك')} ‹
        </button>
      )}
    </section>
  )
}
