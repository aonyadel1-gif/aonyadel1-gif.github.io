// مشاركة صورة (Blob) على واتساب أو أي تطبيق، ولو الجهاز مش بيدعم المشاركة بنزّلها.
export async function shareImage(blob, filename, text) {
  if (!blob) return 'none'
  try {
    const file = new File([blob], filename, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: text || '' })
      return 'shared'
    }
  } catch {
    /* المستخدم لغى المشاركة: بنكمل بالتنزيل */
  }
  try {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    if (text) {
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        /* النص مش أساسي */
      }
    }
    return 'saved'
  } catch {
    return 'none'
  }
}
