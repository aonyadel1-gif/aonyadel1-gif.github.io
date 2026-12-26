// تبويب الرحلات: الأمين بيحوّل أي نموذج لرحلة/خلوة، ويحدد عدد الأماكن،
// ويشوف كام واحد سجل. التسجيل نفسه من صفحة النماذج عند الأعضاء.
import { useCallback, useEffect, useState } from 'react'
import { Btn, Tag } from './kit.jsx'
import { useSettings } from './tabs3.jsx'
import { cacheFlag } from '../../lib/features.js'
import { loadForms, countSignups, readTrips, TRIP_KEY } from '../../lib/trips.js'

const KINDS = [['khulwa', '⛪ خلوة'], ['trip', '🚌 رحلة'], ['other', '🎪 فعالية']]

export function TripsTab({ go }) {
  const { S, save, loading } = useSettings()
  const [forms, setForms] = useState(null)
  const [counts, setCounts] = useState({})
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const cfg = readTrips(S)

  const load = useCallback(async () => {
    try {
      const f = await loadForms()
      setForms(f)
      const c = {}
      for (const x of f) c[x.id] = await countSignups(x.id)
      setCounts(c)
    } catch (e) {
      setMsg(e.message || 'تعذر التحميل')
      setForms([])
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  async function put(next) {
    setBusy('save')
    setMsg('')
    try {
      const val = JSON.stringify(next)
      await save([{ key: TRIP_KEY, value: val }])
      cacheFlag(TRIP_KEY, val)
      setMsg('اتحفظ ✓')
      setTimeout(() => setMsg(''), 1500)
    } catch (e) {
      setMsg(e.message || 'تعذر الحفظ')
    }
    setBusy('')
  }

  const setOne = (id, patch) => {
    const next = { ...cfg, [id]: { ...(cfg[id] || { places: 30, kind: 'khulwa' }), ...patch } }
    put(next)
  }
  const remove = (id) => {
    const next = { ...cfg }
    delete next[id]
    put(next)
  }

  if (loading) return <p className="small muted">بيحمّل…</p>

  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
        الرحلات بتتبني على النماذج الموجودة: اعمل نموذج في «النماذج» بالأسئلة اللي محتاجها (الاسم، الموبايل، أي حاجة)،
        وبعدين فعّله هنا كرحلة وحدد عدد الأماكن. الأعضاء بيسجلوا من جوه التطبيق، وبيشوفوا الأماكن الباقية.
      </p>
      <Btn onClick={() => go('frm')}>＋ اعمل نموذج جديد للرحلة</Btn>

      {forms === null && <p className="small muted">بيحمّل…</p>}
      {forms && !forms.length && <p className="small muted">مفيش نماذج ظاهرة للأعضاء. اعمل واحد الأول.</p>}

      {(forms || []).map((f) => {
        const meta = cfg[f.id]
        const n = counts[f.id]
        const places = Number(meta?.places) || 0
        const left = n === null || n === undefined ? null : Math.max(0, places - n)
        return (
          <section key={f.id} className={'card stack gap8' + (meta ? ' trip-on' : '')} style={{ padding: 12 }}>
            <div className="row between" style={{ alignItems: 'center' }}>
              <b>{f.title}</b>
              {meta ? <Tag tone="ok">مفعّلة كرحلة</Tag> : <Tag>نموذج عادي</Tag>}
            </div>
            {f.description && <p className="small muted" style={{ margin: 0 }}>{String(f.description).slice(0, 140)}</p>}
            {meta ? (
              <>
                <div className="row gap8" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                  <label className="small row gap8" style={{ alignItems: 'center' }}>
                    النوع
                    <select className="input" style={{ width: 'auto', height: 40 }} value={meta.kind || 'khulwa'} onChange={(e) => setOne(f.id, { kind: e.target.value })}>
                      {KINDS.map(([k, l]) => (
                        <option key={k} value={k}>{l}</option>
                      ))}
                    </select>
                  </label>
                  <label className="small row gap8" style={{ alignItems: 'center' }}>
                    الأماكن
                    <input
                      className="input"
                      type="number"
                      min={1}
                      max={500}
                      style={{ width: 90, height: 40 }}
                      value={places || ''}
                      onChange={(e) => setOne(f.id, { places: Math.max(1, Math.min(500, Number(e.target.value) || 1)) })}
                    />
                  </label>
                </div>
                <p className="small" style={{ margin: 0 }}>
                  سجلوا: <b>{n === null ? '—' : n}</b>
                  {n !== null && <> · باقي <b>{left}</b> مكان</>}
                  {n === null && <span className="muted"> · العدد مش ظاهر (صلاحيات)</span>}
                </p>
                <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                  <Btn onClick={() => go('frm')}>شوف التسجيلات</Btn>
                  <Btn disabled={busy === 'save'} onClick={() => remove(f.id)}>شيلها من الرحلات</Btn>
                </div>
              </>
            ) : (
              <Btn kind="p" disabled={busy === 'save'} onClick={() => setOne(f.id, { places: 30, kind: 'khulwa' })}>فعّلها كرحلة</Btn>
            )}
          </section>
        )
      })}
      {msg && <p className="small" role="status" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
    </div>
  )
}
