import { useCallback, useEffect, useRef, useState } from 'react'
import { GateCard, useSrvPass } from './pagepw.jsx'
import { supabase } from '../../lib/supabase.js'
import { CrudTab, FormDialog, Modal, Item, Btn, Tag, Loading, useTable, ask, upImg, rmImg, pubUrl, cairoDay, dt } from './kit.jsx'
import { useMembers, bdi, YEARS } from './members.jsx'
import { DESTS, DEST_GROUPS } from '../../lib/dests.js'

/* ---------- إعدادات الموقع (site_settings) ---------- */
export function useSettings() {
  const [S, setS] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    const r = await supabase.from('site_settings').select('key,value')
    if (r.error) setError(r.error.message)
    else {
      const o = {}
      ;(r.data || []).forEach((x) => (o[x.key] = x.value || ''))
      setS(o)
      setError('')
    }
    setLoading(false)
  }, [])
  useEffect(() => {
    load()
  }, [load])
  const save = async (rows) => {
    const r = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' }).select()
    if (r.error) throw r.error
    if (!r.data?.length) throw new Error('لم يتم الحفظ: بريدك ليس ضمن الأمناء')
    setS((p) => {
      const o = { ...p }
      rows.forEach((x) => (o[x.key] = x.value))
      return o
    })
  }
  return { S, save, error, loading }
}

const HIDE_ITEMS = [['about', 'عن الأسرة'], ['servants', 'الخدام'], ['rules', 'القواعد'], ['events', 'الفعاليات'], ['competitions', 'المسابقات'], ['daily', 'سؤال اليوم'], ['archive', 'الأرشيف'], ['gallery', 'الصور'], ['join', 'تسجيل عضو'], ['voice', 'صلاة واقتراحات'], ['contact', 'تواصل'], ['first', 'أول مرة؟'], ['resources', 'المكتبة'], ['bday', '🎂 بوستر أعياد الميلاد'], ['forms', '📝 النماذج'], ['verse', '📖 آية اليوم'], ['stories', '📜 قصص الكتاب المقدس (إشعارات)'], ]

function Section({ title, children, hint }) {
  return (
    <section className="card stack gap8" style={{ padding: 14 }}>
      <b>{title}</b>
      {hint && <p className="small muted" style={{ margin: 0 }}>{hint}</p>}
      {children}
    </section>
  )
}

function useMsg() {
  const [m, setM] = useState('')
  return [m, (x) => { setM(x); if (x) setTimeout(() => setM(''), 3500) }]
}

function Announce({ S, save }) {
  const [text, setText] = useState(S.announce_text || '')
  const [link, setLink] = useState(S.announce_link || '')
  const [wd, setWd] = useState(S.welcome_show !== '0')
  const [msg, setMsg] = useMsg()
  return (
    <Section title="📢 شريط الإعلان" hint="يظهر أعلى التطبيق. اتركه فارغاً إن لم ترد إعلاناً.">
      <textarea className="input" rows={2} maxLength={200} style={{ height: 'auto', padding: 12 }} placeholder="نص الإعلان" value={text} onChange={(e) => setText(e.target.value)} />
      <input className="input" type="url" dir="ltr" placeholder="رابط عند الضغط (اختياري، https://)" value={link} onChange={(e) => setLink(e.target.value)} />
      <label className="row gap8 small" style={{ alignItems: 'center' }}><input type="checkbox" checked={wd} onChange={(e) => setWd(e.target.checked)} /> كارت Welcome Day في صفحة الفعاليات ظاهر</label>
      <Btn kind="p" onClick={async () => {
        if (link.trim() && !/^https?:\/\//i.test(link.trim())) return setMsg('الرابط لازم يبدأ بـ https://')
        try { await save([{ key: 'announce_text', value: text.trim() }, { key: 'announce_link', value: link.trim() }, { key: 'welcome_show', value: wd ? '1' : '0' }]); setMsg('تم الحفظ ✓') } catch (e) { setMsg('ماتحفظش: ' + e.message) }
      }}>حفظ</Btn>
      {msg && <span className="small">{msg}</span>}
    </Section>
  )
}

function HideBlock({ S, save }) {
  const [on, setOn] = useState(() => Object.fromEntries(HIDE_ITEMS.map(([k]) => [k, S['hide_' + k] !== '1'])))
  const [msg, setMsg] = useMsg()
  return (
    <Section title="👁️ إظهار وإخفاء أقسام التطبيق" hint="المحدد يظهر للأعضاء، وغير المحدد يختفي.">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {HIDE_ITEMS.map(([k, l]) => (
          <label key={k} className="row gap8 small" style={{ alignItems: 'center', fontWeight: 600 }}>
            <input type="checkbox" checked={on[k]} onChange={(e) => setOn((p) => ({ ...p, [k]: e.target.checked }))} /> {l}
          </label>
        ))}
      </div>
      <Btn kind="p" onClick={async () => { try { await save(HIDE_ITEMS.map(([k]) => ({ key: 'hide_' + k, value: on[k] ? '0' : '1' }))); setMsg('تم الحفظ ✓ سيظهر بعد تحديث الصفحة') } catch (e) { setMsg('ماتحفظش: ' + e.message) } }}>حفظ الإظهار</Btn>
      {msg && <span className="small">{msg}</span>}
    </Section>
  )
}

function Season({ S, save }) {
  const [v, setV] = useState(S.season || '')
  const [msg, setMsg] = useMsg()
  const covers = [['', 'الافتراضي (كل السنة)'], ['lent', 'الصوم الكبير'], ['easter', 'القيامة'], ['christmas', 'الميلاد']]
  async function setCover(k, file) {
    try {
      const old = S['cover_' + k]
      const np = await upImg(file, 'covers')
      await save([{ key: 'cover_' + k, value: np }])
      if (old && old !== np) await rmImg(old)
      setMsg('تم حفظ الصورة ✓')
    } catch (e) { setMsg('ماتحفظتش: ' + e.message) }
  }
  async function rmCover(k) {
    if (!(await ask('حذف هذه الصورة؟'))) return
    const old = S['cover_' + k]
    await save([{ key: 'cover_' + k, value: '' }])
    if (old) await rmImg(old)
  }
  return (
    <Section title="🌿 موسم الثيم وصور الغلاف" hint="الأعضاء الذين اختاروا ثيماً بأنفسهم لا يتغير عندهم.">
      <select className="input" value={v} onChange={(e) => setV(e.target.value)}>
        <option value="">بدون (الثيم العادي)</option><option value="lent">الصوم الكبير (بنفسجي)</option><option value="easter">القيامة (ذهبي ورملي)</option><option value="christmas">الميلاد (أخضر)</option>
      </select>
      <Btn kind="p" onClick={async () => { try { await save([{ key: 'season', value: v }]); setMsg('تم الحفظ ✓') } catch (e) { setMsg('ماتحفظش: ' + e.message) } }}>حفظ الموسم</Btn>
      {covers.map(([k, l]) => (
        <div key={k} className="stack gap8" style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
          <b className="small">{l}</b>
          {S['cover_' + k] ? <img src={pubUrl(S['cover_' + k])} alt="" style={{ width: 160, height: 90, objectFit: 'cover', borderRadius: 12 }} /> : <span className="small muted">لا توجد صورة، يستخدم التطبيق الافتراضية</span>}
          <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && setCover(k, e.target.files[0])} />
          {S['cover_' + k] && <Btn onClick={() => rmCover(k)}>شيل الصورة</Btn>}
        </div>
      ))}
      {msg && <span className="small">{msg}</span>}
    </Section>
  )
}

function QuickSwitches() {
  const { rows, reload, loading } = useTable('polls')
  const items = [['welcome-day', '🗳️ التصويت على مكان Welcome Day', 'شغال', 'مقفول']]
  return (
    <Section title="🎛️ مفاتيح سريعة">
      {loading && <span className="small muted">بيحمّل...</span>}
      {items.map(([slug, l, onT, offT]) => {
        const p = rows.find((x) => x.slug === slug)
        if (!p) return <div key={slug} className="small muted">{l}: غير موجود</div>
        const o = p.status === 'open'
        return (
          <div key={slug} className="row between" style={{ alignItems: 'center' }}>
            <span className="small"><b>{l}</b> <Tag tone={o ? 'ok' : 'bad'}>{o ? onT : offT}</Tag></span>
            <Btn kind={o ? 'd' : 'p'} onClick={async () => { const { error } = await supabase.from('polls').update({ status: o ? 'closed' : 'open' }).eq('id', p.id); if (error) return window.alert(error.message); reload() }}>{o ? 'اقفله' : 'افتحه'}</Btn>
          </div>
        )
      })}
    </Section>
  )
}

function Quotes() {
  return (
    <Section title="💬 كلام من الأعضاء" hint="يظهر في الصفحة الرئيسية ويتبدل من وقت لآخر.">
      <CrudTab
        table="member_quotes"
        addLabel="إضافة كلام"
        fields={[{ name: 'name', label: 'الاسم', required: true }, { name: 'text', label: 'الكلام', type: 'textarea', required: true }]}
        title={(q) => q.name}
        sub={(q) => q.text}
        toRow={(v) => ({ name: v.name.trim(), text: v.text.trim() })}
      />
    </Section>
  )
}

function audioDur(file) {
  return new Promise((res) => {
    const a = new Audio()
    const u = URL.createObjectURL(file)
    a.preload = 'metadata'
    a.onloadedmetadata = () => { res(a.duration || 0); URL.revokeObjectURL(u) }
    a.onerror = () => { res(0); URL.revokeObjectURL(u) }
    a.src = u
  })
}

