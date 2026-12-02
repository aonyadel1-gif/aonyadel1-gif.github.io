// الاسم اللي بيتسجّل وقت التسجيل: أول تلات أجزاء بس (الاسم واسم الأب واسم الجد).
// الأسماء القديمة اللي في الداتابيز ما بتتغيرش، وبتتعرض زي ما هي.
export function triName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 3).join(' ')
}
