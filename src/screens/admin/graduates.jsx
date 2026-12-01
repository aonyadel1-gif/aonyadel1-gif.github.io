import { useState } from 'react'
import { Modal, Btn } from './kit.jsx'
import { exportMembers, deleteMembers, graduateMany, isExported } from '../../lib/memberData.js'

export const acYear = (d = new Date()) => {
  const y = d.getFullYear()
  const s = d.getMonth() >= 8 ? y : y - 1
  return `${s}/${s + 1}`
}

const names = (ms) => ms.map((m) => m.full_name).join('، ')

// 🎓 تخريج عضو أو مجموعة
export function GraduateDialog({ members, onClose, onDone }) {
  const [y, setY] = useState(acYear())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const one = members.length === 1
  async function go() {
    if (!/^\d{4}\/\d{4}$/.test(y.trim())) return setErr('اكتب السنة بالشكل 2026/2027')
    setBusy(true)
    setErr('')
    try {
      await graduateMany(members.map((m) => m.id), y.trim())
      onDone?.()
      onClose()
    } catch (e) {
      setErr(e.message || String(e))
      setBusy(false)
    }
  }
  return (
    <Modal title={one ? '🎓 تخريج عضو' : `🎓 تخريج ${members.length} عضو`} onClose={onClose}>
      <div className="stack gap12">
        <p className="small" style={{ margin: 0 }}>{one ? members[0].full_name : names(members)}</p>
        <label className="label" htmlFor="gy">سنة التخرج</label>
        <input id="gy" className="input" dir="ltr" value={y} onChange={(e) => setY(e.target.value)} placeholder="2026/2027" />
        <p className="small muted" style={{ margin: 0 }}>
          المتخرج بيطلع من قائمة الأعضاء النشطين ويفضل في تبويب «المتخرجين». بياناته كلها بتفضل زي ما هي، وتقدر تنزّل نسخة منها أو تحذفها بعدين.
        </p>
        {err && <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>{err}</p>}
        <div className="row gap8">
          <button type="button" className="btn btn-p" style={{ flex: 1 }} disabled={busy} onClick={go}>{busy ? '...' : '🎓 تخريج'}</button>
          <button type="button" className="btn btn-d" style={{ flex: 1 }} onClick={onClose}>إلغاء</button>
        </div>
      </div>
    </Modal>
  )
}

// ⬇️ تنزيل نسخة من بيانات عضو/أعضاء
export function ExportDialog({ members, onClose, onDone }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState('')
  const one = members.length === 1
  async function go() {
    setBusy(true)
    setErr('')
    try {
      const name = await exportMembers(members, setMsg)
      setDone(name)
      setMsg('')
      onDone?.()
    } catch (e) {
      setErr(e.message || String(e))
    }
    setBusy(false)
  }
  return (
    <Modal title={one ? '⬇️ نسخة من بيانات العضو' : `⬇️ نسخة من بيانات ${members.length} عضو`} onClose={onClose}>
      <div className="stack gap12">
        <p className="small" style={{ margin: 0 }}>{one ? members[0].full_name : names(members)}</p>
        <p className="small muted" style={{ margin: 0 }}>
          هينزل ملف ZIP على جهازك فيه: بياناته الأساسية، كل حاجة مسجلة باسمه (حضور، ملاحظات، اختبارات، قصص، تسليمات)، وصوره وملفاته. الملف بيتنزّل عندك بس — مش بيترفع على نت ولا بيتشارك مع حد.
        </p>
        {busy && <p className="small" style={{ margin: 0 }}>{msg || 'بيجهّز...'}</p>}
        {done && <p className="small" style={{ color: 'var(--ok, #2e7d32)', margin: 0 }}>✓ نزل الملف: {done}</p>}
        {err && <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>ماتمش: {err}</p>}
        <div className="row gap8">
          <button type="button" className="btn btn-p" style={{ flex: 1 }} disabled={busy} onClick={go}>{busy ? '...' : done ? '⬇️ نزّلها تاني' : '⬇️ نزّل النسخة'}</button>
          <button type="button" className="btn btn-d" style={{ flex: 1 }} onClick={onClose}>{done ? 'تم' : 'إلغاء'}</button>
        </div>
      </div>
    </Modal>
  )
}

