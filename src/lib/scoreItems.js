import { membersByEmail } from './memberData.js'
// بنود «أشطر خادم»: كل بند ليه اسم ووزن ومصدر (تلقائي من الداتا أو يدوي) ومفتاح تشغيل.
// البنود بتتحفظ في site_settings (مفتاح score_items) والنقاط اليدوية في score_manual،
// فمفيش أي تغيير في الجداول. الحساب كله على الجهاز لكل شهر لوحده.
import { memberRows, cairoToday } from './attendance.js'

export const SRCS = [
  ['fu', 'الافتقاد (مخدومينه)'],
  ['att', 'حضور مخدومينه في الاجتماعات'],
  ['self', 'حضوره هو في الاجتماعات'],
  ['task', 'التزامه بالتاسكات'],
  ['train', 'التدريب'],
  ['manual', 'يدوي — الأمين يدّي نقاط'],
]

export const DEFAULT_ITEMS = [
  { id: 'fu', name: 'الافتقاد', src: 'fu', weight: 40, on: true },
  { id: 'att', name: 'حضور المخدومين', src: 'att', weight: 40, on: true },
  { id: 'task', name: 'التاسكات', src: 'task', weight: 20, on: true },
  { id: 'train', name: 'التدريب', src: 'train', weight: 20, on: false },
]

export const ITEMS_KEY = 'score_items'
export const MANUAL_KEY = 'score_manual'

const lower = (s) => String(s || '').toLowerCase()
const rnd = (n) => Math.round(Number(n) || 0)

export const monthOf = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 7)
  return d.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }).slice(0, 7)
}

export function normItem(x, i = 0) {
  const src = SRCS.some((s) => s[0] === x?.src) ? x.src : 'manual'
  return {
    id: String(x?.id || 'it' + i + '-' + Math.random().toString(36).slice(2, 6)),
    name: String(x?.name || 'بند'),
    src,
    weight: Math.max(0, Math.min(100, Number(x?.weight) || 0)),
    on: !(x?.on === false || String(x?.on) === '0'),
  }
}

export function readItems(S) {
  try {
    const v = S?.[ITEMS_KEY]
    const a = typeof v === 'string' ? JSON.parse(v) : v
    if (Array.isArray(a) && a.length) return a.map(normItem)
  } catch {
    /* بنرجع الافتراضي */
  }
  return DEFAULT_ITEMS.map(normItem)
}

export function readManual(S) {
  try {
    const v = S?.[MANUAL_KEY]
    const o = typeof v === 'string' ? JSON.parse(v) : v
    if (o && typeof o === 'object') return o
  } catch {
    /* مفيش نقاط يدوية */
  }
  return {}
}

export const monthLabel = (m) => {
  const d = new Date(String(m) + '-01T12:00:00')
  return Number.isNaN(d.getTime()) ? String(m) : d.toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' })
}

// شهور النقاط: الشهر الحالي، وبعده كل شهور 2027 و2028 (كاملة)
export function monthList() {
  const out = [cairoToday().slice(0, 7)]
  for (let y = 2027; y <= 2028; y++) {
    for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0'))
  }
  return out
}

// حضور كل عضو في الشهر المختار: { memberId: { pres, total } }
function monthByMember(ad, members, month) {
  const o = {}
  if (!ad) return o
  members.forEach((m) => {
    let pres = 0
    let total = 0
    memberRows(ad.events, ad.cfg, ad.att, m.id).forEach((r) => {
      if (String(r.event_date || '').slice(0, 7) !== month) return
      if (!r.status || r.status === 'excused') return
      total++
      if (r.status === 'present') pres++
    })
    o[m.id] = { pres, total }
  })
  return o
}

