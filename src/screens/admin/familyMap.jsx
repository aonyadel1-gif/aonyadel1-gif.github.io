// خريطة الأسرة: الأعضاء متجمّعين بالمحافظة والمركز والقرية.
// مفيش إحداثيات في البيانات، فالمقصود «خريطة المناطق»: مربعات بأحجام حسب العدد،
// تدوس على منطقة تشوف اللي فيها. كله على الجهاز من جدول الأعضاء — مفيش أي تغيير في الجداول.
import { useMemo, useState } from 'react'
import { useMembers } from './members.jsx'
import { useStore } from '../../lib/store.jsx'
import { FT, isOn } from '../../lib/features.js'
import '../../styles/family4.css'

const nk = (s) => String(s || '').trim()
const key = (s) => nk(s).replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ')

export function FamilyMapTab() {
  const { all, loading } = useMembers()
  const { S } = useStore()
  const on = isOn(S, FT.map)
  const [gov, setGov] = useState('')
  const [dist, setDist] = useState('')
  const [q, setQ] = useState('')

  // تجميع: محافظة → مركز → أعضاء
  const tree = useMemo(() => {
    const o = {}
    all.forEach((m) => {
      const g = nk(m.governorate) || 'من غير محافظة'
      const d = nk(m.district) || 'من غير مركز'
      const gg = o[g] || (o[g] = { name: g, n: 0, dists: {} })
      gg.n++
      const dd = gg.dists[d] || (gg.dists[d] = { name: d, n: 0, list: [] })
      dd.n++
      dd.list.push(m)
    })
    return Object.values(o).sort((a, b) => b.n - a.n)
  }, [all])

  const max = tree.reduce((s, g) => Math.max(s, g.n), 1)
  const cur = tree.find((g) => g.name === gov) || null
  const curD = cur ? Object.values(cur.dists).find((d) => d.name === dist) || null : null
  const list = useMemo(() => {
    const s = q.trim()
    const base = curD ? curD.list : cur ? Object.values(cur.dists).flatMap((d) => d.list) : all
    return base.filter((m) => !s || [m.full_name, m.village, m.district, m.governorate].some((v) => String(v || '').includes(s)))
  }, [all, cur, curD, q])

  if (!on) return <p className="small muted">«خريطة الأسرة» مقفولة. شغّلها من «مميزات الأسرة».</p>
  if (loading) return <p className="small muted">بيحمّل…</p>

  return (
    <div className="stack gap12">
      <section className="mp-map" aria-label="خريطة الأسرة">
        <span className="mp-map-tape" aria-hidden="true" />
        <div className="row between" style={{ alignItems: 'baseline' }}>
          <b className="sb-h">🗺️ خريطة الأسرة</b>
          <span className="small muted">{all.length} عضو · {tree.length} محافظة</span>
        </div>

        <div className="mp-tiles">
          <button type="button" className={'mp-tile' + (gov ? '' : ' on')} onClick={() => { setGov(''); setDist('') }}>
            <b>كل الأسرة</b>
            <span>{all.length}</span>
          </button>
          {tree.map((g) => (
            <button
              key={g.name}
              type="button"
              className={'mp-tile' + (gov === g.name ? ' on' : '')}
              style={{ flexGrow: 1 + Math.round((g.n / max) * 2) }}
              onClick={() => { setGov(g.name); setDist('') }}
            >
              <b>{g.name}</b>
              <span>{g.n} عضو · {Object.keys(g.dists).length} مركز</span>
            </button>
          ))}
        </div>

        {cur && (
          <div className="mp-tiles" style={{ marginTop: 8 }}>
            {Object.values(cur.dists)
              .sort((a, b) => b.n - a.n)
              .map((d) => (
                <button
                  key={d.name}
                  type="button"
                  className={'mp-tile sm' + (dist === d.name ? ' on' : '')}
                  onClick={() => setDist(dist === d.name ? '' : d.name)}
                >
                  <b>{d.name}</b>
                  <span>{d.n}</span>
                </button>
              ))}
          </div>
        )}

        <p className="small muted" style={{ margin: '8px 0 0' }}>
          {curD ? `${curD.name} — ${curD.n} عضو` : cur ? `${cur.name} — ${cur.n} عضو` : 'دوس على محافظة تشوف مراكزها، وبعدين على مركز تشوف أعضاؤه.'}
        </p>
      </section>

      <input className="input" type="search" placeholder="ابحث بالاسم أو القرية أو المركز" value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="stack gap8">
        <b className="small">{list.length} عضو</b>
        {!list.length && <p className="small muted">مفيش أعضاء هنا.</p>}
        {list.slice(0, 200).map((m) => (
          <div key={m.id} className="mp-row">
            <b className="mp-row-n">{m.full_name}</b>
            <span className="mp-row-s">{[m.village, m.district, m.governorate].filter(Boolean).join(' · ') || 'من غير عنوان'}</span>
          </div>
        ))}
        {list.length > 200 && <p className="small muted">وفيه {list.length - 200} كمان — استخدم البحث.</p>}
      </div>
    </div>
  )
}
