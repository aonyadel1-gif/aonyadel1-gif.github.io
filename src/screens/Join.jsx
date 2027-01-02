import { useEffect, useMemo, useRef, useState } from 'react'
import { isConfigured } from '../lib/supabase.js'
import { useStore } from '../lib/store.jsx'
import { registerMember, newMemberId, memberExists, GENDER_TO_DB } from '../lib/member.js'
import { diag } from '../lib/diag.js'
import { startMemberSession } from '../lib/data.js'
import { triName } from '../lib/names.js'
import { RULES } from '../lib/rules.js'
import { EGY } from '../lib/egy.js'
import { Head } from './Main.jsx'
import { Icon } from '../components/ui.jsx'
import {
  DobPicker, Field, Sel, Seg, STUDY_YEARS, DEPARTMENTS, SECTIONS, DENOMINATIONS,
  GUARDIANS, GOVERNORATES, PHONE_RE, EMAIL_RE, MAX_PHOTO,
} from '../components/MemberInputs.jsx'

const STEP_KEYS = ['jnStepIntro', 'jnStepStudy', 'jnStepHome', 'jnStepFam', 'jnStepRules']
const STEPS = STEP_KEYS // عدد النقط في شريط التقدم
const LAST = STEPS.length - 1

const EMPTY = {
  n: '', p: '', gn: '', e: '', b: '', dn: '', g: '', m: '', v: '',
  y: '', d: '', s2: '', j: '', x: 'لا', s: '',
  nh: false, h1: '', h2: '', ln: '', lp: '',
  cn: '', cp: '', gt: '', gp: '',
  ok: false,
}

// أرقام الموبايل بتتكتب بأشكال كتير: مسافات، شرط، +20، 0020. بنظّفها قبل التحقق بدل ما نرفض العضو.
export function normPhone(v) {
  let d = String(v || '').replace(/\D/g, '')
  if (d.startsWith('0020')) d = d.slice(4)
  else if (d.startsWith('20') && d.length > 10) d = d.slice(2)
  if (d && d[0] !== '0') d = '0' + d
  return d.slice(0, 11)
}

// للتشخيص: بنسجّل كود الخطوة بس، مش نص رسالة فيه بيانات العضو
const ERR_KEYS = ['jnErrName', 'jnErrPhone', 'jnErrGender', 'jnErrEmail', 'jnErrDob', 'jnErrDenom', 'jnErrGov', 'jnErrDist', 'jnErrVillage', 'jnErrYear', 'jnErrDept', 'jnErrSection', 'jnErrJoinYear', 'jnErrSkills', 'jnErrHomeName', 'jnErrHomeDesc', 'jnErrOwner', 'jnErrOwnerPhone', 'jnErrConf', 'jnErrConfPhone', 'jnErrGuard', 'jnErrGuardPhone', 'jnErrRules', 'jnErrPhoto', 'jnErrPhotoSize', 'jnErrPhotoType', 'jnErrBot']
const codeOf = (m, t) => ERR_KEYS.find((k) => t(k) === m) || 'other'
// لما التسجيل يتوقف: نودّي العضو للحقل اللي ناقص، بدل ما الزرار يبان إنه مش شغال
const FIELD_OF = {
  jnErrName: '#j-n', jnErrPhone: '#j-p', jnErrEmail: '#j-e', jnErrDenom: '#j-dn', jnErrGov: '#j-g',
  jnErrDist: '#j-m', jnErrVillage: '#j-v', jnErrYear: '#j-y', jnErrDept: '#j-d', jnErrSection: '#j-s2',
  jnErrJoinYear: '#j-j', jnErrSkills: '#j-sk', jnErrHomeName: '#j-h1', jnErrHomeDesc: '#j-h2',
  jnErrOwner: '#j-ln', jnErrOwnerPhone: '#j-lp', jnErrConf: '#j-cn', jnErrConfPhone: '#j-cp',
  jnErrGuard: '#j-gt', jnErrGuardPhone: '#j-gp',
}
function showWhere(k) {
  setTimeout(() => {
    try {
      const el = (FIELD_OF[k] && document.querySelector(FIELD_OF[k])) || document.querySelector('[role=alert]')
      if (!el) return
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.focus({ preventScroll: true })
    } catch {
      /* ignore */
    }
  }, 60)
}
// تصنيف رسالة الخطأ لكود قصير (من غير أي قيمة من العضو)
const clsOf = (m) => {
  const x = String((m && (m.message || m.error_description || m.details)) || m || '')
  if (/duplicate key|23505/i.test(x)) return 'duplicate'
  if (/row-level security|permission denied|42501/i.test(x)) return 'rls'
  if (/rate|too many/i.test(x)) return 'rate'
  if (/jwt|session|auth|refresh|token/i.test(x)) return 'auth'
  if (/mime|415|413|payload|bucket|storage/i.test(x)) return 'storage'
  if (/fetch|network|load failed|timeout|offline/i.test(x)) return 'network'
  if (/null value|not-null|22|23/i.test(x)) return 'invalid'
  return 'other'
}

