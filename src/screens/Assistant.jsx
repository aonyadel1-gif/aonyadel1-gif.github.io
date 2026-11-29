import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { Head } from './Main.jsx'
import { Icon } from '../components/ui.jsx'
import { supabase } from '../lib/supabase.js'
import { SUGGESTIONS, reply } from '../lib/assistant.js'

// مساعد الأسرة: شات بسيط بيجاوب من محتوى التطبيق (lib/assistant.js).
// مفيش أي API أو مفتاح، فمفيش تكلفة ومفيش حاجة تقف لو النت قطع.
export default function Assistant({ onBack, onOpen }) {
  const { t, lang } = useStore()
  const [msgs, setMsgs] = useState([])
  const [input, setInput] = useState('')
  const listRef = useRef(null)

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [msgs])

  const [busy, setBusy] = useState(false)

  async function send(raw) {
    const text = String(raw ?? input).trim()
    if (!text || busy) return
    const local = reply(text, lang)
    setInput('')
    const isChip = SUGGESTIONS.includes(text)
    // الأسئلة الجاهزة بتتجاوب محلياً. غير كده بنسأل المساعد الذكي (مجاني) ولو فشل بنرجع للإجابة المحلية.
    if (isChip || !supabase) {
      setMsgs((m) => [...m, { who: 'me', text }, { who: 'bot', text: local.text, entry: local.entry, fallback: !!local.fallback }])
      return
    }
    setMsgs((m) => [...m, { who: 'me', text }])
    setBusy(true)
    let ai = null
    try {
      const { data, error } = await supabase.functions.invoke('ask-agent', { body: { question: text, lang } })
      if (!error && data?.text) ai = data.text
    } catch {
      /* fall back */
    }
    setBusy(false)
    setMsgs((m) => [
      ...m,
      ai
        ? { who: 'bot', text: ai, entry: local.entry }
        : { who: 'bot', text: local.text, entry: local.entry, fallback: !!local.fallback },
    ])
  }

  return (
    <div className="scroll" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <Head eyebrow={t('مساعد الأسرة')} title={t('مساعد الأسرة')} onBack={onBack} />

      <div ref={listRef} style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'grid', alignContent: 'start', gap: 10, paddingBottom: 12 }}>
        <div className="card" style={{ padding: 14, background: 'var(--gold-soft)' }}>
          <p className="small" style={{ margin: 0, color: 'var(--gold-text)', fontWeight: 600 }}>
            {t('اسأل عن التسجيل أو الدخول أو سؤال اليوم أو الفعاليات أو أي شيء في التطبيق.')}
          </p>
        </div>

        {msgs.map((m, i) => (
          <div
            key={i}
            style={{
              justifySelf: m.who === 'me' ? 'end' : 'start',
              maxWidth: '88%',
              padding: '12px 14px',
              borderRadius: 18,
              borderEndStartRadius: m.who === 'me' ? 18 : 6,
              borderEndEndRadius: m.who === 'me' ? 6 : 18,
              background: m.who === 'me' ? 'var(--navy)' : 'var(--surface)',
              color: m.who === 'me' ? '#fff' : 'var(--ink)',
              border: m.who === 'me' ? 'none' : '1px solid var(--line)',
              lineHeight: 1.9,
            }}
          >
            <p className="small" style={{ margin: 0 }}>{m.text}</p>
            {m.entry?.go && (
              <button
                type="button"
                className="btn btn-d btn-sm"
                style={{ marginTop: 10 }}
                onClick={() => onOpen?.(m.entry.go)}
              >
                <Icon name="back" size="sm" />
                {t('افتح')} {t(m.entry.goLabel || '')}
              </button>
            )}
            {m.fallback && (
              <div className="row gap8" style={{ flexWrap: 'wrap', marginTop: 10 }}>
                <button type="button" className="btn btn-d btn-sm" onClick={() => onOpen?.('contact')}>
                  {t('تواصل معنا')}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {msgs.length === 0 && (
        <div style={{ paddingBottom: 10 }}>
          <p className="small muted" style={{ margin: '0 0 8px' }}>{t('أسئلة سريعة')}</p>
          <div className="row gap8" style={{ flexWrap: 'wrap' }}>
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" className="chip" onClick={() => send(s)}>
                {t(s)}
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
        className="row gap8"
        style={{ paddingTop: 10, borderTop: '1px solid var(--line)' }}
      >
        <input
          className="input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('اكتب سؤالك...')}
          aria-label={t('اكتب سؤالك...')}
          style={{ flex: '1 1 auto', minWidth: 0, width: 'auto' }}
        />
        <button className="btn btn-p" style={{ flex: '0 0 auto', width: 48 }} type="submit" disabled={!input.trim() || busy} aria-label={t('ابعت')}>
          <Icon name="share" size="sm" />
        </button>
      </form>

      <p className="small muted" style={{ margin: '8px 0 0', textAlign: 'center' }}>
        {t('يجيب المساعد من محتوى التطبيق فقط. وإن احتجت مساعدة شخصية فتحدث إلى الأمين.')}
      </p>
    </div>
  )
}