function Audio_() {
  const { rows, reload, loading } = useTable('audio_items')
  const [dlg, setDlg] = useState(false)
  return (
    <Section title={`🎧 مكتبة الصوتيات (${rows.length})`}>
      <Btn kind="p" onClick={() => setDlg(true)}>＋ إضافة مقطع صوتي</Btn>
      {loading && <span className="small muted">بيحمّل...</span>}
      {rows.map((a) => (
        <div key={a.id} className="row between small" style={{ gap: 8, alignItems: 'center' }}>
          <span><b>{a.title}</b> · {a.kind}{a.speaker ? ' · ' + a.speaker : ''}</span>
          <Btn onClick={async () => { if (!(await ask('حذف هذا المقطع؟'))) return; const r = await supabase.from('audio_items').delete().eq('id', a.id); if (r.error) return window.alert(r.error.message); await rmImg(a.path); reload() }}>حذف</Btn>
        </div>
      ))}
      {dlg && (
        <FormDialog
          title="مقطع صوتي جديد"
          fields={[
            { name: 'title', label: 'العنوان', required: true },
            { name: 'kind', label: 'النوع', type: 'select', options: [['ترنيمة', 'ترنيمة'], ['عظة', 'عظة'], ['أخرى', 'أخرى']], def: 'ترنيمة' },
            { name: 'title_en', label: 'العنوان بالإنجليزي (اختياري)' },
            { name: 'speaker', label: 'المتحدث / المرتل (اختياري)' },
            { name: 'file__file', label: 'الملف (mp3)', type: 'file', required: true },
          ]}
          onSave={async (v) => {
            const file = v.file__file
            if (!file) throw new Error('اختار الملف')
            const dur = await audioDur(file)
            const ext = (file.name.split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3'
            const path = `audio/${crypto.randomUUID()}.${ext}`
            const up = await supabase.storage.from('site-media').upload(path, file, { contentType: file.type || 'audio/mpeg' })
            if (up.error) throw up.error
            const ins = await supabase.from('audio_items').insert({ title: v.title.trim(), title_en: (v.title_en || '').trim() || null, kind: v.kind, speaker: (v.speaker || '').trim() || null, duration_sec: Math.round(dur), path })
            if (ins.error) { await rmImg(path); throw ins.error }
            reload()
          }}
          onClose={() => setDlg(false)}
        />
      )}
    </Section>
  )
}

const RC = { notes: 'مذكرات وملخصات', pdf: 'ملفات PDF', courses: 'كورسات تعليمية', spiritual: 'محتوى روحي ودراسي', videos: 'فيديوهات ومصادر مفيدة' }

function Resources() {
  const { rows, reload, loading } = useTable('resource_items')
  const [dlg, setDlg] = useState(false)
  return (
    <Section title={`📚 المكتبة (${rows.length})`}>
      <Btn kind="p" onClick={() => setDlg(true)}>＋ إضافة للمكتبة</Btn>
      {loading && <span className="small muted">بيحمّل...</span>}
      {rows.map((a) => (
        <div key={a.id} className="row between small" style={{ gap: 8, alignItems: 'center' }}>
          <span><b>{a.title}</b> · {RC[a.category] || a.category}</span>
          <Btn onClick={async () => { if (!(await ask('حذف هذا العنصر؟'))) return; const r = await supabase.from('resource_items').delete().eq('id', a.id); if (r.error) return window.alert(r.error.message); await rmImg(a.path); reload() }}>حذف</Btn>
        </div>
      ))}
      {dlg && (
        <FormDialog
          title="إضافة للمكتبة"
          fields={[
            { name: 'category', label: 'القسم', type: 'select', options: Object.entries(RC), def: 'notes' },
            { name: 'title', label: 'العنوان', required: true },
            { name: 'title_en', label: 'العنوان بالإنجليزي (اختياري)' },
            { name: 'description', label: 'وصف قصير (اختياري)', type: 'textarea', rows: 2 },
            { name: 'description_en', label: 'الوصف بالإنجليزي (اختياري)', type: 'textarea', rows: 2 },
            { name: 'url', label: 'رابط https (اختياري)', type: 'url', dir: 'ltr' },
            { name: 'file__file', label: 'أو ملف (PDF أو مستند)', type: 'file' },
          ]}
          onSave={async (v) => {
            const url = (v.url || '').trim()
            const file = v.file__file
            if (!url && !file) throw new Error('لازم تكتب رابط أو ترفع ملف')
            if (url && !/^https:\/\//i.test(url)) throw new Error('الرابط لازم يبدأ بـ https://')
            let path = null
            if (file) {
              const ext = (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '') || 'pdf'
              path = `resources/${crypto.randomUUID()}.${ext}`
              const up = await supabase.storage.from('site-media').upload(path, file, { contentType: file.type || 'application/octet-stream' })
              if (up.error) throw up.error
            }
            const n = (k) => (v[k] || '').trim() || null
            const ins = await supabase.from('resource_items').insert({ category: v.category, title: v.title.trim(), title_en: n('title_en'), description: n('description'), description_en: n('description_en'), url: url || null, path })
            if (ins.error) { if (path) await rmImg(path); throw ins.error }
            reload()
          }}
          onClose={() => setDlg(false)}
        />
      )}
    </Section>
  )
}

function Backup() {
  const [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    try {
      const tables = ['members', 'notes', 'events', 'competitions', 'archive_items', 'polls', 'poll_options', 'poll_votes', 'prayers', 'suggestions', 'quiz_results', 'daily_questions', 'daily_answers', 'forms', 'form_responses', 'site_settings', 'member_quotes', 'audio_items', 'resource_items', 'staff', 'birthday_posts', 'birthday_viewers', 'member_posters']
      const out = {}
      for (const t of tables) {
        const r = await supabase.from(t).select('*').limit(50000)
        out[t] = r.error ? { error: r.error.message } : r.data
      }
      const blob = new Blob([JSON.stringify({ at: new Date().toISOString(), data: out }, null, 1)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `ava-backup-${cairoDay()}.json`
      a.click()
    } catch (e) { window.alert(e.message) }
    setBusy(false)
  }
  return (
    <Section title="💾 نسخة احتياطية" hint="تنزّل ملفاً يضم كل بيانات التطبيق (الأعضاء والفعاليات والنتائج وغيرها).">
      <Btn kind="p" onClick={run} disabled={busy}>{busy ? 'بيجهّز...' : '⬇️ نزّل نسخة احتياطية'}</Btn>
    </Section>
  )
}

/* ---------- بوابة تسجيل الخدام: الأمين يفتحها فيقدر الخدام يسجلوا، وتقفل لوحدها ---------- */
function ServantGate() {
  const [until, setUntil] = useState(undefined)
  const [code, setCode] = useState('')
  const [hours, setHours] = useState(24)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [made, setMade] = useState('')
  const load = async () => {
    const { data } = await supabase.rpc('servant_gate_state')
    setUntil(data || null)
  }
  useEffect(() => { load() }, [])
  const open = !!(until && new Date(until).getTime() > Date.now())

  async function openGate() {
    setBusy(true)
    setMsg('')
    setMade('')
    const { data, error } = await supabase.rpc('servant_gate_open', { p_code: code.trim(), p_hours: hours })
    setBusy(false)
    if (error) return setMsg('تعذر الفتح: ' + error.message)
    if (!data || data.r !== 'ok') return setMsg(data && data.r === 'forbidden' ? 'مش مسموح لك تفتحها' : 'تعذر الفتح، حاول تاني')
    setCode('')
    setUntil(data.until)
    setMade(data.code)
    setMsg('اتفتحت ✓')
  }

  async function closeGate() {
    if (!(await ask('تقفل استقبال الخدام؟ اللي معاه الكود مش هيقدر يسجّل بعدها.'))) return
    setBusy(true)
    setMsg('')
    setMade('')
    const { data, error } = await supabase.rpc('servant_gate_close')
    setBusy(false)
    if (error || data !== 'ok') return setMsg('تعذر القفل، حاول تاني')
    setUntil(null)
    setMsg('اتقفلت ✓')
  }

  return (
    <div className="card stack gap12" style={{ padding: 16 }}>
      <div className="row between">
        <p className="eyebrow" style={{ margin: 0 }}>تسجيل الخدام</p>
        {until === undefined ? null : <Tag tone={open ? 'ok' : undefined}>{open ? 'مفتوح' : 'مقفول'}</Tag>}
      </div>
      {until === undefined ? (
        <p className="small muted" style={{ margin: 0 }}>…</p>
      ) : open ? (
        <>
          <p className="h3" style={{ margin: 0 }}>
            مفتوح لحد {new Date(until).toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}
          </p>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
            الخدام بيلاقوا خانة «عندك كود خدام؟» في شاشة الدخول. ابعت الكود للي تحبه، والطلبات بتوصلك في «طلبات الخدام».
          </p>
          <Btn disabled={busy} onClick={closeGate}>اقفل دلوقتي</Btn>
        </>
      ) : (
        <>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
            مفيش أي خانة للخدام في التطبيق. لما تفتحها بيظهر للخدام اللي معاهم الكود، وبتقفل لوحدها بعد المدة.
          </p>
          <input className="input" dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder="كود (6 حروف) — سيبه فاضي ونجيبه لك" />
          <div className="row gap8">
            {[24, 48, 72, 168].map((h) => (
              <button key={h} type="button" className={`btn btn-sm ${hours === h ? 'btn-p' : 'btn-d'}`} style={{ flex: 1 }} onClick={() => setHours(h)}>
                {h === 24 ? 'يوم' : h === 48 ? 'يومين' : h === 72 ? '٣ أيام' : 'أسبوع'}
              </button>
            ))}
          </div>
          <Btn kind="p" disabled={busy} onClick={openGate}>افتح استقبال الخدام</Btn>
        </>
      )}
      {!!made && (
        <p className="small" style={{ margin: 0 }}>
          الكود: <b dir="ltr" style={{ letterSpacing: 2 }}>{made}</b> — ابعته للخدام، مش هيتعرض تاني.
        </p>
      )}
      {!!msg && <span className="small">{msg}</span>}
    </div>
  )
}

export function SiteControlTab() {
  const { S, save, loading, error } = useSettings()
  if (loading || error) return <Loading loading={loading} error={error} />
  return (
    <div className="stack gap12">
      <QuickSwitches />
      <ServantGate />
      <Announce S={S} save={save} />
      <HideBlock S={S} save={save} />
      <Season S={S} save={save} />
      <Quotes />
      <Backup />
    </div>
  )
}

/* ---------- نصوص الموقع ---------- */
const TEXT_KEYS = [['sec_about_h', 'عنوان قسم عن الأسرة', 'عن الأسرة'], ['sec_about_p', 'وصف قسم عن الأسرة', 'أسرة تجمع طلاب الكلية في جو روحي واجتماعي مليء بالمحبة'], ['sec_servants_h', 'عنوان قسم خدام الأسرة', 'خدام الأسرة'], ['sec_servants_p', 'وصف قسم خدام الأسرة', 'الراعي والخدام الذين معنا في كل خطوة'], ['sec_rules_h', 'عنوان قسم قواعد الأسرة', 'قواعد الأسرة'], ['sec_rules_p', 'وصف قسم قواعد الأسرة', 'قواعد نتفق عليها ليبقى الوسط مريحاً للجميع'], ['sec_events_h', 'عنوان قسم الفعاليات', 'فعاليات الأسرة'], ['sec_events_p', 'وصف قسم الفعاليات', 'تظهر هنا الاجتماعات والرحلات والكرنفالات'], ['sec_competitions_h', 'عنوان قسم المسابقات', 'مسابقات الأسرة'], ['sec_competitions_p', 'وصف قسم المسابقات', 'شارك واكسب، وخلّي روح التنافس الحلو تكبر'], ['sec_bday_h', 'عنوان قسم عيد الميلاد', '🎂 النهارده عيد ميلاد'], ['sec_bday_p', 'وصف قسم عيد الميلاد', 'كل سنة وانتو طيبين'], ['sec_first_h', 'عنوان قسم أول مرة تزورنا', 'أول مرة تزورنا؟'], ['sec_first_p', 'وصف قسم أول مرة تزورنا', 'خطوات بسيطة للبدء'], ['sec_audio_h', 'عنوان قسم مكتبة الصوتيات', 'مكتبة الصوتيات'], ['sec_audio_p', 'وصف قسم مكتبة الصوتيات', 'ترانيم وعظات مسجلة، اسمعها في أي وقت'], ['sec_resources_h', 'عنوان قسم المكتبة', 'المكتبة'], ['sec_resources_p', 'وصف قسم المكتبة', 'مذكرات، ملفات، كورسات، ومحتوى روحي ومفيد'], ['sec_daily_h', 'عنوان قسم سؤال اليوم', 'سؤال اليوم'], ['sec_daily_p', 'وصف قسم سؤال اليوم', 'سؤال جديد كل يوم. لديك 30 ثانية فقط'], ['sec_archive_h', 'عنوان قسم الأرشيف', 'أرشيف الأسرة'], ['sec_archive_p', 'وصف قسم الأرشيف', 'ذكريات الأسرة سنة بسنة'], ['sec_gallery_h', 'عنوان قسم صور الأسرة', 'صور الأسرة'], ['sec_gallery_p', 'وصف قسم صور الأسرة', 'لحظات من اجتماعاتنا ورحلاتنا'], ['sec_join_h', 'عنوان قسم تسجيل عضو', 'تسجيل عضو'], ['sec_join_p', 'وصف قسم تسجيل عضو', 'خطوتين بس وتبقى واحد مننا'], ['sec_voice_h', 'عنوان قسم صلاة واقتراحات', 'صلاة واقتراحات'], ['sec_voice_p', 'وصف قسم صلاة واقتراحات', 'تحتاج إلى صلاة، أو لديك فكرة؟ اكتبها هنا'], ['sec_contact_h', 'عنوان قسم تواصل معنا', 'تواصل معنا'], ['sec_contact_p', 'وصف قسم تواصل معنا', 'نحن موجودون دائماً'], ['sec_forms_h', 'عنوان قسم النماذج', 'نماذج الأسرة'], ['sec_forms_p', 'وصف قسم النماذج', 'نماذج لجمع البيانات، املأها عند الحاجة']]

export function TextsTab() {
  const { S, save, loading, error } = useSettings()
  const [v, setV] = useState(null)
  const [msg, setMsg] = useMsg()
  useEffect(() => {
    if (!loading && !error && !v) setV(Object.fromEntries(TEXT_KEYS.map(([k]) => [k, S['t_' + k] || ''])))
  }, [loading, error, S, v])
  if (loading || error || !v) return <Loading loading error={error} />
  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0 }}>عدّل عناوين الأقسام والوصف الذي تحتها. اترك الخانة فارغة ليعود النص الأصلي.</p>
      {TEXT_KEYS.map(([k, l, orig]) => (
        <div key={k}>
          <label className="label" htmlFor={'t-' + k}>{l}</label>
          <input id={'t-' + k} className="input" maxLength={300} placeholder={orig} value={v[k]} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} />
        </div>
      ))}
      <Btn kind="p" onClick={async () => { try { await save(TEXT_KEYS.map(([k]) => ({ key: 't_' + k, value: v[k].trim() }))); setMsg('تم حفظ النصوص ✓') } catch (e) { setMsg('ماتحفظش: ' + e.message) } }}>احفظ النصوص</Btn>
      {msg && <span className="small">{msg}</span>}
    </div>
  )
}

