import { useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { useMe, saveMember, uploadMemberPhoto, linkMyMember, GENDER_TO_DB, GENDER_FROM_DB } from '../lib/member.js'
import { EGY } from '../lib/egy.js'
import { Avatar, Icon, Skeleton } from '../components/ui.jsx'
import { Head } from './Main.jsx'
import {
  DobPicker, Field, Sel, Seg, STUDY_YEARS, DEPARTMENTS, SECTIONS, DENOMINATIONS,
  GUARDIANS, GOVERNORATES, PHONE_RE, EMAIL_RE, MAX_PHOTO,
} from '../components/MemberInputs.jsx'

function fromRow(r) {
  return {
    full_name: r.full_name || '',
    phone: r.phone || '',
    email: r.email || '',
    gender: GENDER_FROM_DB[r.gender] || '',
    birth_date: r.birth_date || '',
    denomination: r.denomination || '',
    governorate: r.governorate || '',
    district: r.district || '',
    village: r.village || '',
    year: r.year || '',
    department: r.department || '',
    section: r.section || '',
    joined_year: r.joined_year ? String(r.joined_year) : '',
    prev_service: r.prev_service ? 'نعم' : 'لا',
    skills: r.skills || '',
    housing_name: r.housing_name || '',
    housing_desc: r.housing_desc || '',
    landlord_name: r.landlord_name || '',
    landlord_phone: r.landlord_phone || '',
    confessor_name: r.confessor_name || '',
    confessor_phone: r.confessor_phone || '',
    guardian_type: r.guardian_type || '',
    guardian_phone: r.guardian_phone || '',
  }
}

// بنحول الفورم لأعمدة الجدول، ونتحقق من القيم الأساسية قبل الحفظ
function toPatch(f) {
  if (f.full_name.trim().length < 3) return { error: 'اكتب الاسم بالكامل' }
  if (!PHONE_RE.test(f.phone)) return { error: 'رقم الهاتف لازم يكون ١١ رقم ويبدأ بـ 01' }
  if (!EMAIL_RE.test(f.email.trim())) return { error: 'اكتب إيميل صح' }
  if (!f.governorate) return { error: 'اختار المحافظة' }
  if (!PHONE_RE.test(f.confessor_phone)) return { error: 'رقم أب الاعتراف لازم يكون ١١ رقم' }
  if (!PHONE_RE.test(f.guardian_phone)) return { error: 'رقم ولي الأمر لازم يكون ١١ رقم' }
  if (f.housing_name && f.housing_name !== 'لا يوجد سكن' && f.landlord_phone && !PHONE_RE.test(f.landlord_phone)) {
    return { error: 'رقم صاحب السكن لازم يكون ١١ رقم' }
  }
  const year = Number(f.joined_year)
  return {
    patch: {
      full_name: f.full_name.trim(),
      phone: f.phone,
      email: f.email.trim(),
      gender: GENDER_TO_DB[f.gender] || null,
      birth_date: f.birth_date || null,
      denomination: f.denomination || null,
      governorate: f.governorate,
      district: f.district || null,
      village: f.village.trim() || null,
      year: f.year || null,
      department: f.department || null,
      section: f.section || null,
      joined_year: year ? year : null,
      prev_service: f.prev_service === 'نعم',
      skills: f.skills.trim() || null,
      housing_name: f.housing_name.trim() || null,
      housing_desc: f.housing_desc.trim() || null,
      landlord_name: f.landlord_name.trim() || null,
      landlord_phone: f.landlord_phone || null,
      confessor_name: f.confessor_name.trim() || null,
      confessor_phone: f.confessor_phone,
      guardian_type: f.guardian_type || null,
      guardian_phone: f.guardian_phone,
    },
  }
}

function explain(err) {
  const m = String(err?.message || err || '')
  if (/row-level|policy|permission/i.test(m)) return 'التعديل مش متفعّل على قاعدة البيانات لسه. كلم أمين الأسرة.'
  return 'حصلت مشكلة وإحنا بنحفظ. جرب تاني.'
}

function LinkCard({ onNotify, reload }) {
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function link(e) {
    e.preventDefault()
    if (!PHONE_RE.test(phone)) return setError('رقم الهاتف لازم يكون ١١ رقم ويبدأ بـ 01')
    setBusy(true)
    setError('')
    try {
      await linkMyMember(phone)
      onNotify?.('تم ربط حسابك بعضويتك')
      reload()
    } catch {
      setError('الرقم ده مش مسجل في الأسرة. اتأكد منه، أو كلم أمين الأسرة.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack gap16" onSubmit={link} noValidate>
      <div className="card reveal" style={{ padding: 18 }}>
        <p className="h3" style={{ margin: '0 0 6px' }}>عضويتك مش مربوطة بحسابك</p>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
          اكتب رقم الموبايل اللي سجلت بيه في الأسرة، وهنربط حسابك ببياناتك.
        </p>
      </div>
      <Field label="رقم الموبايل" htmlFor="pf-phone">
        <input id="pf-phone" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" />
      </Field>
      {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0 }} role="alert">{error}</p>}
      <button className="btn btn-p" type="submit" disabled={busy}>ربط الحساب</button>
    </form>
  )
}

function Editor({ me, photo, reload, onNotify }) {
  const [f, setF] = useState(() => fromRow(me))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setVal = (k, v) => setF((x) => ({ ...x, [k]: v }))

  async function save(e) {
    e.preventDefault()
    const { patch, error: vErr } = toPatch(f)
    if (vErr) return setError(vErr)
    setBusy(true)
    setError('')
    try {
      await saveMember(me.id, patch)
      onNotify?.('اتحفظت بياناتك')
      reload()
    } catch (err) {
      setError(explain(err))
    } finally {
      setBusy(false)
    }
  }

  async function changePhoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > MAX_PHOTO) return setError('الصورة أكبر من ٥ ميجا، اختار صورة أصغر')
    setBusy(true)
    setError('')
    try {
      await uploadMemberPhoto(me.id, file)
      onNotify?.('اتغيرت صورتك')
      reload()
    } catch (err) {
      setError(explain(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack gap16" onSubmit={save} noValidate>
      <section className="card row gap12 reveal" style={{ padding: 16 }}>
        <Avatar src={photo} name={f.full_name} size={84} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="h3" style={{ margin: 0 }}>{f.full_name || '—'}</p>
          <p className="small muted" style={{ margin: '4px 0 10px' }}>
            {[f.year, f.department].filter(Boolean).join(' · ')}
          </p>
          <label className="btn btn-d btn-sm">
            <Icon name="image" size="sm" /> تغيير الصورة
            <input type="file" accept="image/*" hidden onChange={changePhoto} disabled={busy} />
          </label>
        </div>
      </section>

      <p className="small muted" style={{ margin: 0 }}>
        تقدر تعدّل بياناتك في أي وقت. الحالة والتخرج بيتحددوا من الأمين.
      </p>

      <Field label="الاسم بالكامل" htmlFor="pf-name">
        <input id="pf-name" className="input" value={f.full_name} onChange={set('full_name')} />
      </Field>
      <Field label="رقم الهاتف" htmlFor="pf-p">
        <input id="pf-p" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.phone} onChange={set('phone')} />
      </Field>
      <Field label="الإيميل" htmlFor="pf-e">
        <input id="pf-e" className="input" type="email" dir="ltr" value={f.email} onChange={set('email')} />
      </Field>
      <Field label="النوع">
        <Seg options={[['female', 'بنت'], ['male', 'ولد']]} value={f.gender} onChange={(v) => setVal('gender', v)} />
      </Field>
      <Field label="تاريخ الميلاد">
        <DobPicker value={f.birth_date} onChange={(v) => setVal('birth_date', v)} />
      </Field>
      <Field label="الطائفة" htmlFor="pf-dn">
        <Sel id="pf-dn" value={f.denomination} onChange={set('denomination')} options={DENOMINATIONS} />
      </Field>

      <Field label="المحافظة" htmlFor="pf-g">
        <Sel
          id="pf-g"
          value={f.governorate}
          onChange={(e) => setF((x) => ({ ...x, governorate: e.target.value, district: '' }))}
          options={GOVERNORATES}
          placeholder="اختار المحافظة"
        />
      </Field>
      <Field label="المركز / الحي" htmlFor="pf-m">
        <Sel
          id="pf-m"
          value={f.district}
          onChange={set('district')}
          options={EGY[f.governorate] || []}
          placeholder={EGY[f.governorate]?.length ? 'اختار المركز / الحي' : 'اختار المحافظة الأول'}
          disabled={!EGY[f.governorate]?.length}
        />
      </Field>
      <Field label="القرية / المنطقة" htmlFor="pf-v">
        <input id="pf-v" className="input" maxLength={80} value={f.village} onChange={set('village')} />
      </Field>

      <Field label="الفرقة" htmlFor="pf-y">
        <Sel id="pf-y" value={f.year} onChange={set('year')} options={STUDY_YEARS} />
      </Field>
      <Field label="القسم" htmlFor="pf-d">
        <Sel id="pf-d" value={f.department} onChange={set('department')} options={DEPARTMENTS} />
      </Field>
      <Field label="الشعبة" htmlFor="pf-s">
        <Sel id="pf-s" value={f.section} onChange={set('section')} options={SECTIONS} />
      </Field>
      <Field label="سنة الانضمام للأسرة" htmlFor="pf-j">
        <input id="pf-j" className="input" type="number" inputMode="numeric" min={2015} max={2035} value={f.joined_year} onChange={set('joined_year')} />
      </Field>
      <Field label="شاركت قبل كده في خدمة أو لجنة؟">
        <Seg options={[['لا', 'لا'], ['نعم', 'نعم']]} value={f.prev_service} onChange={(v) => setVal('prev_service', v)} />
      </Field>
      <Field label="المهارات أو المواهب" htmlFor="pf-sk">
        <input id="pf-sk" className="input" value={f.skills} onChange={set('skills')} />
      </Field>

      <Field label="اسم السكن" htmlFor="pf-h1">
        <input id="pf-h1" className="input" maxLength={80} value={f.housing_name} onChange={set('housing_name')} />
      </Field>
      <Field label="وصف السكن" htmlFor="pf-h2">
        <input id="pf-h2" className="input" maxLength={200} value={f.housing_desc} onChange={set('housing_desc')} />
      </Field>
      <Field label="اسم صاحب السكن" htmlFor="pf-ln">
        <input id="pf-ln" className="input" maxLength={80} value={f.landlord_name} onChange={set('landlord_name')} />
      </Field>
      <Field label="رقم صاحب السكن" htmlFor="pf-lp">
        <input id="pf-lp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.landlord_phone} onChange={set('landlord_phone')} />
      </Field>

      <Field label="اسم أب الاعتراف" htmlFor="pf-cn">
        <input id="pf-cn" className="input" maxLength={80} value={f.confessor_name} onChange={set('confessor_name')} />
      </Field>
      <Field label="رقم أب الاعتراف" htmlFor="pf-cp">
        <input id="pf-cp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.confessor_phone} onChange={set('confessor_phone')} />
      </Field>
      <Field label="مين نتواصل معاه في الطوارئ؟" htmlFor="pf-gt">
        <Sel id="pf-gt" value={f.guardian_type} onChange={set('guardian_type')} options={GUARDIANS} />
      </Field>
      <Field label="رقم ولي الأمر" htmlFor="pf-gp">
        <input id="pf-gp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.guardian_phone} onChange={set('guardian_phone')} />
      </Field>

      {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0 }} role="alert">{error}</p>}
      <button className="btn btn-p" type="submit" disabled={busy}>{busy ? 'بنحفظ...' : 'حفظ التعديلات'}</button>
    </form>
  )
}

export default function Profile({ onBack, onNotify }) {
  const { isConfigured } = useStore()
  const { loading, me, photo, reload } = useMe()

  if (!isConfigured) {
    return (
      <div className="scroll">
        <Head onBack={onBack} eyebrow="بياناتي" title="بياناتي" />
        <p className="muted">بياناتك هتظهر لما التطبيق يتربط بقاعدة البيانات.</p>
      </div>
    )
  }

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow="بياناتي" title="بياناتي" />
      {loading && <Skeleton rows={3} />}
      {!loading && !me && <LinkCard onNotify={onNotify} reload={reload} />}
      {!loading && me && <Editor key={me.id} me={me} photo={photo} reload={reload} onNotify={onNotify} />}
    </div>
  )
}