// رسالة الخطأ لكل خطوة (فاضية = تمام)
function check(step, f, photo, t) {
  if (step === 0) {
    if (f.n.trim().length < 3 || f.n.trim().split(/\s+/).length < 2) return t('jnErrName')
    if (!PHONE_RE.test(normPhone(f.p))) return t('jnErrPhone')
    if (!f.gn) return t('jnErrGender')
    if (!EMAIL_RE.test(f.e.trim())) return t('jnErrEmail')
    if (!f.b) return t('jnErrDob')
    if (!f.dn) return t('jnErrDenom')
    if (!f.g) return t('jnErrGov')
    if (EGY[f.g]?.length && !f.m) return t('jnErrDist')
    if (f.v.trim().length < 2) return t('jnErrVillage')
  }
  if (step === 1) {
    if (!f.y) return t('jnErrYear')
    if (!f.d) return t('jnErrDept')
    if (!f.s2) return t('jnErrSection')
    const yr = Number(f.j)
    if (!Number.isInteger(yr) || yr < 2015 || yr > 2035) return t('jnErrJoinYear')
    if (f.s.trim().length < 2) return t('jnErrSkills')
  }
  if (step === 2 && !f.nh) {
    if (!f.h1.trim()) return t('jnErrHomeName')
    if (!f.h2.trim()) return t('jnErrHomeDesc')
    if (!f.ln.trim()) return t('jnErrOwner')
    if (!PHONE_RE.test(normPhone(f.lp))) return t('jnErrOwnerPhone')
  }
  if (step === 3) {
    if (f.cn.trim().length < 3) return t('jnErrConf')
    if (!PHONE_RE.test(normPhone(f.cp))) return t('jnErrConfPhone')
    if (!f.gt) return t('jnErrGuard')
    if (!PHONE_RE.test(normPhone(f.gp))) return t('jnErrGuardPhone')
  }
  if (step === 4 && !f.ok) return t('jnErrRules')
  return ''
}

// سبب فشل رفع الصورة → مفتاح الرسالة اللي بتتعرض للعضو
const PHOTO_WHY = { net: 'jnPhotoWhyNet', big: 'jnPhotoWhyBig', type: 'jnPhotoWhyType', denied: 'jnPhotoWhyDenied', other: 'jnPhotoWhyOther' }

