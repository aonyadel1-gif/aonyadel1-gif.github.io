// رابط آمن للعروض اللي بتيجي من لوحة الأمين (إعلان، مكتبة، مسابقات).
// بيسمح بـ http/https أو مسار نسبي بس. أي بروتوكول تاني (javascript:، data:، vbscript:)
// بيرجع نص فاضي، فمفيش لينك بيتعرض أصلاً بدل ما يتنفذ كود.
export function safeHref(value) {
  const raw = String(value ?? '')
    // eslint-disable-next-line no-control-regex -- بنشيل أحرف التحكم عن قصد (java\nscript: مثلاً)
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
  if (!raw) return ''
  const m = /^([a-z][a-z0-9+.-]*):/i.exec(raw)
  if (m) return /^https?$/i.test(m[1]) ? raw : ''
  return raw
}