/* ---------- أقسام مخصصة ---------- */
export function CustomSectionsTab() {
  const { S, save, loading, error } = useSettings()
  const [dlg, setDlg] = useState(false)
  if (loading || error) return <Loading loading error={error} />
  let list = []
  try { const a = Array.isArray(S.custom_sections) ? S.custom_sections : JSON.parse(S.custom_sections || '[]'); if (Array.isArray(a)) list = a } catch { /* فاضي */ }
  const put = async (l) => { try { await save([{ key: 'custom_sections', value: JSON.stringify(l) }]) } catch (e) { window.alert('ماتحفظش: ' + e.message) } }
  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0 }}>أضف قسم بعنوان ونص، ويظهر في التطبيق في الرئيسية.</p>
      <Btn kind="p" onClick={() => setDlg(true)}>＋ قسم جديد</Btn>
      {!list.length && <p className="small muted">لا توجد أقسام مخصصة بعد.</p>}
      {list.map((c, i) => (
        <Item key={c.id || i} title={c.title} tag={<Tag tone={c.visible === false ? 'bad' : 'ok'}>{c.visible === false ? 'مخفي' : 'ظاهر'}</Tag>} sub={c.body}
          actions={<>
            <Btn onClick={() => put(list.map((x, j) => (j === i ? { ...x, visible: x.visible === false } : x)))}>{c.visible === false ? 'إظهار' : 'إخفاء'}</Btn>
            <Btn onClick={async () => { if (await ask('حذف هذا القسم؟')) put(list.filter((_, j) => j !== i)) }}>حذف</Btn>
          </>} />
      ))}
      {dlg && (
        <FormDialog title="قسم مخصص جديد"
          fields={[{ name: 'title', label: 'العنوان', required: true }, { name: 'body', label: 'النص', type: 'textarea', rows: 4 }, { name: 'title_en', label: 'العنوان بالإنجليزي (اختياري)' }, { name: 'body_en', label: 'النص بالإنجليزي (اختياري)', type: 'textarea', rows: 3 }, { name: 'visible', label: 'الظهور', type: 'checkbox', hint: 'يظهر في التطبيق', def: true }]}
          initial={{ visible: true }}
          onSave={async (v) => { await save([{ key: 'custom_sections', value: JSON.stringify(list.concat([{ id: 'cs' + Date.now().toString(36), title: v.title.trim(), body: (v.body || '').trim(), title_en: (v.title_en || '').trim(), body_en: (v.body_en || '').trim(), visible: !!v.visible }])) }]) }}
          onClose={() => setDlg(false)} />
      )}
    </div>
  )
}

