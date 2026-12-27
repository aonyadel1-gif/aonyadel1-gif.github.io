import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn, ask, waLink } from './kit.jsx'

const norm = (s) => (s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim()

function loadImg(src) {
  return new Promise((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = src
  })
}

function drawCert(canvas, img, name, o) {
  const max = 1600
  const k = Math.min(1, max / img.naturalWidth)
  canvas.width = Math.round(img.naturalWidth * k)
  canvas.height = Math.round(img.naturalHeight * k)
  const c = canvas.getContext('2d')
  c.drawImage(img, 0, 0, canvas.width, canvas.height)
  c.fillStyle = o.color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.direction = 'rtl'
  const fam = getComputedStyle(document.body).fontFamily
  c.font = `${o.bold ? '700' : '400'} ${Math.round((o.size / 100) * canvas.width)}px ${fam}`
  c.fillText(name, (o.x / 100) * canvas.width, (o.y / 100) * canvas.height, canvas.width * 0.9)
}

const toBlob = (canvas) => new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9))

export function CertTool() {
  const [open, setOpen] = useState(false)
  const [tpl, setTpl] = useState(null) // { img, url }
  const [o, setO] = useState({ x: 50, y: 50, size: 6, color: '#1c2a4d', bold: true })
  const [sample, setSample] = useState('اسم العضو')
  const [members, setMembers] = useState([])
  const [mode, setMode] = useState('pick') // pick | quiz | daily
  const [picked, setPicked] = useState({})
  const [n, setN] = useState(3)
  const [q, setQ] = useState('')
  const [quiz, setQuiz] = useState([])
  const [daily, setDaily] = useState([])
  const [caption, setCaption] = useState('مبروك! شهادة تقدير من أسرة Ava Mina')
  const [done, setDone] = useState({})
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const cv = useRef(null)

  useEffect(() => {
    if (!open || members.length) return
    ;(async () => {
      const m = await supabase.from('members').select('id,full_name,phone').order('full_name').limit(2000)
      setMembers(m.data || [])
      const r = await supabase.from('quiz_results').select('name,score,total,seconds').order('score', { ascending: false }).limit(200)
      setQuiz((r.data || []).sort((a, b) => b.score - a.score || (a.seconds ?? 9e9) - (b.seconds ?? 9e9)))
      const a = await supabase.from('daily_answers').select('member_id,points').limit(20000)
      const t = {}
      ;(a.data || []).forEach((x) => (t[x.member_id] = (t[x.member_id] || 0) + (x.points || 0)))
      setDaily(Object.entries(t).map(([id, pts]) => ({ id, pts })).sort((x, y) => y.pts - x.pts))
    })()
  }, [open, members.length])

  useEffect(() => {
    if (tpl && cv.current) drawCert(cv.current, tpl.img, sample || ' ', o)
  }, [tpl, o, sample, open])

  const byId = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members])
  const byName = useMemo(() => {
    const mp = {}
    members.forEach((m) => (mp[norm(m.full_name)] = m))
    return mp
  }, [members])

  // المستلمين حسب الوضع: { key, name, member }
  const recipients = useMemo(() => {
    if (mode === 'pick') return Object.keys(picked).filter((k) => picked[k]).map((id) => ({ key: id, name: byId[id]?.full_name || '', member: byId[id] }))
    if (mode === 'quiz')
      return quiz.slice(0, n).map((x, i) => {
        const m = byName[norm(x.name)]
        return { key: 'q' + i, name: m?.full_name || x.name, member: m, note: `${x.score}/${x.total}` }
      })
    return daily.slice(0, n).map((x) => ({ key: x.id, name: byId[x.id]?.full_name || '', member: byId[x.id], note: x.pts + ' نقطة' }))
  }, [mode, picked, n, quiz, daily, byId, byName])

  async function onTpl(file) {
    if (!file) return
    const url = URL.createObjectURL(file)
    try {
      setTpl({ img: await loadImg(url), url })
    } catch {
      setMsg('تعذر فتح هذه الصورة')
    }
  }

  async function render(name) {
    const c = document.createElement('canvas')
    drawCert(c, tpl.img, name, o)
    return toBlob(c)
  }

  async function toApp(r) {
    if (!r.member) throw new Error('هذا العضو غير مربوط بحساب في الأعضاء')
    const blob = await render(r.name)
    const path = 'certs/' + crypto.randomUUID() + '.jpg'
    const up = await supabase.storage.from('member-posters').upload(path, blob, { contentType: 'image/jpeg' })
    if (up.error) throw up.error
    const ins = await supabase.from('member_posters').insert({ member_id: r.member.id, image_path: path, caption: caption.trim() })
    if (ins.error) {
      await supabase.storage.from('member-posters').remove([path])
      throw ins.error
    }
    setDone((d) => ({ ...d, [r.key]: (d[r.key] || '') + '✅ في التطبيق ' }))
  }

  async function sendApp(r) {
    setBusy(r.key)
    setMsg('')
    try {
      await toApp(r)
    } catch (e) {
      setMsg(e.message || 'حصل خطأ')
    }
    setBusy('')
  }

  async function sendAll() {
    const list = recipients.filter((r) => r.member && !/في التطبيق/.test(done[r.key] || ''))
    if (!list.length) return setMsg('لا أحد مربوط بحساب بعد')
    if (!(await ask(`هل تريد إرسال الشهادة إلى ${list.length} عضو داخل تطبيقهم؟`))) return
    setBusy('all')
    setMsg('')
    let ok = 0
    for (const r of list) {
      try {
        await toApp(r)
        ok++
      } catch (e) {
        setMsg(e.message || 'حصل خطأ')
      }
    }
    setBusy('')
    setMsg(`أُرسلت ${ok} من ${list.length}`)
  }

  async function sendWa(r) {
    setMsg('')
    const blob = await render(r.name)
    const file = new File([blob], 'certificate.jpg', { type: 'image/jpeg' })
    const text = caption.trim()
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text })
        setDone((d) => ({ ...d, [r.key]: (d[r.key] || '') + '📲 تمت المشاركة ' }))
        return
      }
    } catch (e) {
      if (e?.name === 'AbortError') return
    }
    // لو الجهاز مابيشاركش ملفات: ننزّل الصورة ونفتح الواتساب برقمه
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `شهادة-${r.name}.jpg`
    a.click()
    if (r.member?.phone) window.open(waLink(r.member.phone, text), '_blank', 'noopener,noreferrer')
    setDone((d) => ({ ...d, [r.key]: (d[r.key] || '') + '⬇️ تم التنزيل ' }))
    setMsg('تم تنزيل الصورة. أرسلها في الواتساب الذي فُتح (لا يقبل الواتساب صورة جاهزة من رابط).')
  }

  async function download(r) {
    const blob = await render(r.name)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `شهادة-${r.name}.jpg`
    a.click()
  }

  const shownMembers = members.filter((m) => !q.trim() || (m.full_name || '').includes(q.trim())).slice(0, 80)
  const slider = (label, key, min, max, step = 1) => (
    <label className="stack gap8 small">
      <span className="row between"><span>{label}</span><b>{o[key]}</b></span>
      <input type="range" min={min} max={max} step={step} value={o[key]} onChange={(e) => setO({ ...o, [key]: +e.target.value })} />
    </label>
  )

  return (
    <section className="card stack gap12" style={{ padding: 14 }}>
      <div className="row between" style={{ alignItems: 'center' }}>
        <b>🎓 شهادات تقدير</b>
        <Btn kind={open ? 'd' : 'p'} onClick={() => setOpen(!open)}>{open ? 'اقفل' : 'افتح'}</Btn>
      </div>
      {open && (
        <div className="stack gap12">
          <p className="small muted" style={{ margin: 0 }}>1) ارفع صورة الشهادة الفاضية. 2) ظبّط مكان الاسم. 3) اختار مين تكرّمه. 4) ابعتها واتساب أو تظهر للعضو في الرئيسية عنده.</p>
          <label className="label" htmlFor="cert-tpl">صورة الشهادة (قالب)</label>
          <input id="cert-tpl" className="input" type="file" accept="image/*" onChange={(e) => onTpl(e.target.files?.[0])} />
          {tpl && (
            <>
              <canvas ref={cv} style={{ width: '100%', height: 'auto', borderRadius: 12, border: '1px solid var(--line, #e5dfd2)' }} />
              <label className="label" htmlFor="cert-sample">اسم للتجربة (المعاينة)</label>
              <input id="cert-sample" className="input" value={sample} onChange={(e) => setSample(e.target.value)} />
              {slider('مكان الاسم: يمين/شمال (%)', 'x', 0, 100)}
              {slider('مكان الاسم: فوق/تحت (%)', 'y', 0, 100)}
              {slider('حجم الخط', 'size', 2, 14, 0.5)}
              <div className="row gap12" style={{ alignItems: 'center' }}>
                <label className="small row gap8" style={{ alignItems: 'center' }}>اللون <input type="color" value={o.color} onChange={(e) => setO({ ...o, color: e.target.value })} /></label>
                <label className="small row gap8" style={{ alignItems: 'center' }}><input type="checkbox" checked={o.bold} onChange={(e) => setO({ ...o, bold: e.target.checked })} /> خط تقيل</label>
              </div>

              <b style={{ marginTop: 8 }}>مين تكرّمه؟</b>
              <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                {[['pick', 'أختار أعضاء'], ['quiz', 'الأعلى في الامتحان'], ['daily', 'الأعلى في سؤال اليوم']].map(([k, l]) => (
                  <Btn key={k} kind={mode === k ? 'p' : 'd'} onClick={() => setMode(k)}>{l}</Btn>
                ))}
              </div>
              {mode !== 'pick' && (
                <label className="row gap8 small" style={{ alignItems: 'center' }}>أول
                  <input className="input" type="number" min="1" max="50" style={{ width: 80 }} value={n} onChange={(e) => setN(Math.max(1, Math.min(50, +e.target.value || 1)))} /> أعضاء
                </label>
              )}
              {mode === 'pick' && (
                <>
                  <input className="input" type="search" placeholder="دوّر على عضو..." value={q} onChange={(e) => setQ(e.target.value)} />
                  <div className="stack gap8" style={{ maxHeight: 220, overflowY: 'auto' }}>
                    {shownMembers.map((m) => (
                      <label key={m.id} className="row gap8 small" style={{ alignItems: 'center' }}>
                        <input type="checkbox" checked={!!picked[m.id]} onChange={(e) => setPicked({ ...picked, [m.id]: e.target.checked })} /> {m.full_name}
                      </label>
                    ))}
                  </div>
                </>
              )}

              <label className="label" htmlFor="cert-cap">الكلمة التي تظهر مع الشهادة</label>
              <input id="cert-cap" className="input" value={caption} onChange={(e) => setCaption(e.target.value)} />

              <b>المستلمين ({recipients.length})</b>
              {recipients.map((r) => (
                <div key={r.key} className="card stack gap8" style={{ padding: 10 }}>
                  <div className="row between small" style={{ alignItems: 'center', gap: 8 }}>
                    <span style={{ flex: 1 }}><b>{r.name}</b>{r.note ? ` · ${r.note}` : ''}{!r.member && <span className="muted"> · غير موجود في الأعضاء</span>}</span>
                    <span className="muted">{done[r.key]}</span>
                  </div>
                  <div className="row gap8" style={{ flexWrap: 'wrap' }}>
                    <Btn onClick={() => { setSample(r.name) }}>معاينة</Btn>
                    <Btn onClick={() => sendWa(r)}>📲 واتساب</Btn>
                    <Btn kind="p" disabled={!r.member || busy === r.key} onClick={() => sendApp(r)}>في تطبيقه</Btn>
                    <Btn onClick={() => download(r)}>⬇️ تنزيل</Btn>
                  </div>
                </div>
              ))}
              {recipients.length > 1 && <Btn kind="p" disabled={busy === 'all'} onClick={sendAll}>ابعت للكل في التطبيق ({recipients.filter((r) => r.member).length})</Btn>}
              {msg && <p className="hint" style={{ margin: 0 }} role="status">{msg}</p>}
            </>
          )}
        </div>
      )}
    </section>
  )
}
