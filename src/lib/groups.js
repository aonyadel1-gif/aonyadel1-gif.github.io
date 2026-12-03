// جروبات واتساب الأسرة
export const FAMILY_GROUPS = [
  { label: 'الجروب العام والأساسي', url: 'https://chat.whatsapp.com/FN8mVF0yXRi61zL3fK8WZQ?s=cl&p=a&mlu=4&ilr=4' },
  { label: 'جروب الفرقة الأولى', url: 'https://chat.whatsapp.com/EnJJpKiYQ2F3vgdVVAUlib?s=cl&p=a&iam=2' },
  { label: 'جروب الفرقة الثانية', url: 'https://chat.whatsapp.com/JwSc5RLXA8PJPPaMxWhpYi?s=cl&p=a&mlu=4&ilr=4' },
  { label: 'جروب الفرقة الثالثة', url: 'https://chat.whatsapp.com/IZdO3ruouFE3ThVz00B5Fi?s=cl&p=a&mlu=4&ilr=4' },
  { label: 'جروب الفرقة الرابعة', url: 'https://chat.whatsapp.com/E7o5appbQ753FVz2igdkXs?s=cl&p=a&mlu=4&ilr=4' },
]

// جروبات عضو: العام + جروب فرقته. لو الفرقة مش معروفة (أو خادم من غير سنة)، نعرضهم كلهم يختار دفعته
export function groupsForYear(year) {
  const v = String(year || '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  const i = ['الاولي', 'الثانيه', 'الثالثه', 'الرابعه'].findIndex((k) => v.includes(k))
  return i < 0 ? FAMILY_GROUPS : [FAMILY_GROUPS[0], FAMILY_GROUPS[i + 1]]
}

// كود الدعوة من اللينك
export function waCode(url) {
  const m = /chat\.whatsapp\.com\/([A-Za-z0-9]+)/.exec(String(url || ''))
  return m ? m[1] : null
}

// فتح الجروب: ندخل واتساب على طول (whatsapp://chat?code=) بدل ما نعدي على المتصفح،
// ولو واتساب مش متسطب نرجع للينك العادي تلقائياً
export function openGroup(url) {
  const code = waCode(url)
  if (!code) { window.open(url, '_blank', 'noopener'); return }
  const fallback = setTimeout(() => {
    if (!document.hidden) window.open(url, '_blank', 'noopener')
  }, 2000)
  const cancel = () => clearTimeout(fallback)
  window.addEventListener('pagehide', cancel, { once: true })
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel() }, { once: true })
  window.location.assign('whatsapp://chat?code=' + code)
}