/* ---------- روابط للمشاركة ---------- */
// اللينكات بتتولد لوحدها من lib/dests.js: أي صفحة جديدة تتضاف هناك بتظهر هنا على طول.
const LK_HOWTO = [
  'اللينكات الثابتة تحت بتتولد لوحدها من صفحات التطبيق، فمش محتاج تضيفها بإيدك. أي صفحة جديدة نضيفها في التطبيق بعد كده هتلاقي لينكها ظهر هنا في قسمه على طول.',
  'عايز لينك لصفحة جوه التطبيق مش موقع بره؟ اكتب كودها في خانة "رابط مخصص" اللي تحت زي ?go=prayers أو ?go=library بدل الرابط الكامل.',
  'عايز تضيف لينك لموقع بره؟ الصق الرابط كامل في نفس الخانة، وبمجرد ما تكتبه بيظهر كارت تحته فيه زرار "نسخ" وزرار "واتساب".',
  'لو عايز اللينك يفضل موجود في الصفحة بعد ما تقفل: قول للمسؤول يضيفه في ملف التطبيق، وهو بيظهر هنا تاني لوحده.',
]

export function LinksTab() {
  const base = new URL('./', window.location.href).href
  const link = (id) => (id ? base + '?go=' + id : base)
  const [secs, setSecs] = useState([])
  const [items, setItems] = useState([])
  const [howto, setHowto] = useState(false)
  const [custom, setCustom] = useState('')
  useEffect(() => {
    supabase.from('lib_sections').select('key,label').order('sort').then((r) => setSecs(r.data || []))
    supabase.from('resource_items').select('id,title,hidden,section_key').order('created_at', { ascending: false }).then((r) => setItems((r.data || []).filter((x) => !x.hidden)))
  }, [])
  const cu = (() => { const v = custom.trim(); if (!v) return ''; return /^https?:\/\//i.test(v) ? v : base + v.replace(/^\.?\/?/, '') })()
  const copy = async (u, b) => { try { await navigator.clipboard.writeText(u); b.textContent = '✓ تم النسخ'; setTimeout(() => (b.textContent = 'نسخ'), 1500) } catch { window.prompt('انسخ هذا الرابط:', u) } }
  const row = (l, u) => (
    <div key={l + u} className="stack gap8" style={{ padding: '10px 0', borderTop: '1px dashed rgba(0,0,0,.09)' }}>
      <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
        <b className="small" style={{ minWidth: 0 }}>{l}</b>
        <div className="row gap8" style={{ flex: 'none' }}>
          <button type="button" className="btn btn-d btn-sm" onClick={(e) => copy(u, e.currentTarget)}>نسخ</button>
          <a className="btn btn-soft btn-sm" target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text=' + encodeURIComponent(l + ' ❤️\n' + u)}>واتساب</a>
        </div>
      </div>
      <div dir="ltr" className="small muted" style={{ overflowWrap: 'anywhere' }}>{u}</div>
    </div>
  )
  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0 }}>انسخ الرابط أو ابعته مباشرة على الواتساب. اللينكات الثابتة بتتحدّث لوحدها مع كل صفحة جديدة.</p>
      <div className="card stack gap8" style={{ padding: 12 }}>
        <div className="row between" style={{ alignItems: 'center' }}>
          <b>❓ إزاي تضيف لينك بإيدك</b>
          <Btn onClick={() => setHowto(!howto)}>{howto ? 'إخفاء' : 'اعرض الطريقة'}</Btn>
        </div>
        {howto && (
          <ol className="small" style={{ margin: 0, paddingInlineStart: 20, lineHeight: 2 }}>
            {LK_HOWTO.map((x) => <li key={x}>{x}</li>)}
          </ol>
        )}
      </div>
      <div className="card stack gap8" style={{ padding: 12, textAlign: 'center' }}>
        <b>📲 باركود ورابط تثبيت التطبيق</b>
        <p className="small muted" style={{ margin: 0 }}>للأندرويد والآيفون. الصفحة فيها كمان دليل كامل خطوة بخطوة: التثبيت، التسجيل، الاستخدام، وحل المشاكل.</p>
        <img src={base + 'install-poster.png'} alt="باركود التثبيت" style={{ width: '100%', maxWidth: 320, margin: '0 auto', borderRadius: 14 }} />
        <div dir="ltr" className="small muted" style={{ overflowWrap: 'anywhere' }}>{base + 'install.html'}</div>
        <div className="row gap8" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn-d btn-sm" onClick={(e) => copy(base + 'install.html', e.currentTarget)}>نسخ الرابط</button>
          <a className="btn btn-soft btn-sm" href={base + 'install-poster.png'} download="ava-install-qr.png" target="_blank" rel="noopener noreferrer">تحميل الصورة للطباعة</a>
          <a className="btn btn-soft btn-sm" target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text=' + encodeURIComponent('ثبّت تطبيق أسرة آڤا مينا ❤️\n' + base + 'install.html')}>واتساب</a>
        </div>
      </div>
      <b>✨ رابط مخصص</b>
      <input className="input" dir="ltr" placeholder="https://... أو ?go=prayers" value={custom} onChange={(e) => setCustom(e.target.value)} />
      {cu && <div className="card" style={{ padding: '4px 12px' }}>{row('رابط مخصص', cu)}</div>}
      {DEST_GROUPS.map((g) => {
        const list = DESTS.filter((d) => d.group === g)
        if (!list.length) return null
        return (
          <div key={g} className="stack gap8">
            <b>{g}</b>
            <div className="card" style={{ padding: '4px 12px' }}>{list.map((d) => row(d.label, link(d.id)))}</div>
          </div>
        )
      })}
      {secs.length > 0 && <div className="stack gap8"><b>أقسام المكتبة</b><div className="card" style={{ padding: '4px 12px' }}>{secs.map((x) => row('قسم: ' + x.label, base + '?go=libsec&item=' + encodeURIComponent(x.key)))}</div></div>}
      {items.length > 0 && <div className="stack gap8"><b>عناصر المكتبة ({items.length})</b><div className="card" style={{ padding: '4px 12px' }}>{items.map((x) => row(x.title, base + '?go=lib&item=' + x.id))}</div></div>}
    </div>
  )
}

/* ---------- الأمناء ---------- */
export function StaffTab() {
  const { rows, reload, loading, error } = useTable('staff', { order: 'email', asc: true })
  const [me, setMe] = useState('')
  const [email, setEmail] = useState('')
  useEffect(() => { supabase.auth.getSession().then((r) => setMe((r.data.session?.user?.email || '').toLowerCase())) }, [])
  async function add(e) {
    e.preventDefault()
    const em = email.trim().toLowerCase()
    if (!em) return
    const { error: er } = await supabase.from('staff').insert({ email: em })
    if (er) return window.alert(er.code === '23505' ? 'هذا البريد مضاف من قبل' : 'فشل الإضافة: ' + er.message)
    setEmail('')
    reload()
  }
  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0 }}>أي بريد هنا يستطيع دخول لوحة الأمين وإدارة كل شيء. ويجب أن يكون للبريد حساب دخول.</p>
      <Loading loading={loading} error={error} />
      <div className="card stack gap8" style={{ padding: 14 }}>
        <b>الأمناء ({rows.length})</b>
        {rows.map((s) => (
          <div key={s.email} className="row between" style={{ alignItems: 'center' }}>
            <span dir="ltr" className="small">{s.email}{s.email.toLowerCase() === me ? ' (أنت)' : ''}</span>
            {s.email.toLowerCase() !== me && <Btn onClick={async () => { if (await ask(`تشيل ${s.email} من الأمناء؟`)) { const r = await supabase.from('staff').delete().eq('email', s.email); if (r.error) return window.alert(r.error.message); reload() } }}>شيل</Btn>}
          </div>
        ))}
        <form onSubmit={add} className="row gap8">
          <input className="input" type="email" required dir="ltr" placeholder="email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn btn-p btn-sm" style={{ flex: 'none' }}>＋ إضافة</button>
        </form>
      </div>
    </div>
  )
}

/* ---------- سؤال اليوم ---------- */
const DQ_CAT = { bible: 'كتاب مقدس', church: 'كنيسة وطقس', saints: 'قديسين', general: 'معلومات عامة', life: 'حياتي', fun: 'ترفيه' }
export function DailyTab() {
  const qs = useTable('daily_questions', { order: 'q_date', asc: false, limit: 200 })
  const ans = useTable('daily_answers', { order: 'opened_at', asc: false, limit: 10000 })
  const [dlg, setDlg] = useState(null)
  const [open, setOpen] = useState(null)
  const [cats, setCats] = useState(DQ_CAT)
  useEffect(() => { const s = new Set(qs.rows.map((q) => q.category)); const o = { ...DQ_CAT }; s.forEach((k) => { if (!o[k]) o[k] = k }); setCats(o) }, [qs.rows])
  const lb = {}
  ans.rows.forEach((x) => { if (!x.answered_at) return; const e = lb[x.member_id] || (lb[x.member_id] = { name: x.member_name, pts: 0, ok: 0, n: 0 }); e.pts += x.points || 0; e.n++; if (x.is_correct) e.ok++ })
  const L = Object.values(lb).sort((a, b) => b.pts - a.pts || b.ok - a.ok)
  const reloadAll = () => { qs.reload(); ans.reload() }
  return (
    <div className="stack gap12">
      <Btn kind="p" onClick={() => setDlg({})}>＋ سؤال جديد</Btn>
      <Loading loading={qs.loading} error={qs.error} />
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>🏆 لوحة نقط سؤال اليوم ({L.length} مشارك)</b>
        {!L.length && <span className="small muted">لم يجب أحد بعد</span>}
        {L.slice(0, 30).map((x, i) => <div key={i} className="small row between"><span>{i + 1}{i === 0 ? ' 🥇' : i === 1 ? ' 🥈' : i === 2 ? ' 🥉' : ''} {x.name}</span><b>{x.pts} نقطة · {x.ok}/{x.n}</b></div>)}
      </section>
      <b>📚 الأسئلة المنشورة ({qs.rows.length})</b>
      {qs.rows.slice(0, 60).map((q) => {
        const xs = ans.rows.filter((x) => x.q_id === q.id)
        const done = xs.filter((x) => x.answered_at)
        const ok = done.filter((x) => x.is_correct).length
        return (
          <Item key={q.id} title={q.question} tag={<Tag>{q.q_date}</Tag>} sub={`${cats[q.category] || q.category} · ${done.length} جاوب / ${ok} صح · ${q.points ?? 10} نقطة · الصح: ${q.options?.[q.correct] ?? ''}`}
            actions={<>
              <Btn onClick={() => setOpen(open === q.id ? null : q.id)}>التفاصيل</Btn>
              <Btn onClick={() => setDlg(q)}>تعديل</Btn>
              <Btn onClick={async () => { if (!(await ask('حذف هذا السؤال وكل إجاباته ونقاطه؟'))) return; const r = await supabase.from('daily_questions').delete().eq('id', q.id); if (r.error) return window.alert(r.error.message); reloadAll() }}>حذف</Btn>
            </>}>
            {open === q.id && (
              <div className="stack gap8">
                {!xs.length && <span className="small muted">لم يفتح أحد هذا السؤال</span>}
                {xs.map((x) => <div key={x.id} className="small row between"><span>{x.member_name}</span><span>{x.answered_at ? (x.is_correct ? '✅' : '❌') + ' ' + (q.options?.[x.choice] ?? '') : '⏱️ ما جاوبش'} · {x.points || 0}</span></div>)}
              </div>
            )}
          </Item>
        )
      })}
      {dlg && <DqForm q={dlg} cats={cats} existing={qs.rows} answers={ans.rows} onClose={() => setDlg(null)} onSaved={reloadAll} />}
    </div>
  )
}

