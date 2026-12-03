import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { Icon, BackBtn } from '../components/ui.jsx'
import { useBackClose } from '../lib/backnav.js'
import { Head } from './Main.jsx'
import { supabase, isConfigured } from '../lib/supabase.js'
import {
  RULES, SERVANTS as SERVANTS0, GALLERY, COVER, FATHER, MARINA, SECRETARY,
  oldMedia, GROUP_MAIN, FAMILY_PHONE, PRIEST_PHONE, FACEBOOK,
} from '../lib/sections.js'
import { customSections } from '../lib/settings.js'
import { FAMILY_GROUPS, openGroup } from '../lib/groups.js'

function GalleryBack({ onClose }) {
  useBackClose(onClose)
  return (
    <div style={{ position: 'fixed', top: 14, insetInlineStart: 14, zIndex: 51 }}>
      <BackBtn label="رجوع" onClick={onClose} />
    </div>
  )
}
function PhotoViewer({ item, onClose }) {
  if (!item) return null
  return <PhotoViewerOpen item={item} onClose={onClose} />
}
function PhotoViewerOpen({ item, onClose }) {
  useBackClose(onClose)
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  if (!item) return null
  return (
    <div className="photo-view" role="dialog" aria-modal="true" aria-label={item.name} onClick={onClose}>
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={oldMedia(item.img)} alt={item.name} />
        <figcaption>
          <b dir="ltr">{item.name}</b>
          <span>{item.role}</span>
        </figcaption>
        <div style={{ position: 'absolute', top: 12, insetInlineStart: 12 }}><BackBtn label="رجوع" onClick={onClose} /></div>
        <button type="button" className="pv-close" onClick={onClose}>إغلاق</button>
      </figure>
    </div>
  )
}

/* ---------- عن الأسرة (تعريف + الخدام + القواعد) ---------- */
const FACTS = [
  ['من نحن', 'أسرة آڤا مينا (Ava Mina Family)، أسرة جامعية تجمع طلاب الكلية في جو روحي واجتماعي مليء بالمحبة'],
  ['التخصص والمكان', 'علوم مالية وإدارية، سوهاج'],
  ['أب الأسرة والراعي', 'أبونا ديفيد، كاهن كنيسة مارمينا بالحواويش في الكوثر، موكّل من مطرانية أخميم وساقلته للأقباط الأرثوذكس لرعاية الأسرة'],
  ['أهدافنا', 'نبني علاقات محبة حقيقية، ونشجع بعض روحياً، ونكتشف مواهبنا ونخدم بيها، ونحمي بعض في أي مكان'],
  ['رؤيتنا', 'أسرة جامعية مترابطة، كل فرد فيها له دور، وحضوره له أثر'],
]

const LEADERS0 = [
  { role: 'أب الأسرة والراعي', name: 'Father : David William', sub: 'كاهن كنيسة مارمينا بالحواويش، الكوثر', img: FATHER },
  { role: 'أمين الأسرة', name: 'Aony Adel', sub: '', img: SECRETARY },
  { role: 'أمينة الأسرة', name: 'Marina Safwat', sub: '', img: MARINA },
]