// الحساب: بيرجع صف لكل خادم فيه نسبة كل مصدر ومساهمة كل بند في النقاط
export function scoreItems({
  items = DEFAULT_ITEMS,
  manual = {},
  month = cairoToday().slice(0, 7),
  members = [],
  st = {},
  notes = [],
  ad = null,
  staff = [],
  tasks = [],
  trainItems = [],
  subs = [],
  train = [],
  avail = { task: false, train: false },
}) {
  const att = monthByMember(ad, members, month)
  const notesIn = {}
  notes.forEach((n) => {
    if (monthOf(n.created_at) !== month) return
    notesIn[n.member_id] = (notesIn[n.member_id] || 0) + 1
  })
  const mine = {}
  members.forEach((m) => {
    const e = lower(st[m.id]?.assigned_email)
    if (!e) return
    ;(mine[e] = mine[e] || []).push(m)
  })
  const byEmail = {}
  membersByEmail(members).forEach((m, e) => { byEmail[e] = m })
  const taskSet = new Set(tasks.filter((t) => monthOf(t.deadline) === month).map((t) => String(t.id)))
  const trainSet = new Set(trainItems.filter((it) => monthOf(it.due_at || it.opens_at) === month).map((it) => String(it.id)))
  const taskDue = taskSet.size
  const trainDue = trainSet.size
  const taskDone = {}
  subs.forEach((s) => {
    if (monthOf(s.at) !== month) return
    if (s.ref && taskSet.size && !taskSet.has(String(s.ref))) return
    const e = lower(s.email)
    if (e) taskDone[e] = (taskDone[e] || 0) + 1
  })
  const trainDone = {}
  train.forEach((s) => {
    if (monthOf(s.at) !== month) return
    if (s.ref && trainSet.size && !trainSet.has(String(s.ref))) return
    const e = lower(s.email)
    if (e) trainDone[e] = (trainDone[e] || 0) + 1
  })
  const man = manual?.[month] || {}

  const on = (items || []).filter((i) => i.on && Number(i.weight) > 0)
  const nm = {}
  staff.forEach((p) => {
    nm[lower(p.email)] = p.name
  })

  const rowFor = (email) => {
    const list = mine[email] || []
    let pres = 0
    let total = 0
    let contacted = 0
    list.forEach((m) => {
      if (notesIn[m.id]) contacted++
      const a = att[m.id] || { pres: 0, total: 0 }
      pres += a.pres
      total += a.total
    })
    const own = byEmail[email] ? att[byEmail[email].id] || { pres: 0, total: 0 } : { pres: 0, total: 0 }
    const src = {
      fu: list.length ? rnd((100 * contacted) / list.length) : null,
      att: total ? rnd((100 * pres) / total) : null,
      self: own.total ? rnd((100 * own.pres) / own.total) : null,
      task: avail.task && taskDue ? Math.min(100, rnd((100 * (taskDone[email] || 0)) / taskDue)) : null,
      train: avail.train && trainDue ? Math.min(100, rnd((100 * (trainDone[email] || 0)) / trainDue)) : null,
    }
    const parts = on.map((it) => {
      let pct = null
      let why = ''
      if (it.src === 'manual') {
        const v = Number(man?.[it.id]?.[email])
        pct = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0
      } else {
        pct = src[it.src]
        if (pct == null) {
          why =
            it.src === 'task' || it.src === 'train'
              ? avail[it.src]
                ? 'مفيش حاجة مستحقة الشهر ده'
                : 'مش متاح (محتاج صلاحية قراءة)'
              : 'مفيش داتا الشهر ده'
        }
      }
      return { id: it.id, name: it.name, src: it.src, weight: Number(it.weight) || 0, pct, pts: pct == null ? 0 : rnd((pct * Number(it.weight)) / 100), why }
    })
    const counted = parts.filter((p) => p.pct != null)
    const wsum = counted.reduce((s, p) => s + p.weight, 0)
    const psum = counted.reduce((s, p) => s + p.pts, 0)
    return {
      email,
      name: nm[email] || email,
      members: list.length,
      contacted,
      pres,
      total,
      src,
      parts,
      score: wsum ? rnd((100 * psum) / wsum) : 0,
      bare: list.length === 0,
    }
  }

  const emails = Object.keys(mine)
  staff.forEach((p) => {
    const e = lower(p.email)
    if (e && !mine[e]) emails.push(e)
  })
  const rows = emails.map(rowFor)
  rows.sort((a, b) => Number(a.bare) - Number(b.bare) || b.score - a.score || (b.src.fu || 0) - (a.src.fu || 0) || String(a.name).localeCompare(String(b.name), 'ar'))
  return { rows, items: on, taskDue, trainDue, avail, month }
}

// تحميل كل اللي الحساب محتاجه مرة واحدة (ومحاولة قراءة التسليمات لو الصلاحية مفتوحة)
export async function loadScoreData(supabase) {
  const [mm, fs, nn, a, b, tk, ti] = await Promise.all([
    supabase.from('members').select('id,full_name,year,email').limit(2000),
    supabase.from('follow_state').select('member_id,assigned_email'),
    supabase.from('notes').select('member_id,created_at').order('created_at', { ascending: false }).limit(5000),
    supabase.from('staff').select('email'),
    supabase.from('staff_requests').select('email,full_name'),
    supabase.from('servant_tasks').select('id,title,deadline'),
    supabase.from('training_items').select('id,title,due_at,opens_at'),
  ])
  const nm = {}
  ;(b.data || []).forEach((x) => {
    nm[lower(x.email)] = x.full_name
  })
  const st = {}
  ;(fs.data || []).forEach((x) => {
    st[x.member_id] = x
  })
  let subs = []
  let train = []
  let subsOk = false
  let trainOk = false
  try {
    const r = await supabase.rpc('staff_score_subs')
    if (!r.error && Array.isArray(r.data) && r.data.length) {
      r.data.forEach((x) => {
        const row = { email: x.email, at: x.at, ref: x.ref_id }
        if (x.kind === 'task') subs.push(row)
        if (x.kind === 'train') train.push(row)
      })
      subsOk = true
      trainOk = true
    }
  } catch {
    /* الدالة مش موجودة: بنجرب القراءة المباشرة */
  }
  if (!subsOk) {
    try {
      const s = await supabase.from('servant_submissions').select('task_id,email,updated_at').limit(2000)
      if (!s.error && (s.data || []).length) {
        subs = s.data.map((x) => ({ email: x.email, at: x.updated_at, ref: x.task_id }))
        subsOk = true
      }
    } catch {
      /* مقفولة */
    }
  }
  if (!trainOk) {
    try {
      const t = await supabase.from('training_submissions').select('item_id,email,done_at,submitted_at').limit(2000)
      if (!t.error && (t.data || []).length) {
        train = t.data.map((x) => ({ email: x.email, at: x.done_at || x.submitted_at, ref: x.item_id }))
        trainOk = true
      }
    } catch {
      /* مقفولة */
    }
  }
  return {
    members: mm.data || [],
    st,
    notes: nn.data || [],
    staff: (a.data || []).map((x) => ({ email: x.email, name: nm[lower(x.email)] || x.email })).filter((x) => x.email),
    tasks: tk.data || [],
    trainItems: ti.data || [],
    subs,
    train,
    avail: { task: subsOk, train: trainOk },
  }
}
