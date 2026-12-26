// ألبومات الفعاليات: صور كل فعالية في ألبوم باسمها، مضغوطة على الجهاز قبل الرفع
// (الحد الأقصى 1400 بكسل، جودة 0.8) عشان مساحة التخزين متتمليش بسرعة.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, Tag, ask, pubUrl, shrinkImg, BUCKET } from './kit.jsx'

export function AlbumsTab() {
  const [rows, setRows] = useState(null)
  const [album, setAlbum] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(0)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('gallery_photos').select('*').order('created_at', { ascending: false }).limit(1000)
    if (error) {
      setMsg(error.message)
      setRows([])
      return
    }
    setRows(data || [])
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const groups = useMemo(() => {
    const g = {}
    ;(rows || []).forEach((r) => {
      const k = (r.caption || 'من غير ألبوم').trim() || 'من غير ألبوم'
      ;(g[k] = g[k] || []).push(r)
    })
    return Object.entries(g).sort((a, b) => b[1].length - a[1].length)
  }, [rows])

  async function upload(list) {
    const name = album.trim()
    if (!name) return setMsg('اكتب اسم الألبوم (اسم الفعالية) الأول')
    if (!list.length) return
    setBusy(true)
    setMsg('')
    setDone(0)
    let ok = 0
    for (const f of list) {
      try {
        const blob = await shrinkImg(f, 1400)
        if (!blob) throw new Error('الصورة غير مقروءة')
        const path = `gallery/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
        const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' })
        if (up.error) throw up.error
        const ins = await supabase.from('gallery_photos').insert({ image_path: path, caption: name })
        if (ins.error) throw ins.error
        ok++
      } catch (e) {
        setMsg('وقفت عند صورة: ' + (e.message || 'خطأ'))
        break
      }
      setDone(ok)
    }
    setBusy(false)
    if (ok) {
      setMsg(`اترفع ${ok} صورة في ألبوم «${name}» ✓`)
      setAlbum('')
      load()
    }
  }

  async function del(r) {
    if (!(await ask('حذف الصورة من الألبوم؟'))) return
    await supabase.storage.from(BUCKET).remove([r.image_path])
    await supabase.from('gallery_photos').delete().eq('id', r.id)
    load()
  }

  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
        اكتب اسم الفعالية (هو نفسه اسم الألبوم)، واختار الصور — بتتصغّر على جهازك قبل الرفع،
        فالصورة اللي ٤ ميجا بتنزل حوالي ٣٠٠ كيلو.
      </p>
      <div className="card stack gap8" style={{ padding: 12 }}>
        <input className="input" placeholder="اسم الفعالية / الألبوم" value={album} onChange={(e) => setAlbum(e.target.value)} aria-label="اسم الألبوم" list="albums-list" />
        <datalist id="albums-list">
          {groups.map(([g]) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <input
          className="input"
          type="file"
          accept="image/*"
          multiple
          disabled={busy}
          aria-label="صور الألبوم"
          onChange={(e) => {
            const inp = e.target
            const l = Array.from(inp.files || [])
            upload(l).finally(() => {
              try {
                inp.value = ''
              } catch {
                /* ignore */
              }
            })
          }}
        />
        {busy && <p className="small muted" style={{ margin: 0 }}>بيرفع… {done}</p>}
        {msg && <p className="small" role="status" style={{ margin: 0, color: msg.includes('✓') ? 'var(--gold-text)' : 'var(--danger)' }}>{msg}</p>}
      </div>

      {rows === null && <p className="small muted">بيحمّل…</p>}
      {rows && !groups.length && <p className="small muted">مفيش صور لسه.</p>}
      {groups.map(([g, list]) => (
        <section key={g} className="card stack gap8" style={{ padding: 12 }}>
          <div className="row between" style={{ alignItems: 'center' }}>
            <b>🖼️ {g}</b>
            <Tag>{list.length} صورة</Tag>
          </div>
          <div className="alb-grid">
            {list.map((r) => (
              <figure key={r.id} className="alb-cell">
                <img src={pubUrl(r.image_path)} alt="" loading="lazy" />
                <button type="button" className="alb-del" aria-label="حذف الصورة" onClick={() => del(r)}>×</button>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
