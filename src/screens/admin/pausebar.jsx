import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { Btn } from './kit.jsx'

// زرار إيقاف شامل: بيكتب hide_<what> في site_settings (verse أو stories)
export function PauseBar({ what, label }) {
  const key = 'hide_' + what
  const [off, setOff] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    supabase.from('site_settings').select('value').eq('key', key).maybeSingle().then((r) => setOff(r.data?.value === '1'))
  }, [key])
  if (off === null) return null
  const flip = async () => {
    const r = await supabase.from('site_settings').upsert([{ key, value: off ? '0' : '1' }], { onConflict: 'key' }).select()
    if (r.error || !r.data?.length) return setMsg('ماتحفظش: ' + (r.error?.message || 'مش من الأمناء'))
    setOff(!off); setMsg('')
  }
  return (
    <div className="card stack gap8" style={{ padding: 14, background: off ? 'var(--gold-soft)' : undefined }}>
      <b>{off ? '⏸️ ' + label + ' متوقف' : '▶️ ' + label + ' شغال'}</b>
      <span className="small muted">{off ? 'مفيش حاجة بتنزل للأعضاء (لا في الرئيسية ولا في الإشعارات) لحد ما ترجّعه.' : 'دوس إيقاف عشان ما ينزلش أي حاجة لحد ما ترجّعه.'}</span>
      <Btn kind="p" onClick={flip}>{off ? 'تشغيل تاني' : 'إيقاف مؤقت'}</Btn>
      {msg && <span className="small">{msg}</span>}
    </div>
  )
}