function DqForm({ q, cats, existing, answers, onClose, onSaved }) {
  const editing = !!q.id
  const tf = q.kind === 'tf'
  const [v, setV] = useState({ d: q.q_date || cairoDay(), c: q.category || 'bible', p: q.points ?? 10, q: q.question || '', o: q.options && q.kind !== 'tf' ? [...q.options] : ['', '', '', ''], r: q.correct ?? 0 })
  const fields = [
    { name: 'd', label: 'التاريخ', type: 'date', required: true },
    { name: 'c', label: 'القسم', type: 'select', options: Object.entries(cats) },
    { name: 'k', label: 'النوع', type: 'select', options: [['mcq', 'اختيارات (4)'], ['tf', 'صح ولا غلط']] },
    { name: 'p', label: 'النقط للإجابة الصح', type: 'number', min: 0, max: 100, required: true },
    { name: 'q', label: 'السؤال', type: 'textarea', required: true },
    { name: 'o0', label: 'الاختيار 1 (أ)', show: (x) => x.k !== 'tf' }, { name: 'o1', label: 'الاختيار 2 (ب)', show: (x) => x.k !== 'tf' },
    { name: 'o2', label: 'الاختيار 3 (ج)', show: (x) => x.k !== 'tf' }, { name: 'o3', label: 'الاختيار 4 (د)', show: (x) => x.k !== 'tf' },
    { name: 'r', label: 'الإجابة الصح', type: 'select', options: (x) => x.k === 'tf' ? [['0', 'صح'], ['1', 'غلط']] : [['0', 'الاختيار 1 (أ)'], ['1', 'الاختيار 2 (ب)'], ['2', 'الاختيار 3 (ج)'], ['3', 'الاختيار 4 (د)']] },
  ]
  const init = { d: v.d, c: v.c, k: tf ? 'tf' : 'mcq', p: v.p, q: v.q, o0: v.o[0], o1: v.o[1], o2: v.o[2], o3: v.o[3], r: String(v.r) }
  return (
    <FormDialog title={editing ? 'تعديل السؤال' : '➕ سؤال جديد'} fields={fields} initial={init} onClose={onClose}
      onSave={async (f) => {
        const isTf = f.k === 'tf'
        const opts = isTf ? ['صح', 'غلط'] : [f.o0, f.o1, f.o2, f.o3].map((s) => (s || '').trim())
        if (!isTf && opts.some((x) => !x)) throw new Error('اكتب الأربع اختيارات')
        const r = +f.r
        if (!(r >= 0 && r < opts.length)) throw new Error('اختار الإجابة الصح')
        const pts = parseInt(f.p, 10)
        if (!(pts >= 0 && pts <= 100)) throw new Error('النقط من 0 لـ 100')
        const ex = existing.find((x) => x.q_date === f.d && x.id !== q.id)
        if (ex && answers.some((x) => x.q_id === ex.id) && !(await ask('هناك أعضاء أجابوا عن سؤال اليوم هذا. إن غيّرته ستصبح إجاباتهم على سؤال مختلف. هل أنت متأكد؟'))) throw new Error('أُلغي')
        const row = { q_date: f.d, category: f.c, kind: f.k, question: f.q.trim(), options: opts, correct: r, points: pts }
        const res = editing && q.q_date === f.d ? await supabase.from('daily_questions').update(row).eq('id', q.id).select() : await supabase.from('daily_questions').upsert(row, { onConflict: 'q_date' }).select()
        if (res.error) throw res.error
        onSaved()
      }} />
  )
}

/* ---------- النماذج ---------- */
const FQ_TYPES = [['text', 'نص قصير'], ['long', 'نص طويل'], ['email', 'بريد إلكتروني'], ['phone', 'رقم تليفون'], ['number', 'رقم'], ['date', 'تاريخ'], ['choice', 'قائمة منسدلة'], ['radio', 'اختيار واحد'], ['multi', 'اختيارات متعددة'], ['yesno', 'صح ولا غلط'], ['rating', 'تقييم بالنجوم'], ['image', 'صورة'], ['file', 'ملف']]
const newQid = () => 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

function FormEditor({ form, onClose, onSaved }) {
  const [f, setF] = useState(() => ({ title: form?.title || '', description: form?.description || '', show_on_site: !!form?.show_on_site, active: form ? form.active : true, fields: form?.fields ? JSON.parse(JSON.stringify(form.fields)) : [] }))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const upd = (i, k, val) => setF((p) => ({ ...p, fields: p.fields.map((q, j) => (j === i ? { ...q, [k]: val } : q)) }))
  const mv = (i, d) => setF((p) => { const a = [...p.fields]; const j = i + d; if (j < 0 || j >= a.length) return p; [a[i], a[j]] = [a[j], a[i]]; return { ...p, fields: a } })
  async function save() {
    if (!f.title.trim()) return setErr('اكتب عنوان النموذج')
    if (!f.fields.length) return setErr('ضيف سؤال واحد على الأقل')
    if (f.fields.some((q) => !q.label.trim())) return setErr('كل سؤال لازم يكون له عنوان')
    setBusy(true)
    const row = { title: f.title.trim(), description: f.description.trim() || null, show_on_site: f.show_on_site, active: f.active, fields: f.fields.map((q) => ({ ...q, label: q.label.trim(), options: ['choice', 'radio', 'multi'].includes(q.type) ? (q.options || []).filter(Boolean) : [] })) }
    const r = form ? await supabase.from('forms').update(row).eq('id', form.id).select() : await supabase.from('forms').insert(row).select()
    setBusy(false)
    if (r.error) return setErr(r.error.message)
    onSaved()
    onClose()
  }
  return (
    <Modal title={form ? 'تعديل النموذج' : 'نموذج جديد'} onClose={onClose}>
      <div className="stack gap12">
        <input className="input" placeholder="عنوان النموذج" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <textarea className="input" rows={2} style={{ height: 'auto', padding: 12 }} placeholder="وصف (اختياري)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <label className="row gap8 small"><input type="checkbox" checked={f.show_on_site} onChange={(e) => setF({ ...f, show_on_site: e.target.checked })} /> يظهر في التطبيق</label>
        <label className="row gap8 small"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> يعمل (يقبل الردود)</label>
        {f.fields.map((q, i) => (
          <div key={q.id} className="card stack gap8" style={{ padding: 10 }}>
            <input className="input" placeholder={`سؤال ${i + 1}`} value={q.label} onChange={(e) => upd(i, 'label', e.target.value)} />
            <select className="input" value={q.type} onChange={(e) => upd(i, 'type', e.target.value)}>{FQ_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            {['choice', 'radio', 'multi'].includes(q.type) && (
              <div className="stack gap8">
                {Array.from({ length: Math.max(4, (q.options || []).length) }).map((_, k) => (
                  <input key={k} className="input" placeholder={`الاختيار ${k + 1}`} value={(q.options || [])[k] || ''} onChange={(e) => { const o = Array.from({ length: Math.max(4, (q.options || []).length) }, (_, z) => (q.options || [])[z] || ''); o[k] = e.target.value; upd(i, 'options', o) }} />
                ))}
              </div>
            )}
            <label className="row gap8 small"><input type="checkbox" checked={!!q.required} onChange={(e) => upd(i, 'required', e.target.checked)} /> إجباري</label>
            <div className="row gap8"><Btn onClick={() => mv(i, -1)}>↑</Btn><Btn onClick={() => mv(i, 1)}>↓</Btn><Btn onClick={() => setF((p) => ({ ...p, fields: p.fields.filter((_, j) => j !== i) }))}>حذف السؤال</Btn></div>
          </div>
        ))}
        <Btn onClick={() => setF((p) => ({ ...p, fields: [...p.fields, { id: newQid(), label: '', type: 'text', required: false, options: [] }] }))}>＋ إضافة سؤال</Btn>
        {err && <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>{err}</p>}
        <button type="button" className="btn btn-p" disabled={busy} onClick={save}>{busy ? '...' : 'حفظ النموذج'}</button>
      </div>
    </Modal>
  )
}

function AnsFile({ f }) {
  const [url, setUrl] = useState('')
  const [bad, setBad] = useState(false)
  useEffect(() => {
    let alive = true
    supabase.storage.from('member-photos').createSignedUrl(f.path, 3600).then((s) => { if (!alive) return; if (s.data?.signedUrl) setUrl(s.data.signedUrl); else setBad(true) }).catch(() => alive && setBad(true))
    return () => { alive = false }
  }, [f.path])
  const isImg = /\.(jpe?g|png|gif|webp|heic|avif)$/i.test(f.path || '')
  if (bad) return <span style={{ color: 'var(--danger)' }}>تعذر تحميل الملف</span>
  if (!url) return <span className="muted">...</span>
  return (
    <span className="stack gap8" style={{ display: 'grid' }}>
      {isImg && <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="" loading="lazy" style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 10 }} /></a>}
      <a className="btn btn-d btn-sm" href={url} target="_blank" rel="noopener noreferrer" download={f.name || undefined} style={{ textDecoration: 'none', textAlign: 'center' }}>{isImg ? 'فتح الصورة' : 'فتح / تنزيل'}{f.name ? ' · ' + String(f.name).slice(-24) : ''}</a>
    </span>
  )
}

