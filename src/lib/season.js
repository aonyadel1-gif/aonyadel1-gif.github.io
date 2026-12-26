// الثيمات الموسمية: الاختيار يدوي بالكامل من لوحة الأمين، وكل الأعضاء بيشوفوه.
// الموسوم الجاهز: عادي · كريسماس · صوم الميلاد · عيد القيامة، والأمين يقدر يضيف موسم جديد
// (اسم + إيموجي + لون) وبيتحفظ في site_settings من غير أي تغيير في الجداول.
export const SEASON_KEY = 'season_theme' // مفتاح site_settings للموسم المختار
export const CUSTOM_KEY = 'season_custom' // مفتاح site_settings لقايمة المواسم المضافة
export const SEASON_OFF = 'ava.season' // اختيار العضو: 'off' = شكل عادي

export const BUILTIN = [
  { id: 'normal', name: 'عادي', em: '📄' },
  { id: 'christmas', name: 'كريسماس', em: '🎄' },
  { id: 'fast', name: 'صوم الميلاد', em: '🕯️' },
  { id: 'easter', name: 'عيد القيامة', em: '🌿' },
]

// قايمة المواسم المضافة من اللوحة (بتتخزن كـ JSON في site_settings)
export function customSeasons(S) {
  try {
    const raw = S && S[CUSTOM_KEY]
    const arr = Array.isArray(raw) ? raw : JSON.parse(raw || '[]')
    return (Array.isArray(arr) ? arr : []).filter((x) => x && x.id && x.name)
  } catch {
    return []
  }
}

export function allSeasons(S) {
  return BUILTIN.concat(customSeasons(S))
}

export function seasonName(S, id) {
  const f = allSeasons(S).find((x) => x.id === id)
  return f ? f.name : 'عادي'
}

// ---------- أدوات لون صغيرة (من غير أي مكتبة) ----------
function hex2rgb(h) {
  const s = String(h || '').replace('#', '').trim()
  const v = s.length === 3 ? s.split('').map((c) => c + c).join('') : s
  const n = parseInt(v.slice(0, 6) || 'a8803a', 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const rgb2hex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')
const mix = (a, b, t) => {
  const A = hex2rgb(a)
  const B = hex2rgb(b)
  return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t)
}
const shade = (c, amt) => (amt >= 0 ? mix(c, '#ffffff', amt) : mix(c, '#000000', -amt))

// متغيرات الموسم المخصص: من لون واحد بنطلع الورق والحبر والذهبي
export function customVars(color, dark) {
  const c = color || '#a8803a'
  if (dark) {
    return {
      '--c-paper': mix(c, '#0b0b0e', 0.92),
      '--c-paper2': mix(c, '#111114', 0.87),
      '--c-lime': shade(c, 0.35),
      '--c-red': shade(c, 0.6),
      '--c-edge': mix(c, '#f3eee4', 0.88),
      '--marble': mix(c, '#0b0b0e', 0.92),
      '--surface': mix(c, '#111114', 0.87),
      '--surface2': mix(c, '#16161a', 0.8),
      '--line': mix(c, '#1b1b20', 0.72),
      '--navy': shade(c, 0.55),
      '--on-navy': mix(c, '#0b0b0e', 0.9),
      '--gold': shade(c, 0.28),
      '--gold-text': shade(c, 0.42),
      '--gold-soft': mix(c, '#141418', 0.82),
    }
  }
  return {
    '--c-paper': mix(c, '#ffffff', 0.92),
    '--c-paper2': mix(c, '#ffffff', 0.96),
    '--c-lime': c,
    '--c-red': shade(c, -0.55),
    '--c-edge': '#1b1a13',
    '--marble': mix(c, '#ffffff', 0.92),
    '--surface': mix(c, '#ffffff', 0.97),
    '--surface2': mix(c, '#ffffff', 0.9),
    '--line': mix(c, '#ffffff', 0.78),
    '--navy': shade(c, -0.62),
    '--on-navy': mix(c, '#ffffff', 0.96),
    '--gold': c,
    '--gold-text': shade(c, -0.2),
    '--gold-soft': mix(c, '#ffffff', 0.88),
  }
}

export function isSeasonOff() {
  try {
    return (localStorage.getItem(SEASON_OFF) || '') === 'off'
  } catch {
    return false
  }
}

export function setSeasonOff(off) {
  try {
    localStorage.setItem(SEASON_OFF, off ? 'off' : '')
  } catch {
    /* التخزين مش متاح */
  }
}

// الموسم الفعلي: اختيار الأمين، وإيقاف العضو يغلب
export function resolveSeason(S, { off = false } = {}) {
  const id = String((S && S[SEASON_KEY]) || 'normal')
  if (off) return 'normal'
  return allSeasons(S).some((x) => x.id === id) ? id : 'normal'
}

// بنحط الموسم على <html>؛ المواسم المضافة بتتنفّس بالمتغيرات، والجاهزة بالـCSS
export function applySeason(S, { off = false, dark = false } = {}) {
  try {
    const root = document.documentElement
    const id = resolveSeason(S, { off })
    const cust = customSeasons(S).find((x) => x.id === id)
    const keys = ['--marble', '--surface', '--surface2', '--line', '--navy', '--on-navy', '--gold', '--gold-text', '--gold-soft', '--c-paper', '--c-paper2', '--c-lime', '--c-red', '--c-edge']
    keys.forEach((k) => root.style.removeProperty(k))
    if (id === 'normal') {
      root.removeAttribute('data-season')
      return 'normal'
    }
    if (cust) {
      root.setAttribute('data-season', 'custom')
      const vars = customVars(cust.color, dark)
      Object.keys(vars).forEach((k) => root.style.setProperty(k, vars[k]))
    } else {
      root.setAttribute('data-season', id)
    }
    return id
  } catch {
    return 'normal'
  }
}
