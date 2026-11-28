import { useEffect, useMemo, useRef, useState } from 'react'
import { isConfigured } from '../lib/supabase.js'
import { registerMember, newMemberId, GENDER_TO_DB } from '../lib/member.js'
import { RULES } from '../lib/rules.js'
import { EGY } from '../lib/egy.js'
import { Head } from './Main.jsx'
import { Icon } from '../components/ui.jsx'
import {
  DobPicker, Field, Sel, Seg, STUDY_YEARS, DEPARTMENTS, SECTIONS, DENOMINATIONS,
  GUARDIANS, GOVERNORATES, PHONE_RE, EMAIL_RE, MAX_PHOTO,
} from '../components/MemberInputs.jsx'

const STEPS = ['التعارف', 'الدراسة', 'السكن', 'الأهل والكنيسة', 'القواعد']
const LAST = STEPS.length - 1

const EMPTY = {
  n: '', p: '', gn: '', e: '', b: '', dn: '', g: '', m: '', v: '',
  y: '', d: '', s2: '', j: '', x: 'لا', s: '',
  nh: false, h1: '', h2: '', ln: '', lp: '',
  cn: '', cp: '', gt: '', gp: '',
  ok: false, website: '',
}

// رسالة الخطأ لكل خطوة (فاضية = تمام)
function check(step, f, photo) {
  if (step === 0) {
    if (f.n.trim().length < 3 || f.n.trim().split(/\s+/).length < 2) return 'اكتب الاسم بالكامل (اسمين على الأقل)'
    if (!PHONE_RE.test(f.p)) return 'رقم الهاتف لازم يكون ١١ رقم ويبدأ بـ 01'
    if (!f.gn) return 'اختار النوع'
    if (!EMAIL_RE.test(f.e.trim())) return 'اكتب إيميل صح'
    if (!f.b) return 'اختار تاريخ الميلاد'
    if (!f.dn) return 'اختار الطائفة'
    if (!f.g) return 'اختار المحافظة'
    if (EGY[f.g]?.length && !f.m) return 'اختار المركز / الحي'
    if (f.v.trim().length < 2) return 'اكتب القرية أو المنطقة'
    if (!photo) return 'ارفع صورتك الشخصية'
  }
  if (step === 1) {
    if (!f.y) return 'اختار الفرقة'
    if (!f.d) return 'اختار القسم'
    if (!f.s2) return 'اختار الشعبة'
    const yr = Number(f.j)
    if (!Number.isInteger(yr) || yr < 2015 || yr > 2035) return 'سنة الانضمام لازم تكون بين 2015 و 2035'
    if (f.s.trim().length < 2) return 'اكتب المهارات، أو اكتب "لا يوجد"'
  }
  if (step === 2 && !f.nh) {
    if (!f.h1.trim()) return 'اكتب اسم السكن'
    if (!f.h2.trim()) return 'اكتب وصف السكن'
    if (!f.ln.trim()) return 'اكتب اسم صاحب السكن'
    if (!PHONE_RE.test(f.lp)) return 'رقم صاحب السكن لازم يكون ١١ رقم'
  }
  if (step === 3) {
    if (f.cn.trim().length < 3) return 'اكتب اسم أب الاعتراف'
    if (!PHONE_RE.test(f.cp)) return 'رقم أب الاعتراف لازم يكون ١١ رقم'
    if (!f.gt) return 'اختار مين نتواصل معاه'
    if (!PHONE_RE.test(f.gp)) return 'رقم ولي الأمر لازم يكون ١١ رقم'
  }
  if (step === 4 && !f.ok) return 'اقرأ القواعد لآخرها ووافق عليها'
  return ''
}

function explain(err) {
  if (err?.code === '23505') return 'انت متسجل في الأسرة قبل كده، مش محتاج تسجل تاني'
  const m = String(err?.message || err || '')
  if (/row-level|policy/i.test(m)) return 'التسجيل مش متفعّل على قاعدة البيانات دلوقتي. كلم أمين الأسرة.'
  return 'حصلت مشكلة وإحنا بنسجل. جرب تاني.'
}

// القاعدة بتتكتب بـ <br> في النص الأصلي، بنحولها لسطر جديد
function RuleText({ text }) {
  return text.split('<br>').map((line, i) => (
    <span key={i}>{i > 0 && <br />}{line}</span>
  ))
}