function Responses({ form, onClose }) {
  const { rows, loading, error, reload } = useTable('form_responses', { order: 'created_at' })
  const l = rows.filter((r) => r.form_id === form.id)
  const fileOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) && x.path ? x : typeof x === 'string' && /^forms\//.test(x) ? { path: x, name: x.split('/').pop() } : null)
  const val = (q, a) => { const x = a?.[q.id]; const f = fileOf(x); return f ? (f.name || f.path) : Array.isArray(x) ? x.join('، ') : x == null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x) }
  function csv() {
    const head = ['التاريخ', ...form.fields.map((q) => q.label)]
    const esc = (s) => '"' + String(s).replace(/"/g, '""') + '"'
    const lines = [head.map(esc).join(','), ...l.map((r) => [new Date(r.created_at).toLocaleString('ar-EG'), ...form.fields.map((q) => val(q, r.answers))].map(esc).join(','))]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }))
    a.download = `form-${form.title}.csv`
    a.click()
  }
  return (
    <Modal title={`الردود: ${form.title} (${l.length})`} onClose={onClose}>
      <div className="stack gap12">
        <Btn onClick={csv} disabled={!l.length}>⬇️ تنزيل CSV</Btn>
        <Loading loading={loading} error={error} />
        {!loading && !l.length && <p className="small muted">لا توجد ردود بعد.</p>}
        {l.map((r) => (
          <div key={r.id} className="card stack gap8" style={{ padding: 10 }}>
            <div className="small muted">{dt(r.created_at)}</div>
            {form.fields.map((q) => {
              const v = val(q, r.answers)
              const fl = fileOf(r.answers?.[q.id])
              return <div key={q.id} className="small"><b>{q.label}:</b> {fl ? <AnsFile f={fl} /> : v || '—'}</div>
            })}
            <Btn onClick={async () => { if (await ask('حذف هذا الرد؟')) { await supabase.from('form_responses').delete().eq('id', r.id); reload() } }}>حذف</Btn>
          </div>
        ))}
      </div>
    </Modal>
  )
}

export function FormsTab() {
  const { rows, loading, error, reload } = useTable('forms')
  const [ed, setEd] = useState(null)
  const [view, setView] = useState(null)
  return (
    <div className="stack gap12">
      <Btn kind="p" onClick={() => setEd({})}>＋ نموذج جديد</Btn>
      <Loading loading={loading} error={error} />
      {!loading && !rows.length && <p className="small muted">لا توجد نماذج بعد.</p>}
      {rows.map((f) => (
        <Item key={f.id} title={f.title} tag={<><Tag tone={f.active ? 'ok' : 'bad'}>{f.active ? 'شغال' : 'مقفول'}</Tag>{f.show_on_site && <Tag>ظاهر</Tag>}</>} sub={`${f.fields?.length || 0} سؤال`}
          actions={<>
            <Btn onClick={() => setView(f)}>الردود</Btn>
            <Btn onClick={() => setEd(f)}>تعديل</Btn>
            <Btn onClick={async () => { const r = await supabase.from('forms').update({ active: !f.active }).eq('id', f.id); if (r.error) return window.alert(r.error.message); reload() }}>{f.active ? 'اقفله' : 'افتحه'}</Btn>
            <Btn onClick={async () => { if (!(await ask(`حذف "${f.title}" وكل ردوده؟`))) return; const r = await supabase.from('forms').delete().eq('id', f.id); if (r.error) return window.alert(r.error.message); reload() }}>حذف</Btn>
          </>} />
      ))}
      {ed && <FormEditor form={ed.id ? ed : null} onClose={() => setEd(null)} onSaved={reload} />}
      {view && <Responses form={view} onClose={() => setView(null)} />}
    </div>
  )
}

/* ---------- أعياد الميلاد: مين يشوف + بوسترات ---------- */
export async function loadBase(url) {
  const r = await fetch(url)
  if (!r.ok) throw new Error('مقدرتش أحمّل صورة العضو')
  const bmp = await createImageBitmap(await r.blob())
  const fr = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('ملف الإطار غير موجود')); i.src = import.meta.env.BASE_URL + 'img/birthday-frame.webp' })
  return { bmp, fr }
}
// o: { z: تكبير الصورة (1.35 الافتراضي), dx: إزاحة يمين/شمال, dy: إزاحة فوق/تحت } بوحدات لوحة 1000
export function drawPoster(c, base, o = {}) {
  const { bmp, fr } = base
  const z = Number(o.z) || 1.35, dx = Number(o.dx) || 0, dy = Number(o.dy) || 0
  c.width = c.height = 1000
  const x = c.getContext('2d')
  const cx = 508.7, cy = 472.7
  x.fillStyle = '#ece4d1'
  x.fillRect(0, 0, 1000, 1000)
  x.save()
  x.beginPath()
  x.arc(cx, cy, 282, 0, Math.PI * 2)
  x.clip()
  const sc = Math.max(564 / bmp.width, 564 / bmp.height) * z
  const w = bmp.width * sc, h = bmp.height * sc
  x.drawImage(bmp, cx + dx - w / 2, cy + dy - h / 2, w, h)
  x.restore()
  x.drawImage(fr, 0, 0, 1000, 1000)
}
async function compose(url, o) {
  const c = document.createElement('canvas')
  drawPoster(c, await loadBase(url), o)
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('لم يتم إنشاء البوستر'))), 'image/jpeg', 0.92))
}
const parseFit = (v) => { const [z, dx, dy] = String(v || '').split(',').map(Number); return { z: z || 1.35, dx: dx || 0, dy: dy || 0 } }

function PhotoFit({ m, url, init, onSave, onClose }) {
  const [o, setO] = useState(init)
  const [base, setBase] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const cv = useRef(null)
  useEffect(() => { loadBase(url).then(setBase).catch((e) => setErr(e.message)) }, [url])
  useEffect(() => { if (base && cv.current) drawPoster(cv.current, base, o) }, [base, o])
  const sl = (k, min, max, step, label) => (
    <label className="small">{label}<input dir="ltr" type="range" min={min} max={max} step={step} value={o[k]} onChange={(e) => setO((p) => ({ ...p, [k]: Number(e.target.value) }))} style={{ width: '100%' }} /></label>
  )
  return (
    <Modal title={'ضبط صورة ' + (m.full_name || '').split(' ')[0]} onClose={onClose}>
      <div className="stack gap8">
        {err && <p className="small" style={{ color: 'var(--danger)', margin: 0 }}>{err}</p>}
        <canvas ref={cv} style={{ width: '100%', borderRadius: 12, background: '#ece4d1' }} />
        {sl('z', 0.8, 3, 0.05, 'حجم الصورة')}
        {sl('dx', -250, 250, 5, 'يمين / شمال')}
        {sl('dy', -250, 250, 5, 'فوق / تحت')}
        <div className="row gap8">
          <Btn onClick={() => setO({ z: 1.35, dx: 0, dy: 0 })}>الوضع الأصلي</Btn>
          <Btn kind="p" disabled={busy || !base} onClick={async () => { setBusy(true); try { await onSave(o); onClose() } catch (e) { setErr(e.message || 'حصل خطأ'); setBusy(false) } }}>{busy ? '...' : 'حفظ وتحديث البوستر'}</Btn>
        </div>
      </div>
    </Modal>
  )
}

