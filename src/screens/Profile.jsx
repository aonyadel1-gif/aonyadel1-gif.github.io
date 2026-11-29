import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { useMe, saveMember, uploadMemberPhoto, linkMyMemberChecked, GENDER_TO_DB, GENDER_FROM_DB } from '../lib/member.js'
import { supabase } from '../lib/supabase.js'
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
function toPatch(f, t) {
  if (f.full_name.trim().length < 3) return { error: t('jnErrName') }
  if (!PHONE_RE.test(f.phone)) return { error: t('jnErrPhone') }
  if (!EMAIL_RE.test(f.email.trim())) return { error: t('jnErrEmail') }
  if (!f.governorate) return { error: t('jnErrGov') }
  if (!PHONE_RE.test(f.confessor_phone)) return { error: t('jnErrConfPhone') }
  if (!PHONE_RE.test(f.guardian_phone)) return { error: t('jnErrGuardPhone') }
  if (f.housing_name && f.housing_name !== 'لا يوجد سكن' && f.landlord_phone && !PHONE_RE.test(f.landlord_phone)) {
    return { error: t('jnErrOwnerPhone') }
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

function explain(err, t) {
  const m = String(err?.message || err || '')
  if (/row-level|policy|permission/i.test(m)) return t('pfErrRls')
  return t('pfErrGeneric')
}

function LinkCard({ onNotify, reload }) {
  const { t } = useStore()
  const [phone, setPhone] = useState('')
  const [fullName, setFullName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function link(e) {
    e.preventDefault()
    if (fullName.trim().split(/\s+/).length < 2) return setError(t('jnErrName'))
    if (!PHONE_RE.test(phone)) return setError(t('jnErrPhone'))
    setBusy(true)
    setError('')
    try {
      await linkMyMemberChecked(phone, fullName.trim())
      onNotify?.(t('pfLinked'))
      reload()
    } catch (err) {
      const m = String(err?.message || '')
      // رسائل السيرفر بالعربي: نعرض السبب الحقيقي (مربوطة بحساب تاني / الاسم أو الرقم غلط)
      setError(/متربط/.test(m) ? m : t('pfLinkNotFound'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack gap16" onSubmit={link} noValidate>
      <div className="card reveal" style={{ padding: 18 }}>
        <p className="h3" style={{ margin: '0 0 6px' }}>{t('pfLinkTitle')}</p>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.8 }}>
          {t('pfLinkText')}
        </p>
      </div>
      <Field label={t('jnName')} htmlFor="pf-name">
        <input id="pf-name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </Field>
      <Field label={t('pfMobile')} htmlFor="pf-phone">
        <input id="pf-phone" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" />
      </Field>
      {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0 }} role="alert">{error}</p>}
      <button className="btn btn-p" type="submit" disabled={busy}>{t('pfLinkBtn')}</button>
    </form>
  )
}

// الحقول المطلوبة = نفس حقول فورم التسجيل. بترجع قائمة بأسماء الحقول الناقصة (فاضية = كله تمام)
export function missingRequired(r, hasPhoto) {
  const m = []
  const txt = (v, n = 1) => String(v || '').trim().length >= n
  const phone = (v) => PHONE_RE.test(String(v || ''))
  if (!txt(r.full_name, 3) || String(r.full_name).trim().split(/\s+/).length < 2) m.push('jnName')
  if (!phone(r.phone)) m.push('jnPhone')
  if (!r.gender) m.push('jnGender')
  if (!EMAIL_RE.test(String(r.email || '').trim())) m.push('jnEmail')
  if (!r.birth_date) m.push('jnDob')
  if (!r.denomination) m.push('jnDenom')
  if (!r.governorate) m.push('jnGov')
  if (r.governorate && EGY[r.governorate]?.length && !r.district) m.push('jnDist')
  if (!txt(r.village, 2)) m.push('jnVillage')
  if (!hasPhoto) m.push('jnPhoto')
  if (!r.year) m.push('jnYear')
  if (!r.department) m.push('jnDept')
  if (!r.section) m.push('jnSection')
  const jy = Number(r.joined_year)
  if (!Number.isInteger(jy) || jy < 2015 || jy > 2035) m.push('jnJoinYear')
  if (!txt(r.skills, 2)) m.push('jnSkills')
  if (r.housing_name !== 'لا يوجد سكن') {
    if (!txt(r.housing_name)) m.push('jnHomeName')
    if (!txt(r.housing_desc)) m.push('jnHomeDesc')
    if (!txt(r.landlord_name)) m.push('jnOwner')
    if (!phone(r.landlord_phone)) m.push('jnOwnerPhone')
  }
  if (!txt(r.confessor_name, 3)) m.push('jnConf')
  if (!phone(r.confessor_phone)) m.push('jnConfPhone')
  if (!r.guardian_type) m.push('jnGuard')
  if (!phone(r.guardian_phone)) m.push('jnGuardPhone')
  return m
}

export function Editor({ me, photo, reload, onNotify, strict = false }) {
  const { t } = useStore()
  const [f, setF] = useState(() => fromRow(me))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setVal = (k, v) => setF((x) => ({ ...x, [k]: v }))

  async function save(e) {
    e.preventDefault()
    const { patch, error: vErr } = toPatch(f, t)
    if (vErr) return setError(vErr)
    if (strict) {
      const miss = missingRequired({ ...patch }, !!me.photo_path)
      if (miss.length) return setError(t('أكمل الحقول الناقصة') + ': ' + miss.map((k) => t(k)).join('، '))
    }
    setBusy(true)
    setError('')
    try {
      await saveMember(me.id, patch)
      onNotify?.(t('pfSaved'))
      reload()
    } catch (err) {
      setError(explain(err, t))
    } finally {
      setBusy(false)
    }
  }

  async function changePhoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > MAX_PHOTO) return setError(t('jnErrPhotoSize'))
    setBusy(true)
    setError('')
    try {
      await uploadMemberPhoto(me.id, file)
      onNotify?.(t('pfPhotoChanged'))
      reload()
    } catch (err) {
      setError(explain(err, t))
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
            <Icon name="image" size="sm" /> {t('pfChangePhoto')}
            <input type="file" accept="image/*" hidden onChange={changePhoto} disabled={busy} />
          </label>
        </div>
      </section>

      <p className="small muted" style={{ margin: 0 }}>
        {t('pfHint')}
      </p>

      <Field label={t('jnName')} htmlFor="pf-name">
        <input id="pf-name" className="input" value={f.full_name} onChange={set('full_name')} />
      </Field>
      <Field label={t('jnPhone')} htmlFor="pf-p">
        <input id="pf-p" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.phone} onChange={set('phone')} />
      </Field>
      <Field label={t('jnEmail')} htmlFor="pf-e">
        <input id="pf-e" className="input" type="email" dir="ltr" value={f.email} onChange={set('email')} />
      </Field>
      <Field label={t('jnGender')}>
        <Seg options={[['female', 'بنت'], ['male', 'ولد']]} value={f.gender} onChange={(v) => setVal('gender', v)} />
      </Field>
      <Field label={t('jnDob')}>
        <DobPicker value={f.birth_date} onChange={(v) => setVal('birth_date', v)} />
      </Field>
      <Field label={t('jnDenom')} htmlFor="pf-dn">
        <Sel id="pf-dn" value={f.denomination} onChange={set('denomination')} options={DENOMINATIONS} />
      </Field>

      <Field label={t('jnGov')} htmlFor="pf-g">
        <Sel
          id="pf-g"
          value={f.governorate}
          onChange={(e) => setF((x) => ({ ...x, governorate: e.target.value, district: '' }))}
          options={GOVERNORATES}
          placeholder={t('jnGovPh')}
        />
      </Field>
      <Field label={t('jnDist')} htmlFor="pf-m">
        <Sel
          id="pf-m"
          value={f.district}
          onChange={set('district')}
          options={EGY[f.governorate] || []}
          placeholder={EGY[f.governorate]?.length ? t('jnDistPh') : t('jnGovFirst')}
          disabled={!EGY[f.governorate]?.length}
        />
      </Field>
      <Field label={t('jnVillage')} htmlFor="pf-v">
        <input id="pf-v" className="input" maxLength={80} value={f.village} onChange={set('village')} />
      </Field>

      <Field label={t('jnYear')} htmlFor="pf-y">
        <Sel id="pf-y" value={f.year} onChange={set('year')} options={STUDY_YEARS} />
      </Field>
      <Field label={t('jnDept')} htmlFor="pf-d">
        <Sel id="pf-d" value={f.department} onChange={set('department')} options={DEPARTMENTS} />
      </Field>
      <Field label={t('jnSection')} htmlFor="pf-s">
        <Sel id="pf-s" value={f.section} onChange={set('section')} options={SECTIONS} />
      </Field>
      <Field label={t('jnJoinYear')} htmlFor="pf-j">
        <input id="pf-j" className="input" type="number" inputMode="numeric" min={2015} max={2035} value={f.joined_year} onChange={set('joined_year')} />
      </Field>
      <Field label={t('jnServed')}>
        <Seg options={[['لا', 'لا'], ['نعم', 'نعم']]} value={f.prev_service} onChange={(v) => setVal('prev_service', v)} />
      </Field>
      <Field label={t('jnSkills')} htmlFor="pf-sk">
        <input id="pf-sk" className="input" value={f.skills} onChange={set('skills')} />
      </Field>

      <Field label={t('jnHomeName')} htmlFor="pf-h1">
        <input id="pf-h1" className="input" maxLength={80} value={f.housing_name} onChange={set('housing_name')} />
      </Field>
      <Field label={t('jnHomeDesc')} htmlFor="pf-h2">
        <input id="pf-h2" className="input" maxLength={200} value={f.housing_desc} onChange={set('housing_desc')} />
      </Field>
      <Field label={t('jnOwner')} htmlFor="pf-ln">
        <input id="pf-ln" className="input" maxLength={80} value={f.landlord_name} onChange={set('landlord_name')} />
      </Field>
      <Field label={t('jnOwnerPhone')} htmlFor="pf-lp">
        <input id="pf-lp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.landlord_phone} onChange={set('landlord_phone')} />
      </Field>

      <Field label={t('jnConf')} htmlFor="pf-cn">
        <input id="pf-cn" className="input" maxLength={80} value={f.confessor_name} onChange={set('confessor_name')} />
      </Field>
      <Field label={t('jnConfPhone')} htmlFor="pf-cp">
        <input id="pf-cp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.confessor_phone} onChange={set('confessor_phone')} />
      </Field>
      <Field label={t('jnGuard')} htmlFor="pf-gt">
        <Sel id="pf-gt" value={f.guardian_type} onChange={set('guardian_type')} options={GUARDIANS} />
      </Field>
      <Field label={t('jnGuardPhone')} htmlFor="pf-gp">
        <input id="pf-gp" className="input" type="tel" inputMode="numeric" maxLength={11} dir="ltr" value={f.guardian_phone} onChange={set('guardian_phone')} />
      </Field>

      {error && <p className="hint" style={{ color: 'var(--danger)', margin: 0 }} role="alert">{error}</p>}
      <button className="btn btn-p" type="submit" disabled={busy}>{busy ? t('pfSaving') : t('pfSave')}</button>
    </form>
  )
}

export default function Profile({ onBack, onNotify }) {
  const { t, isConfigured, isAdmin } = useStore()
  const { loading, me, photo, reload } = useMe()
  const [making, setMaking] = useState(false)
  // الأمين/الخادم: لو ملوش صفحة بيانات، بتتكوّن له من بيانات تسجيله (الاسم والموبايل والإيميل) ويكمّل الباقي
  useEffect(() => {
    if (!isAdmin || loading || me || making || !supabase) return
    setMaking(true)
    supabase.rpc('staff_ensure_profile').then(() => { setMaking(false); reload() }).catch(() => setMaking(false))
  }, [isAdmin, loading, me]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!isConfigured) {
    return (
      <div className="scroll">
        <Head onBack={onBack} eyebrow={t('pfTitle')} title={t('pfTitle')} />
        <p className="muted">{t('pfNeedConfig')}</p>
      </div>
    )
  }

  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow={t('pfTitle')} title={t('pfTitle')} />
      {(loading || making) && <Skeleton rows={3} />}
      {!loading && !making && !me && !isAdmin && <LinkCard onNotify={onNotify} reload={reload} />}
      {!loading && me && <Editor key={me.id} me={me} photo={photo} reload={reload} onNotify={onNotify} />}
    </div>
  )
}