export default function Join({ onNotify, onDone }) {
  const [f, setF] = useState(EMPTY)
  const [step, setStep] = useState(0)
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [reachedEnd, setReachedEnd] = useState(false)
  const rulesStart = useRef(0)
  const rulesRef = useRef(null)

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ''), [photo])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setVal = (k, v) => setF((x) => ({ ...x, [k]: v }))

  function next() {
    const msg = check(step, f, photo)
    if (msg) return setError(msg)
    setError('')
    if (step + 1 === LAST) rulesStart.current = Date.now()
    setStep((s) => s + 1)
  }

  function back() {
    setError('')
    setStep((s) => Math.max(0, s - 1))
  }

  function pickPhoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > MAX_PHOTO) return setError('الصورة أكبر من ٥ ميجا، اختار صورة أصغر')
    setError('')
    setPhoto(file)
  }

  function checkRulesEnd(el) {
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 8) setReachedEnd(true)
  }

  useEffect(() => {
    if (step === LAST && rulesRef.current) checkRulesEnd(rulesRef.current)
  }, [step])

  async function submit(e) {
    e.preventDefault()
    if (step < LAST) return next()
    if (f.website) return // خانة مصيدة للبوتات: لو اتملت نوقف بهدوء
    const msg = check(LAST, f, photo)
    if (msg) return setError(msg)

    setBusy(true)
    setError('')
    const nh = f.nh
    const row = {
      id: newMemberId(),
      status: 'new',
      agreed: true,
      gender: GENDER_TO_DB[f.gn],
      full_name: f.n.trim(),
      phone: f.p,
      email: f.e.trim(),
      birth_date: f.b,
      denomination: f.dn,
      governorate: f.g,
      district: f.m || null,
      village: f.v.trim(),
      year: f.y,
      department: f.d,
      section: f.s2,
      joined_year: Number(f.j),
      prev_service: f.x === 'نعم',
      skills: f.s.trim(),
      housing_name: nh ? 'لا يوجد سكن' : f.h1.trim(),
      housing_desc: nh ? null : f.h2.trim(),
      landlord_name: nh ? null : f.ln.trim(),
      landlord_phone: nh ? null : f.lp,
      confessor_name: f.cn.trim(),
      confessor_phone: f.cp,
      guardian_type: f.gt,
      guardian_phone: f.gp,
      rules_read_secs: Math.max(1, Math.round((Date.now() - rulesStart.current) / 1000)),
    }

    try {
      await registerMember(row, photo)
      setDone(true)
      onNotify?.('وصل تسجيلك')
    } catch (err) {
      setError(explain(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="scroll" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center' }}>
        <div className="card reveal" style={{ padding: 28 }}>
          <span className="empty-ico" style={{ margin: '0 auto 14px' }}>
            <Icon name="check" />
          </span>
          <h1 className="title" style={{ fontSize: 24 }}>وصل تسجيلك</h1>
          <p className="muted" style={{ margin: '10px 0 22px' }}>
            الأمين هيراجع بياناتك. بعد كده تقدر تدخل بإيميلك وتشوف بياناتك وتعدّلها من صفحة "بياناتي".
          </p>
          <button type="button" className="btn btn-p" onClick={onDone}>الرئيسية</button>
        </div>
      </div>
    )
  }

  const isLast = step === LAST

  return (
    <div className="scroll">
      <Head eyebrow={`الخطوة ${step + 1} من ${STEPS.length} · ${STEPS[step]}`} title="التسجيل في الأسرة" />

      <div className="row gap8" aria-hidden="true" style={{ marginBottom: 18 }}>
        {STEPS.map((_, i) => (
          <span
            key={i}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 99,
              background: i <= step ? 'var(--gold)' : 'var(--line)',
              transition: 'background .3s',
            }}
          />
        ))}
      </div>

      <form className="stack gap16" onSubmit={submit} noValidate>
        {/* خانة مصيدة للبوتات، الإنسان مش بيشوفها */}
        <input
          type="text"
          name="website"
          value={f.website}
          onChange={set('website')}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }}
        />

        {step === 0 && (
          <>
            <Field label="الاسم بالكامل" htmlFor="j-n">
              <input id="j-n" className="input" value={f.n} onChange={set('n')} autoComplete="name" />
            </Field>
            <Field label="رقم الهاتف" htmlFor="j-p" hint="١١ رقم">
              <input id="j-p" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.p} onChange={set('p')} placeholder="01XXXXXXXXX" autoComplete="tel" />
            </Field>
            <Field label="النوع">
              <Seg options={[['female', 'بنت'], ['male', 'ولد']]} value={f.gn} onChange={(v) => setVal('gn', v)} />
            </Field>
            <Field label="الإيميل" htmlFor="j-e" hint="هتدخل التطبيق بيه وتشوف بياناتك">
              <input id="j-e" className="input" type="email" dir="ltr" inputMode="email" value={f.e} onChange={set('e')} autoComplete="email" />
            </Field>
            <Field label="تاريخ الميلاد">
              <DobPicker value={f.b} onChange={(v) => setVal('b', v)} />
            </Field>
            <Field label="الطائفة" htmlFor="j-dn">
              <Sel id="j-dn" value={f.dn} onChange={set('dn')} options={DENOMINATIONS} />
            </Field>
            <Field label="المحافظة" htmlFor="j-g">
              <Sel
                id="j-g"
                value={f.g}
                onChange={(e) => setF((x) => ({ ...x, g: e.target.value, m: '' }))}
                options={GOVERNORATES}
                placeholder="اختار المحافظة"
              />
            </Field>
            <Field label="المركز / الحي" htmlFor="j-m">
              <Sel
                id="j-m"
                value={f.m}
                onChange={set('m')}
                options={EGY[f.g] || []}
                placeholder={EGY[f.g]?.length ? 'اختار المركز / الحي' : 'اختار المحافظة الأول'}
                disabled={!EGY[f.g]?.length}
              />
            </Field>
            <Field label="القرية / المنطقة" htmlFor="j-v">
              <input id="j-v" className="input" maxLength={80} value={f.v} onChange={set('v')} placeholder="اكتب اسم القرية أو المنطقة" />
            </Field>
            <Field label="صورة شخصية" hint="صورة واضحة للوش، أقل من ٥ ميجا">
              <div className="row gap12">
                {preview && (
                  <img src={preview} alt="" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--gold)' }} />
                )}
                <label className="btn btn-d btn-sm">
                  {photo ? 'غيّر الصورة' : 'اختار صورة'}
                  <input type="file" accept="image/*" hidden onChange={pickPhoto} />
                </label>
              </div>
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <Field label="الفرقة" htmlFor="j-y">
              <Sel id="j-y" value={f.y} onChange={set('y')} options={STUDY_YEARS} />
            </Field>
            <Field label="القسم" htmlFor="j-d">
              <Sel id="j-d" value={f.d} onChange={set('d')} options={DEPARTMENTS} />
            </Field>
            <Field label="الشعبة" htmlFor="j-s2">
              <Sel id="j-s2" value={f.s2} onChange={set('s2')} options={SECTIONS} />
            </Field>
            <Field label="سنة الانضمام للأسرة" htmlFor="j-j">
              <input id="j-j" className="input" type="number" inputMode="numeric" min={2015} max={2035} value={f.j} onChange={set('j')} placeholder="2026" />
            </Field>
            <Field label="شاركت قبل كده في خدمة أو لجنة؟">
              <Seg options={[['لا', 'لا'], ['نعم', 'نعم']]} value={f.x} onChange={(v) => setVal('x', v)} />
            </Field>
            <Field label="مهارات أو مواهب" htmlFor="j-sk" hint='تصميم، تصوير، ألحان، رياضة وغيرها. لو مفيش اكتب "لا يوجد"'>
              <input id="j-sk" className="input" value={f.s} onChange={set('s')} />
            </Field>
          </>
        )}

        {step === 2 && (
          <>
            <label className="card row gap12" style={{ padding: 14, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={f.nh}
                onChange={(e) => setVal('nh', e.target.checked)}
                style={{ accentColor: 'var(--gold)', width: 20, height: 20 }}
              />
              <span>مش ساكن في سكن</span>
            </label>
            {!f.nh && (
              <>
                <Field label="اسم السكن" htmlFor="j-h1">
                  <input id="j-h1" className="input" maxLength={80} value={f.h1} onChange={set('h1')} placeholder="اسم السكن" />
                </Field>
                <Field label="وصف السكن" htmlFor="j-h2">
                  <input id="j-h2" className="input" maxLength={200} value={f.h2} onChange={set('h2')} placeholder="العنوان أو أي وصف يوضحه" />
                </Field>
                <Field label="اسم صاحب السكن" htmlFor="j-ln">
                  <input id="j-ln" className="input" maxLength={80} value={f.ln} onChange={set('ln')} />
                </Field>
                <Field label="رقم صاحب السكن" htmlFor="j-lp" hint="١١ رقم">
                  <input id="j-lp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.lp} onChange={set('lp')} placeholder="01XXXXXXXXX" />
                </Field>
              </>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <Field label="اسم أب الاعتراف" htmlFor="j-cn">
              <input id="j-cn" className="input" maxLength={80} value={f.cn} onChange={set('cn')} placeholder="أبونا ..." />
            </Field>
            <Field label="رقم أب الاعتراف" htmlFor="j-cp" hint="١١ رقم">
              <input id="j-cp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.cp} onChange={set('cp')} placeholder="01XXXXXXXXX" />
            </Field>
            <Field label="مين نتواصل معاه في الطوارئ؟" htmlFor="j-gt">
              <Sel id="j-gt" value={f.gt} onChange={set('gt')} options={GUARDIANS} />
            </Field>
            <Field label="رقم ولي الأمر" htmlFor="j-gp" hint="١١ رقم">
              <input id="j-gp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.gp} onChange={set('gp')} placeholder="01XXXXXXXXX" />
            </Field>
          </>
        )}

        {step === LAST && (
          <>
            <p className="muted" style={{ margin: 0 }}>٥ قواعد قصيرة. اقراهم كلهم لآخرهم، وبعدين وافق عليهم.</p>
            <div
              ref={rulesRef}
              onScroll={(e) => checkRulesEnd(e.currentTarget)}
              className="card stack gap16"
              style={{ maxHeight: 360, overflowY: 'auto', padding: 16 }}
            >
              {RULES.map((r, i) => (
                <article key={r.t}>
                  <h4 className="h3" style={{ margin: '0 0 6px' }}>
                    <span style={{ color: 'var(--gold-text)' }}>{i + 1}. </span>{r.t}
                  </h4>
                  <p className="small" style={{ margin: '0 0 6px', color: 'var(--gold-text)', lineHeight: 1.8 }}>
                    <RuleText text={r.v} />
                  </p>
                  <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>{r.x}</p>
                </article>
              ))}
            </div>
            {!reachedEnd && (
              <p className="small" style={{ margin: 0, fontWeight: 700 }}>⬇️ كمّل لآخر القواعد عشان تقدر توافق</p>
            )}
            <p className="small muted" style={{ margin: 0 }}>
              الالتزام بالقواعد: في حال عدم التزام أي شخص بقواعد الأسرة، يقوم أب الأسرة والأمناء بعمل جلسة فردية معه لتقديم الإرشاد والتقييم الروحي.
            </p>
            <label className="card row gap12" style={{ padding: 14, cursor: reachedEnd ? 'pointer' : 'not-allowed', opacity: reachedEnd ? 1 : 0.6 }}>
              <input
                type="checkbox"
                checked={f.ok}
                disabled={!reachedEnd}
                onChange={(e) => setVal('ok', e.target.checked)}
                style={{ accentColor: 'var(--gold)', width: 20, height: 20 }}
              />
              <span>قرأت قواعد الأسرة وأوافق عليها</span>
            </label>
          </>
        )}

        {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0 }} role="alert">{error}</p>}

        <div className="row gap12">
          {step > 0 && (
            <button type="button" className="btn btn-d" onClick={back} style={{ flex: 1 }}>رجوع</button>
          )}
          <button className="btn btn-p" type="submit" disabled={busy} style={{ flex: 2 }}>
            {isLast ? (busy ? 'بنسجّل...' : 'موافق وأسجّل') : 'التالي'}
          </button>
        </div>

        {!isConfigured && (
          <p className="small muted" style={{ margin: 0, textAlign: 'center' }}>وضع تجريبي: التسجيل مش هيتحفظ</p>
        )}
      </form>
    </div>
  )
}