// 🗑 حذف نهائي — النسخة الأول، وبعدين تأكيد بالكتابة
export function DeleteDialog({ members, onClose, onDone }) {
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [exp, setExp] = useState(() => members.every((m) => isExported(m.id)))
  const one = members.length === 1
  const ready = exp && word.trim() === 'حذف' && !busy
  async function doExport() {
    setBusy(true)
    setErr('')
    try {
      await exportMembers(members, setMsg)
      setExp(true)
      setMsg('✓ النسخة نزلت على جهازك')
    } catch (e) {
      setErr(e.message || String(e))
    }
    setBusy(false)
  }
  async function doDelete() {
    setBusy(true)
    setErr('')
    try {
      const r = await deleteMembers(members, setMsg)
      onDone?.()
      onClose()
      const tot = r.reduce((a, x) => a + Object.values(x.deleted).reduce((s, n) => s + (+n || 0), 0), 0)
      window.alert(`اتمسح نهائياً: ${r.length} عضو، ${tot} سجل، ${r.reduce((a, x) => a + x.files, 0)} ملف.`)
    } catch (e) {
      setErr(e.message || String(e))
      setBusy(false)
    }
  }
  return (
    <Modal title="🗑 حذف بيانات نهائي" onClose={onClose}>
      <div className="stack gap12">
        <p className="small" style={{ margin: 0 }}>{one ? members[0].full_name : names(members)}</p>
        <div className="card" style={{ padding: 12, background: 'rgba(192,57,43,.08)', border: '1px solid rgba(192,57,43,.35)' }}>
          <b className="small">ده حذف نهائي، مفيش رجوع فيه.</b>
          <p className="small" style={{ margin: '6px 0 0' }}>
            هيتشال: بياناته الأساسية، حضوره، ملاحظاته، بوستراته، تفاعله مع القصص، اختباراته، تسليماته، وأي صور أو ملفات رفعها — وكمان حساب الدخول بتاعه.
          </p>
        </div>
        {!exp && (
          <div className="card stack gap8" style={{ padding: 12 }}>
            <b className="small">١. نزّل نسخة من بياناته الأول</b>
            <p className="small muted" style={{ margin: 0 }}>الحذف مقفول لحد ما تنزّل النسخة، عشان يفضل معاك كل حاجة عنه.</p>
            <Btn kind="p" onClick={doExport} disabled={busy}>⬇️ نزّل النسخة</Btn>
          </div>
        )}
        {exp && (
          <div className="card stack gap8" style={{ padding: 12 }}>
            <b className="small">٢. اكتب كلمة «حذف» للتأكيد</b>
            <input className="input" value={word} onChange={(e) => setWord(e.target.value)} placeholder="حذف" />
          </div>
        )}
        {busy && msg && <p className="small" style={{ margin: 0 }}>{msg}</p>}
        {err && <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>ماتمش: {err}</p>}
        <div className="row gap8">
          <button type="button" className="btn btn-d" style={{ flex: 1, background: ready ? 'var(--danger, #c0392b)' : undefined, color: ready ? '#fff' : undefined }} disabled={!ready} onClick={doDelete}>
            {busy ? '...' : '🗑 امسح نهائياً'}
          </button>
          <button type="button" className="btn btn-soft" style={{ flex: 1 }} onClick={onClose}>إلغاء</button>
        </div>
      </div>
    </Modal>
  )
}

// شريط الأوامر الجماعية
export function BulkBar({ members, onClear, onDone }) {
  const [dlg, setDlg] = useState(null)
  if (!members.length) return null
  return (
    <>
      <div className="card row between" style={{ padding: 10, gap: 8, position: 'sticky', top: 0, zIndex: 5, flexWrap: 'wrap' }}>
        <b className="small">محدد: {members.length}</b>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          <Btn kind="p" onClick={() => setDlg('e')}>⬇️ نسخة</Btn>
          <Btn onClick={() => setDlg('g')}>🎓 تخريج</Btn>
          <Btn onClick={() => setDlg('x')}>🗑 حذف</Btn>
          <Btn onClick={onClear}>إلغاء التحديد</Btn>
        </div>
      </div>
      {dlg === 'e' && <ExportDialog members={members} onClose={() => setDlg(null)} onDone={onDone} />}
      {dlg === 'g' && <GraduateDialog members={members} onClose={() => setDlg(null)} onDone={onDone} />}
      {dlg === 'x' && <DeleteDialog members={members} onClose={() => setDlg(null)} onDone={onDone} />}
    </>
  )
}