// رسالة الخطأ الحقيقية لكل سبب. قبل كده كان كل فشل بيطلع «حدثت مشكلة أثناء التسجيل»
// حتى لو السبب رقم مسجل أو إيميل مستخدم، وده اللي خلّى العضو يفضل يعيد من غير ما يعرف ليه.
function explain(err, t) {
  const code = String(err?.code || '')
  const msg = String(err?.message || err || '')
  const extra = `${msg} ${String(err?.details || '')} ${String(err?.hint || '')}`
  const status = String(err?.statusCode || err?.status || '')

  // التريجر بيرمي P0001 (مش 23505) ورسالته عربي مفهومة: الرقم مسجل كعضو / الإيميل مسجل
  if (code === 'P0001' || /duplicate key:/i.test(msg)) {
    if (/بريد|ايميل|إيميل|email/i.test(msg)) return t('jnErrEmailTaken')
    return t('jnErrPhoneTaken')
  }
  // الفهارس الفريدة (23505): نفصل بالحقل اللي في الرسالة، مش نفترض إنه الرقم
  if (code === '23505') {
    if (/email/i.test(extra)) return t('jnErrEmailTaken')
    if (/phone/i.test(extra)) return t('jnErrPhoneTaken')
    return t('jnErrDup')
  }
  if (code === '42501' || status === '401' || status === '403' || /row-level|permission denied/i.test(msg)) return t('jnErrRls')
  if (code === '23502' || /null value in column|not-null/i.test(msg)) return t('jnErrMissing')
  if (code === '23514' || /check constraint/i.test(msg)) return t('jnErrCheck')
  if (code === '22001' || code === '22003' || /too long for type|out of range/i.test(msg)) return t('jnErrTooLong')
  if (code.startsWith('22') || /invalid input syntax/i.test(msg)) return t('jnErrBadData')
  if (code === '23503' || /foreign key/i.test(msg)) return t('jnErrRef')
  if (status === '429' || code === '429' || /rate limit|too many/i.test(msg)) return t('jnErrRate')
  // الصورة: التخزين بيرفض الصيغة (415) أو الحجم (413)
  if (status === '415' || /invalid_mime_type|mime type .* not supported/i.test(msg)) return t('jnErrPhotoType')
  if (status === '413' || /too large|exceeded the maximum|payload/i.test(msg)) return t('jnErrPhotoSize')
  // الشبكة: الطلب ماوصلش أصلاً أو اتأخر
  if (/fetch|network|load failed|timeout|aborted|offline|connection/i.test(msg)) return t('jnErrNetwork')
  if (/jwt|session|refresh token/i.test(msg)) return t('jnErrSession')
  if (/^5\d\d$/.test(status) || /^50\d$/.test(code)) return t('jnErrServer')
  return t('jnErrGeneric')
}

// صور الآيفون بتيجي HEIC والتخزين بيرفضها (415). بنحوّل أي صورة لـ JPEG في المتصفح قبل الرفع،
// ولو المتصفح نفسه مش قادر يقراها (زي HEIC على كروم) بنقول للعضو بكلام واضح بدل رسالة عامة.
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp']
async function toUploadable(file) {
  if (OK_TYPES.includes(file.type) && file.size <= 1_200_000) return file
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = () => rej(new Error('decode'))
      i.src = url
    })
    const max = 1400
    const scale = Math.min(1, max / Math.max(img.width || max, img.height || max))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round((img.width || max) * scale))
    c.height = Math.max(1, Math.round((img.height || max) * scale))
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85))
    if (!blob) throw new Error('encode')
    return new File([blob], 'photo.jpg', { type: 'image/jpeg' })
  } finally {
    URL.revokeObjectURL(url)
  }
}

// القاعدة بتتكتب بـ <br> في النص الأصلي، بنحولها لسطر جديد
function RuleText({ text }) {
  return text.split('<br>').map((line, i) => (
    <span key={i}>{i > 0 && <br />}{line}</span>
  ))
}

