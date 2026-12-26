// صورة تقرير الشهر: ورقة كولاج فيها حضور الأسرة، الافتقاد، وأشطر الخدامين — جاهزة للشير.
import { CW, INK, GOLD, PAPER2, loadFonts, paperSheet, tape, stamp, bar, squiggle, rr, wrap } from './collage.js'

export async function makeMonthReport({
  month = '',
  attPct = 0,
  present = 0,
  meetings = 0,
  fuPct = 0,
  contacted = 0,
  members = 0,
  top = [],
  family = 'أسرة آڤا مينا',
  date = '',
}) {
  await loadFonts()
  const W = CW
  const H = 1480
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  x.direction = 'rtl'
  x.textAlign = 'center'
  paperSheet(x, W, H)
  tape(x, W / 2, 44, 260, -2)

  x.fillStyle = INK
  x.font = '700 66px Amiri, serif'
  x.fillText('تقرير الشهر', W / 2, 178)
  x.fillStyle = GOLD
  x.font = '700 46px Amiri, serif'
  x.fillText(month || '', W / 2, 244)
  squiggle(x, W / 2, 282)

  // حضور الأسرة
  x.fillStyle = PAPER2
  rr(x, 70, 316, W - 140, 292, 22)
  x.fill()
  x.strokeStyle = INK
  x.lineWidth = 3
  rr(x, 70, 316, W - 140, 292, 22)
  x.stroke()
  x.fillStyle = INK
  x.font = '700 34px "IBM Plex Sans Arabic", Amiri, sans-serif'
  x.fillText('حضور الأسرة الشهر ده', W / 2, 366)
  x.font = '700 128px Amiri, serif'
  x.fillText(`${attPct}%`, W / 2, 496)
  x.font = '600 30px "IBM Plex Sans Arabic", Amiri, sans-serif'
  x.fillStyle = GOLD
  x.fillText(`${meetings} اجتماع متتبع · ${present} حضور`, W / 2, 546)
  bar(x, 130, 566, W - 260, attPct, 24)

  // الافتقاد
  const y2 = 660
  x.fillStyle = INK
  x.font = '700 40px Amiri, serif'
  x.textAlign = 'right'
  x.fillText('الافتقاد', W - 90, y2)
  x.textAlign = 'left'
  x.font = '700 40px Amiri, serif'
  x.fillStyle = GOLD
  x.fillText(`${fuPct}%`, 90, y2)
  x.textAlign = 'center'
  bar(x, 90, y2 + 18, W - 180, fuPct, 24)
  x.fillStyle = INK
  x.font = '600 28px "IBM Plex Sans Arabic", Amiri, sans-serif'
  x.fillText(`اتكلمنا مع ${contacted} من ${members} مخدوم الشهر ده`, W / 2, y2 + 84)

  // أشطر الخدامين
  const y3 = 830
  x.fillStyle = INK
  x.font = '700 44px Amiri, serif'
  x.fillText('⭐ أشطر الخدامين', W / 2, y3)
  squiggle(x, W / 2, y3 + 22, 200)
  const list = (top || []).slice(0, 3)
  if (!list.length) {
    x.font = '400 30px "IBM Plex Sans Arabic", Amiri, sans-serif'
    x.fillStyle = GOLD
    x.fillText('لسه مفيش تعيينات كفاية للترتيب', W / 2, y3 + 90)
  }
  list.forEach((r, i) => {
    const y = y3 + 74 + i * 118
    x.fillStyle = PAPER2
    rr(x, 80, y, W - 160, 100, 18)
    x.fill()
    x.strokeStyle = 'rgba(27,26,19,0.35)'
    x.lineWidth = 2
    rr(x, 80, y, W - 160, 100, 18)
    x.stroke()
    x.fillStyle = i === 0 ? '#c9f24d' : PAPER2
    x.beginPath()
    x.arc(W - 160, y + 50, 32, 0, Math.PI * 2)
    x.fill()
    x.strokeStyle = INK
    x.lineWidth = 2.5
    x.stroke()
    x.fillStyle = INK
    x.font = '700 34px Amiri, serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText(i === 0 ? '⭐' : String(i + 1), W - 160, y + 52)
    x.textAlign = 'right'
    x.font = '700 38px Amiri, serif'
    x.fillText(r.name || '', W - 260, y + 44)
    x.textAlign = 'left'
    x.font = '700 34px Amiri, serif'
    x.fillStyle = GOLD
    x.fillText(`${r.score}/100`, 110, y + 44)
    x.fillStyle = 'rgba(27,26,19,0.6)'
    x.font = '600 22px "IBM Plex Sans Arabic", Amiri, sans-serif'
    x.textAlign = 'right'
    x.fillText(`افتقاد ${r.fuPct}% · حضور ${r.attPct}%${r.taskPct == null ? '' : ` · تاسكات ${r.taskPct}%`}`, W - 260, y + 78)
    x.textBaseline = 'alphabetic'
  })

  // ختم الشهر + الفوتر
  stamp(x, month || 'الشهر ده', W - 210, H - 168, -4, 26)
  x.textAlign = 'center'
  x.fillStyle = INK
  x.font = '700 34px Amiri, serif'
  x.fillText(family, W / 2, H - 118)
  x.fillStyle = 'rgba(27,26,19,0.6)'
  x.font = '600 24px "IBM Plex Sans Arabic", Amiri, sans-serif'
  x.fillText(date || '', W / 2, H - 80)
  return await new Promise((res) => c.toBlob(res, 'image/png'))
}