const personImg = (r) => (r.image_path ? supabase.storage.from('site-media').getPublicUrl(r.image_path).data.publicUrl : r.legacy_img || '')
export function About({ onBack }) {
  const { t } = useStore()
  const [people, setPeople] = useState(null)
  useEffect(() => {
    if (!isConfigured) return
    supabase.from('family_people').select('*').order('sort').order('created_at').then((r) => { if (!r.error && r.data) setPeople(r.data) })
  }, [])
  const LEADERS = people ? people.filter((p) => p.kind === 'leader').map((p) => ({ role: p.role || '', name: p.name, sub: p.sub || '', img: personImg(p) })) : LEADERS0
  const SERVANTS = people ? people.filter((p) => p.kind !== 'leader').map((p) => ({ name: p.name, img: personImg(p) })) : SERVANTS0
  const [openRule, setOpenRule] = useState(null)
  const [photo, setPhoto] = useState(null)
  return (
    <div className="scroll">
      <Head eyebrow={t('aboutTitle')} title={t('aboutTitle')} onBack={onBack} />
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <img src={oldMedia(COVER)} alt={t('aboutTitle')} loading="lazy" style={{ width: '100%', display: 'block' }} />
        <p className="small muted" style={{ textAlign: 'center', margin: '8px 0 0', paddingBottom: 10 }}>
          {t('برعاية مطرانية الأقباط الأرثوذكس بأخميم وساقلته')}
        </p>
      </div>
      <div className="card" style={{ padding: 18, marginTop: 12 }}>
        {FACTS.map(([dt, dd]) => (
          <div key={dt} style={{ marginBottom: 12 }}>
            <b>{t(dt)}</b>
            <p className="small muted" style={{ margin: '2px 0 0' }}>{t(dd)}</p>
          </div>
        ))}
      </div>

      <p className="eyebrow" style={{ margin: '18px 0 8px' }}>{t('servantsTitle')}</p>
      <div style={{ display: 'grid', gap: 10 }}>
        {LEADERS.map((l) => (
          <div key={l.name} className="card row" style={{ padding: 12, alignItems: 'center', gap: 12 }}>
            <button type="button" aria-label={l.name} onClick={() => setPhoto({ name: l.name, role: l.role, img: l.img })} style={{ padding: 0, border: 0, background: 'none', cursor: 'zoom-in' }}>
              <img src={oldMedia(l.img)} alt={l.name} loading="lazy" style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover', display: 'block' }} />
            </button>
            <div>
              <span className="small muted">{t(l.role)}</span>
              <p className="h3" style={{ margin: 0 }} dir="ltr">{l.name}</p>
              {l.sub && <p className="small muted" style={{ margin: 0 }}>{t(l.sub)}</p>}
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
          gap: 10,
          marginTop: 12,
        }}
      >
        {SERVANTS.slice()
          .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
          .map((s) => (
            <button key={s.name} type="button" className="card" onClick={() => setPhoto({ name: s.name, role: 'من خدام الأسرة', img: s.img })} style={{ padding: 10, textAlign: 'center', cursor: 'zoom-in', font: 'inherit', color: 'inherit' }}>
              <img
                src={oldMedia(s.img)}
                alt={s.name}
                loading="lazy"
                style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 6px' }}
              />
              <b className="small" dir="ltr">{s.name}</b>
            </button>
          ))}
      </div>

      <PhotoViewer item={photo} onClose={() => setPhoto(null)} />
      <p className="eyebrow" style={{ margin: '18px 0 8px' }}>{t('rulesTitle')}</p>
      <div style={{ display: 'grid', gap: 8, paddingBottom: 20 }}>
        {RULES.map((r, i) => (
          <div key={i} className="card" style={{ padding: 14 }}>
            <button
              type="button"
              className="row between"
              style={{ width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'right' }}
              aria-expanded={openRule === i}
              onClick={() => setOpenRule(openRule === i ? null : i)}
            >
              <b>{r.t}</b>
              <Icon name="down" size="sm" />
            </button>
            {openRule === i && (
              <>
                <p className="small" style={{ margin: '8px 0 0', color: 'var(--gold-text)' }}>{r.v}</p>
                <p className="small muted" style={{ margin: '6px 0 0' }}>{r.x}</p>
              </>
            )}
          </div>
        ))}
        <div className="card" style={{ padding: 16, background: 'var(--gold-soft)' }}>
          <b>{t('الالتزام بالقواعد')}</b>
          <p className="small" style={{ margin: '6px 0 0' }}>
            {t('في حال عدم التزام أي شخص داخل الأسرة بقواعد الأسرة، يقوم أب الأسرة والأمناء بعمل جلسة فردية معه لتقديم الإرشاد والتقييم الروحي، وبناءً على نتيجة التقييم يحق لأب الأسرة والأمناء اتخاذ الإجراءات المناسبة، والتي قد تشمل حرمان الشخص مؤقتاً من المشاركة في الكرنفالات أو أيام الأسرة بشكل عام')}
          </p>
          <p className="small" style={{ margin: '8px 0 0', textAlign: 'center' }}>{t('وعلى ابن الطاعة تحل البركة ❤️')}</p>
        </div>
      </div>
    </div>
  )
}

/* ---------- أول مرة تزورنا؟ (خطوات التسجيل + أسئلة شائعة) ---------- */
const STEPS = [
  ['عرّفنا بنفسك', 'الاسم بالكامل ورقم الموبايل، وبعدها: النوع، الإيميل، تاريخ الميلاد، الطايفة، المحافظة والمركز والقرية، والصورة الشخصية.'],
  ['دراستك في الكلية', 'الفرقة والقسم والشعبة وسنة انضمامك للأسرة. وإن شاركت في خدمة من قبل فاختر "نعم".'],
  ['أين تسكن وقت الدراسة', 'إن كنت تسكن في البيت فلا حاجة للكتابة. وإن كنت تسكن في سكن بعيد فاكتب اسم السكن ووصفه واسم صاحبه.'],
  ['أب اعترافك وأهلك', 'اسم أبو اعترافك، وبيانات أهلك للطوارئ.'],
  ['قواعد الأسرة', 'اقرأ القواعد واضغط موافق، وبذلك يتم تسجيلك ويمكنك متابعة الفعاليات والمجموعات.'],
]
const FAQ = [
  ['هل التسجيل لازم؟', 'ليس لازماً، لكن التسجيل يتيح لنا متابعتك وإرسال الفعاليات والتذكيرات إليك، ويصلك رابط جروب الأسرة.'],
  ['هل بياناتي في أمان؟', 'تُحفظ البيانات في قاعدة بيانات محمية، ولا يصل إليها إلا الأمناء.'],
  ['أريد تعديل بياناتي؟', 'كلّم الأمين، وهو يعدّلها لك.'],
  ['هل سبق أن سجلت؟', 'سيخبرك الموقع، ولا حاجة إلى التسجيل مرة أخرى.'],
]

export function First({ onBack, onJoin }) {
  const { t } = useStore()
  return (
    <div className="scroll">
      <Head eyebrow={t('firstTitle')} title={t('firstTitle')} onBack={onBack} />
      <p className="small muted" style={{ marginTop: 0 }}>{t('التسجيل في 5 خطوات بسيطة، ولن يستغرق أكثر من 5 دقائق')}</p>
      <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
        {STEPS.map(([b, p], i) => (
          <li key={i} className="card row" style={{ padding: 14, gap: 12, alignItems: 'flex-start' }}>
            <span
              style={{
                minWidth: 32,
                height: 32,
                borderRadius: '50%',
                background: 'var(--gold)',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 700,
              }}
            >
              {i + 1}
            </span>
            <div>
              <b>{t(b)}</b>
              <p className="small muted" style={{ margin: '4px 0 0' }}>{t(p)}</p>
            </div>
          </li>
        ))}
      </ol>
      {onJoin && (
        <button type="button" className="btn btn-gold" style={{ width: '100%', marginTop: 14 }} onClick={onJoin}>
          {t('ابدأ التسجيل الآن')}
        </button>
      )}
      <div style={{ display: 'grid', gap: 8, margin: '16px 0 20px' }}>
        {FAQ.map(([q, a]) => (
          <details key={q} className="card" style={{ padding: 14 }}>
            <summary style={{ cursor: 'pointer' }}><b>{t(q)}</b></summary>
            <p className="small muted" style={{ margin: '8px 0 0' }}>{t(a)}</p>
          </details>
        ))}
      </div>
    </div>
  )
}

/* ---------- تواصل معنا ---------- */
function PhoneCard({ title, num, onNotify, copiedMsg }) {
  const { t } = useStore()
  const fmt = '+20 ' + num.slice(2).replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')
  return (
    <div className="card" style={{ padding: 16, textAlign: 'center' }}>
      <p className="h3" style={{ margin: 0 }}>{title}</p>
      <p style={{ margin: '6px 0 10px', fontWeight: 700, letterSpacing: 1 }} dir="ltr">{fmt}</p>
      <div className="row gap8" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
        <a className="btn btn-gold btn-sm" href={`https://wa.me/${num}`} target="_blank" rel="noopener noreferrer">{t('واتساب')}</a>
        <a className="btn btn-soft btn-sm" href={`tel:+${num}`}>{t('اتصال')}</a>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={() => navigator.clipboard?.writeText('+' + num).then(() => onNotify?.(copiedMsg))}
        >
          {t('نسخ الرقم')}
        </button>
      </div>
    </div>
  )
}

export function Contact({ onBack, onNotify }) {
  const { t } = useStore()
  return (
    <div className="scroll">
      <Head eyebrow={t('contactTitle')} title={t('contactTitle')} onBack={onBack} />
      <div style={{ display: 'grid', gap: 10, paddingBottom: 20 }}>
        <div className="card" style={{ padding: 16, textAlign: 'center' }}>
          <p className="h3" style={{ margin: 0 }}>{t('صفحة الأسرة على فيسبوك')}</p>
          <p className="small muted" style={{ margin: '6px 0 10px' }} dir="ltr">Ava Mina Family</p>
          <a className="btn btn-gold btn-sm" href={FACEBOOK} target="_blank" rel="noopener noreferrer">{t('افتح الصفحة')}</a>
        </div>
        <div className="card" style={{ padding: 16, textAlign: 'center' }}>
          <p className="h3" style={{ margin: 0 }}>{t('جروبات الأسرة على واتساب')}</p>
          <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            {FAMILY_GROUPS.map((g) => (
              <a key={g.url} className="btn btn-gold btn-sm" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }} href={g.url} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.preventDefault(); openGroup(g.url) }}>{g.label}</a>
            ))}
          </div>
        </div>
        <PhoneCard title={t('رقم الأسرة')} num={FAMILY_PHONE} onNotify={onNotify} copiedMsg={t('copiedNum')} />
        <PhoneCard title={t('أبونا ديفيد وليم، راعي الأسرة')} num={PRIEST_PHONE} onNotify={onNotify} copiedMsg={t('copiedNum')} />
      </div>
    </div>
  )
}