export default function Join({ onNotify, onDone, onRegistered, onBack }) {
  const { t } = useStore()
  const [f, setF] = useState(EMPTY)
  const [step, setStep] = useState(0)
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dup, setDup] = useState(false) // الرقم/الاسم مسجلين قبل كده
  const [photoNote, setPhotoNote] = useState('') // الصورة مش اترفعت والتسجيل كمّل من غيرها
  const [done, setDone] = useState(false)
  const [reachedEnd, setReachedEnd] = useState(false)
  const rulesStart = useRef(0)
  const rulesRef = useRef(null)

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ''), [photo])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setVal = (k, v) => setF((x) => ({ ...x, [k]: v }))

  function next() {
    const msg = check(step, f, photo, t)
    if (msg) {
      const k = codeOf(msg, t)
      diag('join_block', { step, k })
      setError(msg)
      showWhere(k)
      return
    }
    setError('')
    if (step + 1 === LAST) rulesStart.current = Date.now()
    setStep((s) => s + 1)
  }

  function back() {
    setError('')
    setDup(false)
    setStep((s) => Math.max(0, s - 1))
  }

  async function pickPhoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > MAX_PHOTO) return setError(t('jnErrPhotoSize'))
    setError('')
    try {
      setPhoto(await toUploadable(file))
    } catch {
      diag('join_photo_bad', { type: String(file.type || '').slice(0, 40), size: file.size })
      setPhoto(null)
      setError(t('jnErrPhotoType'))
    }
  }

  function checkRulesEnd(el) {
    // هامش ٢٨ بكسل: سفاري على الآيفون بيرجع أرقام كسرية والـbounce بيخلي الوصول صعب
    if (el.scrollHeight <= el.clientHeight + 4 || el.scrollTop + el.clientHeight >= el.scrollHeight - 28) setReachedEnd(true)
  }

  useEffect(() => {
    if (step === LAST && rulesRef.current) checkRulesEnd(rulesRef.current)
  }, [step])

  async function submit(e) {
    e.preventDefault()
    if (step < LAST) return next()
    const msg = check(LAST, f, photo, t)
    if (msg) return setError(msg)

    setBusy(true)
    setError('')
    setDup(false)
    setPhotoNote('')

    // رفع الصورة مسموح بس لجلسة داخلة: بنضمن جلسة (ولو مجهولة) قبل ما نرفع
    try {
      await startMemberSession()
    } catch (e) {
      diag('join_fail', { where: 'session', cls: clsOf(e), status: (e && e.status) || '' })
      setBusy(false)
      return setError(explain(e, t))
    }
    const nh = f.nh
    const row = {
      id: newMemberId(),
      status: 'new',
      agreed: true,
      gender: GENDER_TO_DB[f.gn],
      full_name: triName(f.n),
      phone: normPhone(f.p),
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
      landlord_phone: nh ? null : normPhone(f.lp),
      confessor_name: f.cn.trim(),
      confessor_phone: normPhone(f.cp),
      guardian_type: f.gt,
      guardian_phone: normPhone(f.gp),
      rules_read_secs: Math.max(1, Math.round((Date.now() - rulesStart.current) / 1000)),
    }

    // فحص سريع قبل الحفظ: لو الاسم/الرقم مسجلين قبل كده نوقفه هنا قبل ما نرفع صورة أو نحفظ.
    // استدعاء واحد بس للدالة member_exists (اللي بتستخدم نفس تطبيع الرقم ava_pn بتاع التريجر)،
    // ولو الفحص نفسه فشل (صلاحية/نت) بنكمّل عادي والحفظ هو اللي هيقول السبب الحقيقي.
    try {
      if ((await memberExists(row.phone, row.full_name, row.birth_date)) === true) {
        setBusy(false)
        setDup(true)
        return setError(t('jnErrDup'))
      }
    } catch (e) {
      diag('join_precheck_fail', {
        code: String((e && e.code) || ''),
        status: String((e && (e.status || e.statusCode)) || ''),
        cls: clsOf(e),
      })
    }

    try {
      const res = await registerMember(row, photo)
      diag('join_ok', { photo: res.photo === 'ok' ? 1 : 0, pf: String(res.photoFail || '') })
      // الصورة فشلت: التسجيل كمّل من غيرها، وبنقول للعضو بالسبب الحقيقي بدل ما يفتكر إنه مااتسجلش
      if (res.photo === 'failed') setPhotoNote(t('jnPhotoSkipped', t(PHOTO_WHY[res.photoFail] || 'jnPhotoWhyOther')))
      onRegistered?.({ name: row.full_name, phone: row.phone })
      setDone(true)
      onNotify?.(t('jnReceived'))
    } catch (err) {
      const msg = explain(err, t)
      // لو السبب تكرار (رقم/إيميل/اسم): نعرض زرار «ادخل من تسجيل الدخول» جنب الرسالة
      if (msg === t('jnErrPhoneTaken') || msg === t('jnErrEmailTaken') || msg === t('jnErrDup')) setDup(true)
      // بنسجّل سبب الرفض الحقيقي عشان نعرف الأعضاء بيقفوا فين (الجدول ava_diag)
      diag('join_fail', {
        where: 'insert',
        code: String((err && err.code) || ''),
        status: (err && err.statusCode) || (err && err.status) || '',
        cls: clsOf(err),
        field: /email/i.test(`${(err && err.message) || ''} ${(err && err.details) || ''}`) ? 'email' : 'phone',
        photo: photo ? 1 : 0,
        step: LAST,
      })
      setError(msg)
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
          <h1 className="title" style={{ fontSize: 24 }}>{t('jnReceivedTitle')}</h1>
          <p className="muted" style={{ margin: '10px 0 22px' }}>
            {t('jnReceivedText')}
          </p>
          {photoNote && (
            <p className="small" style={{ margin: '0 0 20px', color: 'var(--gold-text)', lineHeight: 1.9 }} role="status">
              {photoNote}
            </p>
          )}
          <button type="button" className="btn btn-p" onClick={onDone}>{t('home')}</button>
        </div>
      </div>
    )
  }

  const isLast = step === LAST

  return (
    <div className="scroll">
      <Head onBack={step > 0 ? back : onBack} eyebrow={`${t('jnStep')} ${step + 1} ${t('jnOf')} ${STEPS.length} · ${t(STEP_KEYS[step])}`} title={t('jnTitle')} />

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

        {step === 0 && (
          <>
            <Field label={t('jnName')} htmlFor="j-n" hint={t('jnNameHint')}>
              <input id="j-n" className="input" value={f.n} onChange={set('n')} autoComplete="name" />
            </Field>
            <Field label={t('jnPhone')} htmlFor="j-p" hint={t('jn11')}>
              <input id="j-p" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.p} onChange={set('p')} placeholder="01XXXXXXXXX" autoComplete="tel" />
            </Field>
            <Field label={t('jnGender')}>
              <Seg options={[['female', 'بنت'], ['male', 'ولد']]} value={f.gn} onChange={(v) => setVal('gn', v)} />
            </Field>
            <Field label={t('jnEmail')} htmlFor="j-e" hint={t('jnEmailHint')}>
              <input id="j-e" className="input" type="email" dir="ltr" inputMode="email" value={f.e} onChange={set('e')} autoComplete="email" />
            </Field>
            <Field label={t('jnDob')}>
              <DobPicker value={f.b} onChange={(v) => setVal('b', v)} />
            </Field>
            <Field label={t('jnDenom')} htmlFor="j-dn">
              <Sel id="j-dn" value={f.dn} onChange={set('dn')} options={DENOMINATIONS} />
            </Field>
            <Field label={t('jnGov')} htmlFor="j-g">
              <Sel
                id="j-g"
                value={f.g}
                onChange={(e) => setF((x) => ({ ...x, g: e.target.value, m: '' }))}
                options={GOVERNORATES}
                placeholder={t('jnGovPh')}
              />
            </Field>
            <Field label={t('jnDist')} htmlFor="j-m">
              <Sel
                id="j-m"
                value={f.m}
                onChange={set('m')}
                options={EGY[f.g] || []}
                placeholder={EGY[f.g]?.length ? t('jnDistPh') : t('jnGovFirst')}
                disabled={!EGY[f.g]?.length}
              />
            </Field>
            <Field label={t('jnVillage')} htmlFor="j-v">
              <input id="j-v" className="input" maxLength={80} value={f.v} onChange={set('v')} placeholder={t('jnVillagePh')} />
            </Field>
            <Field label={t('jnPhoto')} hint={t('jnPhotoHint')}>
              <div className="row gap12">
                {preview && (
                  <img src={preview} alt="" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--gold)' }} />
                )}
                <label className="btn btn-d btn-sm">
                  {photo ? t('jnPhotoChange') : t('jnPhotoPick')}
                  <input type="file" accept="image/*" hidden onChange={pickPhoto} />
                </label>
              </div>
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <Field label={t('jnYear')} htmlFor="j-y">
              <Sel id="j-y" value={f.y} onChange={set('y')} options={STUDY_YEARS} />
            </Field>
            <Field label={t('jnDept')} htmlFor="j-d">
              <Sel id="j-d" value={f.d} onChange={set('d')} options={DEPARTMENTS} />
            </Field>
            <Field label={t('jnSection')} htmlFor="j-s2">
              <Sel id="j-s2" value={f.s2} onChange={set('s2')} options={SECTIONS} />
            </Field>
            <Field label={t('jnJoinYear')} htmlFor="j-j">
              <input id="j-j" className="input" type="number" inputMode="numeric" min={2015} max={2035} value={f.j} onChange={set('j')} placeholder="2026" />
            </Field>
            <Field label={t('jnServed')}>
              <Seg options={[['لا', 'لا'], ['نعم', 'نعم']]} value={f.x} onChange={(v) => setVal('x', v)} />
            </Field>
            <Field label={t('jnSkills')} htmlFor="j-sk" hint={t('jnSkillsHint')}>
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
              <span>{t('jnNoHome')}</span>
            </label>
            {!f.nh && (
              <>
                <Field label={t('jnHomeName')} htmlFor="j-h1">
                  <input id="j-h1" className="input" maxLength={80} value={f.h1} onChange={set('h1')} placeholder={t('jnHomeName')} />
                </Field>
                <Field label={t('jnHomeDesc')} htmlFor="j-h2">
                  <input id="j-h2" className="input" maxLength={200} value={f.h2} onChange={set('h2')} placeholder={t('jnHomeDescPh')} />
                </Field>
                <Field label={t('jnOwner')} htmlFor="j-ln">
                  <input id="j-ln" className="input" maxLength={80} value={f.ln} onChange={set('ln')} />
                </Field>
                <Field label={t('jnOwnerPhone')} htmlFor="j-lp" hint={t('jn11')}>
                  <input id="j-lp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.lp} onChange={set('lp')} placeholder="01XXXXXXXXX" />
                </Field>
              </>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <Field label={t('jnConf')} htmlFor="j-cn">
              <input id="j-cn" className="input" maxLength={80} value={f.cn} onChange={set('cn')} placeholder={t('jnConfPh')} />
            </Field>
            <Field label={t('jnConfPhone')} htmlFor="j-cp" hint={t('jn11')}>
              <input id="j-cp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.cp} onChange={set('cp')} placeholder="01XXXXXXXXX" />
            </Field>
            <Field label={t('jnGuard')} htmlFor="j-gt">
              <Sel id="j-gt" value={f.gt} onChange={set('gt')} options={GUARDIANS} />
            </Field>
            <Field label={t('jnGuardPhone')} htmlFor="j-gp" hint={t('jn11')}>
              <input id="j-gp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.gp} onChange={set('gp')} placeholder="01XXXXXXXXX" />
            </Field>
          </>
        )}

        {step === LAST && (
          <>
            <p className="muted" style={{ margin: 0 }}>{t('jnRulesIntro')}</p>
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
              <p className="small" style={{ margin: 0, fontWeight: 700 }}>{t('jnRulesScroll')}</p>
            )}
            <p className="small muted" style={{ margin: 0 }}>
              {t('jnRulesCommit')}
            </p>
            <label className="card row gap12" style={{ padding: 14, cursor: reachedEnd ? 'pointer' : 'not-allowed', opacity: reachedEnd ? 1 : 0.6 }}>
              <input
                type="checkbox"
                checked={f.ok}
                disabled={!reachedEnd}
                onChange={(e) => setVal('ok', e.target.checked)}
                style={{ accentColor: 'var(--gold)', width: 20, height: 20 }}
              />
              <span>{t('jnRulesAgree')}</span>
            </label>
          </>
        )}

        {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0, lineHeight: 1.9 }} role="alert">{error}</p>}

        <div className="row gap12">
          {step > 0 && (
            <button type="button" className="btn btn-d" onClick={back} style={{ flex: 1 }}>{t('back')}</button>
          )}
          <button className="btn btn-p" type="submit" disabled={busy} style={{ flex: 2 }}>
            {isLast ? (busy ? t('jnBusy') : t('jnSubmit')) : t('jnNext')}
          </button>
        </div>

        {dup && (
          <button type="button" className="btn btn-p" onClick={onBack}>{t('haveAccount')}</button>
        )}

        {!isConfigured && (
          <p className="small muted" style={{ margin: 0, textAlign: 'center' }}>{t('jnDemo')}</p>
        )}
      </form>
    </div>
  )
}