export async function makePraiseCard({ name = '', month = '', score = 0, fuPct = 0, attPct = 0, taskPct = null, family = 'أسرة آڤا مينا', date = '' }) {
  await loadFonts()
  const W = CW
  const H = 1350
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  x.direction = 'rtl'
  x.textAlign = 'center'
  paperSheet(x, W, H)
  tape(x, W / 2, 44, 280, 2)

  x.fillStyle = INK
  x.font = '700 64px Amiri, serif'
  x.fillText('⭐ خادم الشهر', W / 2, 176)
  squiggle(x, W / 2, 212, 240)

  x.font = '700 76px Amiri, serif'
  const lines = wrap(x, name, W - 220)
  let ny = 300
  lines.slice(0, 2).forEach((ln) => {
    x.fillText(ln, W / 2, ny)
    ny += 92
  })
  x.fillStyle = GOLD
  x.font = '700 36px Amiri, serif'
  x.fillText(month || '', W / 2, ny + 8)

  // النقاط
  const cy = ny + 215
  x.strokeStyle = INK
  x.lineWidth = 4
  x.beginPath()
  x.arc(W / 2, cy, 142, 0, Math.PI * 2)
  x.stroke()
  x.strokeStyle = 'rgba(27,26,19,0.2)'
  x.lineWidth = 2
  x.beginPath()
  x.arc(W / 2, cy, 162, 0, Math.PI * 2)
  x.stroke()
  x.fillStyle = INK
  x.font = '700 118px Amiri, serif'
  x.fillText(String(score), W / 2, cy + 30)
  x.font = '600 28px "IBM Plex Sans Arabic", Amiri, sans-serif'
  x.fillStyle = GOLD
  x.fillText('من 100', W / 2, cy + 76)

  // تفصيل النقاط
  const rows = [
    ['افتقاد مخدومينه', fuPct],
    ['حضور مخدومينه', attPct],
    ['التزامه بتاسكاته', taskPct],
  ].filter((r) => r[1] != null)
  let y = cy + 232
  rows.forEach(([label, pct]) => {
    x.fillStyle = INK
    x.font = '700 32px "IBM Plex Sans Arabic", Amiri, sans-serif'
    x.textAlign = 'right'
    x.fillText(label, W - 110, y)
    x.textAlign = 'left'
    x.fillText(`${pct}%`, 110, y)
    x.textAlign = 'center'
    bar(x, 110, y + 16, W - 220, pct, 22)
    y += 108
  })

  x.fillStyle = INK
  x.font = '700 32px Amiri, serif'
  x.fillText('ربنا يبارك تعبك 🤍', W / 2, H - 150)
  x.fillStyle = 'rgba(27,26,19,0.65)'
  x.font = '600 24px "IBM Plex Sans Arabic", Amiri, sans-serif'
  x.fillText([family, date].filter(Boolean).join(' · '), W / 2, H - 96)
  return await new Promise((res) => c.toBlob(res, 'image/png'))
}