/* ---------- صور الأسرة ---------- */
export function Gallery({ onBack }) {
  const { t } = useStore()
  const [open, setOpen] = useState(null)
  return (
    <div className="scroll">
      <Head eyebrow={t('galleryTitle')} title={t('galleryTitle')} onBack={onBack} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, paddingBottom: 20 }}>
        {GALLERY.map((g, i) => (
          <button key={g} type="button" style={{ padding: 0, border: 0, background: 'none', cursor: 'zoom-in' }} onClick={() => setOpen(i)}>
            <img src={oldMedia(g)} alt="" loading="lazy" style={{ width: '100%', borderRadius: 14, display: 'block', aspectRatio: '1', objectFit: 'cover' }} />
          </button>
        ))}
      </div>
      {open !== null && <GalleryBack onClose={() => setOpen(null)} />}
      {open !== null && (
        <div
          role="dialog"
          aria-modal="true"
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.9)', zIndex: 50, display: 'grid', placeItems: 'center' }}
          onClick={() => setOpen(null)}
        >
          <img src={oldMedia(GALLERY[open])} alt="" style={{ maxWidth: '92%', maxHeight: '82%', borderRadius: 12 }} />
          <button
            type="button"
            aria-label={t('السابقة')}
            style={{ position: 'absolute', insetInlineStart: 12, top: '50%', fontSize: 32, color: '#fff', background: 'none', border: 0 }}
            onClick={(e) => { e.stopPropagation(); setOpen((open + GALLERY.length - 1) % GALLERY.length) }}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label={t('التالية')}
            style={{ position: 'absolute', insetInlineEnd: 12, top: '50%', fontSize: 32, color: '#fff', background: 'none', border: 0 }}
            onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % GALLERY.length) }}
          >
            ›
          </button>
          <span style={{ position: 'absolute', bottom: 18, color: '#fff' }} className="small">
            {open + 1} / {GALLERY.length}
          </span>
        </div>
      )}
    </div>
  )
}

/* ---------- الأقسام المخصصة من لوحة الأدمن (زي القصص) ---------- */
export function CustomSections() {
  const { S } = useStore()
  const secs = customSections(S)
  if (!secs.length) return null
  return (
    <>
      {secs.map((c, i) => (
        <section key={i} style={{ marginTop: 18 }}>
          <p className="eyebrow" style={{ margin: '0 0 8px' }}>{c.title}</p>
          <div className="card" style={{ padding: 16 }}>
            <p className="small" style={{ margin: 0, whiteSpace: 'pre-line', lineHeight: 1.9 }}>{c.body || c.text || ''}</p>
          </div>
        </section>
      ))}
    </>
  )
}