function BpInner() {
  const { all, urls } = useMembers()
  const posts = useTable('birthday_posts', { order: 'created_at' })
  const pv = useTable('birthday_poster_viewers', { order: 'poster_member_id' })
  const wishes = useTable('birthday_wishes', { order: 'created_at' })
  const [pvSel, setPvSel] = useState({})
  const [thumbs, setThumbs] = useState({})
  const [busy, setBusy] = useState('')
  useEffect(() => {
    let alive = true
    ;(async () => {
      const o = {}
      await Promise.all(posts.rows.map(async (r) => { const s = await supabase.storage.from('birthday-private').createSignedUrl(r.photo_path, 3600); if (s.data?.signedUrl) o[r.member_id] = s.data.signedUrl }))
      if (alive) setThumbs(o)
    })()
    return () => { alive = false }
  }, [posts.rows])
  const by = Object.fromEntries(posts.rows.map((r) => [r.member_id, r]))
  const l = all.map((m) => ({ m, b: bdi(m) })).filter((x) => x.b && (x.b.days <= 7 || by[x.m.id])).sort((a, b) => a.b.days - b.b.days)
  const ST = useSettings()
  const [fit, setFit] = useState(null)
  const [lc, setLc] = useState({})
  const bpS = Number(lc.bp_scale ?? ST.S.bp_scale) || 70
  const bpXv = Number(lc.bp_x ?? ST.S.bp_x) || 0
  const sl = (k) => ({ onChange: (e) => setLc((p) => ({ ...p, [k]: e.target.value })), onPointerUp: (e) => setBp(k, e.target.value), onKeyUp: (e) => setBp(k, e.target.value) })
  const setBp = (k, v) => ST.save([{ key: k, value: String(v) }]).catch((e) => window.alert('لم يتم الحفظ: ' + (e.message || e)))
  const run = async (id, fn) => { setBusy(id); try { await fn(); await posts.reload() } catch (e) { window.alert('حصلت مشكلة: ' + (e.message || e)) } setBusy('') }
  return (
    <div className="stack gap12">
      <section className="card stack gap8" style={{ padding: 14 }}>
        <b>📐 حجم ومكان البوستر في التطبيق</b>
        <p className="small muted" style={{ margin: 0 }}>يظهر في الصفحة الرئيسية وصفحة أعياد الميلاد. صغّر الصورة أو حرّكها يمين ويسار، والحفظ تلقائي.</p>
        <label className="small">الحجم: {bpS}%<input dir="ltr" type="range" min="30" max="100" step="5" value={bpS} {...sl('bp_scale')} style={{ width: '100%' }} /></label>
        <label className="small">الموضع: {bpXv === 0 ? 'في المنتصف' : bpXv > 0 ? `يمين ${bpXv}%` : `يسار ${-bpXv}%`}<input dir="ltr" type="range" min="-40" max="40" step="5" value={bpXv} {...sl('bp_x')} style={{ width: '100%' }} /></label>
        <div className="row gap8"><Btn onClick={() => { setLc({}); ST.save([{ key: 'bp_scale', value: '70' }, { key: 'bp_x', value: '0' }]) }}>رجّعها للوضع الأصلي</Btn></div>
        <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: 8, overflow: 'hidden' }}><div style={{ width: bpS + '%', marginInline: 'auto', transform: `translateX(${bpXv}%)`, aspectRatio: '1', background: 'var(--gold-soft, #e9dcb5)', borderRadius: 10, display: 'grid', placeItems: 'center' }} className="small muted">معاينة</div></div>
      </section>
      {fit && <PhotoFit m={fit.m} url={fit.u} init={parseFit(ST.S['bpf_' + fit.m.id])} onClose={() => setFit(null)} onSave={async (o) => {
        const blob = await compose(fit.u, o)
        const path = `birthday/${fit.m.id}.jpg`
        const up = await supabase.storage.from('birthday-private').upload(path, blob, { upsert: true, contentType: 'image/jpeg' })
        if (up.error) throw up.error
        const r = await supabase.from('birthday_posts').upsert({ member_id: fit.m.id, photo_path: path, hidden: fit.p ? fit.p.hidden : false }, { onConflict: 'member_id' })
        if (r.error) throw r.error
        await ST.save([{ key: 'bpf_' + fit.m.id, value: `${o.z},${o.dx},${o.dy}` }])
        await posts.reload()
      }} />}
      <b>🖼️ بوسترات أعياد الميلاد</b>
      <p className="small muted" style={{ margin: 0 }}>يُصنع البوستر من صورة العضو داخل الإطار، ويظهر يوم عيد ميلاده فقط. هنا من يقع عيد ميلادهم خلال 7 أيام أو لهم بوستر.</p>
      {!l.length && <p className="small muted">لا توجد أعياد ميلاد قريبة ولا بوسترات.</p>}
      {l.map(({ m, b }) => {
        const p = by[m.id]
        return (
          <div key={m.id} className="card stack gap8" style={{ padding: 12 }}>
            <div className="row gap12" style={{ alignItems: 'center' }}>
              {thumbs[m.id] && <img src={thumbs[m.id]} alt="بوستر" style={{ width: 72, height: 72, borderRadius: 14, objectFit: 'cover' }} />}
              <div style={{ flex: 1 }}><b>{m.full_name}</b><div className="small muted">{b.d}/{b.mo} · {b.days === 0 ? '🎉 اليوم' : `بعد ${b.days} يوم`} · {p ? (p.hidden ? 'البوستر مخفي' : 'البوستر متسجل') : 'لا يوجد بوستر'}</div></div>
            </div>
            <div className="row gap8" style={{ flexWrap: 'wrap' }}>
              {m.photo_path ? (
                <Btn disabled={busy === m.id} onClick={() => run(m.id, async () => {
                  const u = urls[m.photo_path] || (await supabase.storage.from('member-photos').createSignedUrl(m.photo_path, 600)).data?.signedUrl
                  if (!u) throw new Error('مقدرتش أقرا صورة العضو')
                  const blob = await compose(u, parseFit(ST.S['bpf_' + m.id]))
                  const path = `birthday/${m.id}.jpg`
                  const up = await supabase.storage.from('birthday-private').upload(path, blob, { upsert: true, contentType: 'image/jpeg' })
                  if (up.error) throw up.error
                  const r = await supabase.from('birthday_posts').upsert({ member_id: m.id, photo_path: path, hidden: p ? p.hidden : false }, { onConflict: 'member_id' })
                  if (r.error) throw r.error
                })}>{busy === m.id ? 'جارٍ التجهيز...' : p ? 'تحديث البوستر' : 'إنشاء البوستر'}</Btn>
              ) : <span className="small muted">ضيف صورة للعضو الأول</span>}
              {m.photo_path && <Btn onClick={async () => { const u = urls[m.photo_path] || (await supabase.storage.from('member-photos').createSignedUrl(m.photo_path, 600)).data?.signedUrl; if (!u) return window.alert('مقدرتش أقرا صورة العضو'); setFit({ m, u, p }) }}>🖼️ ضبط الصورة</Btn>}
              {p && <Btn onClick={() => run(m.id, async () => { const r = await supabase.from('birthday_posts').update({ hidden: !p.hidden }).eq('member_id', m.id); if (r.error) throw r.error })}>{p.hidden ? 'إظهار' : 'إخفاء'}</Btn>}
              {p && <Btn onClick={() => run(m.id, async () => { if (!(await ask('حذف هذا البوستر؟'))) return; await supabase.storage.from('birthday-private').remove([p.photo_path]); const r = await supabase.from('birthday_posts').delete().eq('member_id', m.id); if (r.error) throw r.error })}>حذف</Btn>}
            </div>
            {p && (
              <div className="stack gap8" style={{ borderTop: '1px solid var(--line, rgba(0,0,0,.08))', paddingTop: 8 }}>
                <div className="row gap8" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <b className="small">👀 مين يشوف البوستر:</b>
                  <Btn kind={p.audience === 'all' ? 'p' : undefined} onClick={() => run(m.id, async () => { const r = await supabase.from('birthday_posts').update({ audience: 'all' }).eq('member_id', m.id); if (r.error) throw r.error })}>الكل</Btn>
                  <Btn kind={p.audience !== 'all' ? 'p' : undefined} onClick={() => run(m.id, async () => { const r = await supabase.from('birthday_posts').update({ audience: 'selected' }).eq('member_id', m.id); if (r.error) throw r.error })}>أشخاص محددين</Btn>
                </div>
                {p.audience === 'all' ? <span className="small muted">كل الأعضاء المسجلين يشوفوه.</span> : (
                  <>
                    <span className="small muted">صاحب العيد بيشوف بوستره دايماً، والأعضاء اللي اخترتهم هنا.</span>
                    <div className="row gap8">
                      <select className="input" value={pvSel[m.id] || ''} onChange={(e) => setPvSel((o) => ({ ...o, [m.id]: e.target.value }))}><option value="">— ضيف عضو يشوفه —</option>{all.filter((x) => x.id !== m.id && !pv.rows.some((r) => r.poster_member_id === m.id && r.viewer_member_id === x.id)).sort((a, b2) => a.full_name.localeCompare(b2.full_name, 'ar')).map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</select>
                      <Btn kind="p" onClick={async () => { const v = pvSel[m.id]; if (!v) return window.alert('اختار عضو الأول'); const r = await supabase.from('birthday_poster_viewers').insert({ poster_member_id: m.id, viewer_member_id: v }); if (r.error) return window.alert(r.error.message); setPvSel((o) => ({ ...o, [m.id]: '' })); pv.reload() }}>إضافة</Btn>
                    </div>
                    {pv.rows.filter((r) => r.poster_member_id === m.id).map((r) => { const vm = all.find((x) => x.id === r.viewer_member_id); return <div key={r.viewer_member_id} className="row between small" style={{ alignItems: 'center' }}><b>{vm ? vm.full_name : '—'}</b><Btn onClick={async () => { await supabase.from('birthday_poster_viewers').delete().eq('poster_member_id', m.id).eq('viewer_member_id', r.viewer_member_id); pv.reload() }}>إزالة</Btn></div> })}
                    {!pv.rows.some((r) => r.poster_member_id === m.id) && <span className="small muted">لسه محدش مختار.</span>}
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
      <b>💌 التهاني اللي الأعضاء كتبوها</b>
      <p className="small muted" style={{ margin: 0 }}>التهاني مجمعة لكل عضو. افتح العضو وعدّل أو أخفِ أو احذف أي تهنئة. بتظهر للأعضاء يوم العيد بس.</p>
      {!wishes.rows.length && <p className="small muted">لا توجد تهاني بعد.</p>}
      {(() => {
        const g = {}
        ;[...wishes.rows].reverse().forEach((w) => { (g[w.poster_member_id] = g[w.poster_member_id] || []).push(w) })
        return Object.entries(g).map(([mid, ws]) => {
          const to = all.find((x) => x.id === mid)
          return (
            <details key={mid} className="card" style={{ padding: 10 }}>
              <summary style={{ cursor: 'pointer', fontWeight: 700 }}>🎂 {to ? to.full_name : '—'} <span className="small muted">({ws.length} تهنئة)</span></summary>
              <style>{'.wb button{padding:3px 10px;font-size:12px;min-height:0;height:auto;line-height:1.5}'}</style>
              <div className="stack gap8" style={{ marginTop: 8 }}>
                {ws.map((w) => (
                  <div key={w.id} style={{ padding: 10, opacity: w.hidden ? 0.55 : 1, background: 'var(--surface2, rgba(0,0,0,.04))', borderRadius: 10 }}>
                    <div className="small muted">{w.author_first}{w.hidden ? ' · مخفية' : ''}</div>
                    <div style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere', lineHeight: 1.7, margin: '4px 0 8px' }}>{w.body}</div>
                    <div className="wb row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                    <Btn onClick={async () => { const nb = window.prompt('عدّل التهنئة (لحد 200 حرف)', w.body); if (nb == null) return; const v = nb.trim(); if (!v || v.length > 200) return window.alert('اكتب تهنئة من 1 لـ 200 حرف'); const r = await supabase.from('birthday_wishes').update({ body: v }).eq('id', w.id); if (r.error) return window.alert(r.error.message); wishes.reload() }}>تعديل</Btn>
                    <Btn onClick={async () => { await supabase.from('birthday_wishes').update({ hidden: !w.hidden }).eq('id', w.id); wishes.reload() }}>{w.hidden ? 'إظهار' : 'إخفاء'}</Btn>
                    <Btn onClick={async () => { if (await ask('حذف هذه التهنئة؟')) { await supabase.from('birthday_wishes').delete().eq('id', w.id); wishes.reload() } }}>حذف</Btn>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          )
        })
      })()}
    </div>
  )
}
export const BirthdayPostersTab = BpInner

// طلبات تسجيل الخدام: الأمين يقبل / يرفض / يعطّل / يحذف. القبول يعطي صلاحية أمين كاملة.
const SV_ST = { pending: 'بانتظار القبول', accepted: 'مقبول', rejected: 'مرفوض', disabled: 'معطّل' }
const SV_MSG = {
  bad_pass: 'كلمة السر غير صحيحة',
  locked: 'محاولات كثيرة. انتظر 15 دقيقة ثم حاول مرة أخرى.',
  closed: 'لم تُحدد كلمة سر للصفحة دي بعد. حددها من لوحة الأمين > كلمات سر الصفحات.',
  forbidden: 'هذا القسم للأمناء فقط',
}
export function ServantsTab() {
  const [pass, setPass] = useSrvPass('sv') // الكلمة بعد التحقق، في الذاكرة فقط
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  const [unlocking, setUnlocking] = useState(false)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [code, setCode] = useState('')
  const [has, setHas] = useState(null)
  useEffect(() => { supabase.rpc('servant_code_status').then((r) => setHas(r.data === true)) }, [])
  const lock = (r) => { if (r === 'bad_pass' || r === 'locked') setPass(null) }
  async function load(p) {
    setLoading(true)
    const { data } = await supabase.rpc('servant_list', { p_pass: p })
    setLoading(false)
    if (data?.r !== 'ok') { lock(data?.r); return data?.r || 'error' }
    setRows(data.rows || [])
    return 'ok'
  }
  async function unlock(e) {
    e.preventDefault()
    if (!pw) return
    setUnlocking(true)
    setMsg('')
    const r = await load(pw)
    setUnlocking(false)
    if (r !== 'ok') return setMsg(SV_MSG[r] || 'تعذر الفتح')
    setPass(pw)
    setPw('')
  }
  async function saveCode(e) {
    e.preventDefault()
    if (code.trim().length < 6) return window.alert('الكود 6 أحرف على الأقل')
    if (!(await ask('حفظ كود الخدام الجديد؟ الكود القديم سيتوقف.'))) return
    const { data, error: er } = await supabase.rpc('servant_set_code_pw', { p_pass: pass, p_code: code.trim() })
    if (er || data !== 'ok') { lock(data); return window.alert('تعذر الحفظ: ' + (er ? er.message : SV_MSG[data] || data)) }
    setCode('')
    setHas(true)
    window.alert('تم حفظ كود الخدام')
  }
  async function setPassword(r) {
    const np = window.prompt(`اكتب كلمة سر جديدة لـ ${r.full_name} (8 أحرف على الأقل). ابعتها له بنفسك، وهو يدخل بيها بنفس بريده.`)
    if (np == null) return
    if (np.length < 8) return window.alert('كلمة السر 8 أحرف على الأقل')
    setBusy(r.id)
    const { data, error: er } = await supabase.rpc('servant_set_pw', { p_pass: pass, p_id: r.id, p_password: np })
    setBusy('')
    if (er || data !== 'ok') { lock(data); return window.alert(data === 'no_account' ? 'مفيش حساب بالبريد ده. لازم يسجل الأول.' : 'تعذر التنفيذ: ' + (er ? er.message : SV_MSG[data] || data)) }
    window.alert('تم تعيين كلمة السر. ابعتها للخادم يدخل بيها.')
  }
  async function act(r, action, m) {
    if (!(await ask(m))) return
    setBusy(r.id)
    const { data, error: er } = await supabase.rpc('servant_decide_pw', { p_pass: pass, p_id: r.id, p_action: action })
    setBusy('')
    if (er || data !== 'ok') { lock(data); return window.alert('تعذر التنفيذ: ' + (er ? er.message : SV_MSG[data] || data)) }
    const l = await load(pass)
    if (l !== 'ok') setMsg(SV_MSG[l] || '')
  }
  if (pass === null) {
    return (
      <GateCard title="طلبات الخدام مقفولة" label="كلمة السر" pw={pw} setPw={setPw} msg={msg} busy={unlocking} onSubmit={unlock} btn="فتح" />
    )
  }
  const error = ''
  return (
    <div className="stack gap12">
      <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
        الخادم يسجل بنفسه ببريده وكلمة سر ويبقى بلا أي صلاحية حتى تقبله. انتبه: القبول يعطيه صلاحية أمين كاملة (كل أقسام اللوحة).
      </p>
      <form onSubmit={saveCode} className="card stack gap8" style={{ padding: 14 }}>
        <b>كود تسجيل الخدام {has === null ? '' : has ? '(محفوظ)' : '(لم يُحدد، التسجيل مغلق)'}</b>
        <p className="small muted" style={{ margin: 0 }}>اكتب كوداً من اختيارك (6 أحرف على الأقل) وأعطه للخدام فقط. يُحفظ مشفراً في السيرفر ولا يمكن عرضه لاحقاً.</p>
        <div className="row gap8">
          <input className="input" type="password" dir="ltr" autoComplete="new-password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="الكود الجديد" />
          <button className="btn btn-p btn-sm" style={{ flex: 'none' }}>حفظ</button>
        </div>
      </form>
      <Loading loading={loading} error={error} />
      {rows.map((r) => (
        <Item key={r.id} title={r.full_name} tag={<Tag tone={r.status === 'accepted' ? 'ok' : r.status === 'pending' ? undefined : 'bad'}>{SV_ST[r.status] || r.status}</Tag>}
          sub={<span dir="ltr">{r.email} · {r.phone}</span>}
          actions={<>
            {r.status !== 'accepted' && <Btn kind="p" disabled={busy === r.id} onClick={() => act(r, 'accept', `قبول ${r.full_name} كأمين بصلاحية كاملة؟`)}>قبول</Btn>}
            {r.status === 'pending' && <Btn disabled={busy === r.id} onClick={() => act(r, 'reject', `رفض ${r.full_name}؟`)}>رفض</Btn>}
            {r.status === 'accepted' && <Btn disabled={busy === r.id} onClick={() => setPassword(r)}>تعيين كلمة سر جديدة</Btn>}
            {r.status === 'accepted' && <Btn disabled={busy === r.id} onClick={() => act(r, 'disable', `تعطيل ${r.full_name}؟`)}>تعطيل</Btn>}
            <Btn disabled={busy === r.id} onClick={() => act(r, 'remove', `حذف ${r.full_name} نهائياً؟`)}>حذف</Btn>
          </>} />
      ))}
      {!loading && !rows.length && <p className="small muted">لا توجد طلبات.</p>}
    </div>
  )
}
