// بناء محتوى «تحميل كل التاسكات PDF»: كل تاسك وتحته تسليماته بالترتيب اللي وصلت بيه.
// من غير أسماء: النص اللي اتكتب + اللينكات + الملفات المرفقة.
export function buildDigest({ tasks = [], subsByTask = {} } = {}) {
  const blocks = tasks.map((t) => {
    const subs = [...(subsByTask[t.id] || [])].sort((a, b) => new Date(a?.updated_at || a?.created_at || 0) - new Date(b?.updated_at || b?.created_at || 0))
    const items = subs.map((s, i) => ({
      n: i + 1,
      body: String(s?.body || '').trim(),
      links: String(s?.links || '').trim(),
      files: Array.isArray(s?.files) ? s.files : [],
      at: s?.updated_at || s?.created_at || null,
    }))
    return {
      id: t.id,
      title: t.title || 'تاسك',
      description: String(t.description || '').trim(),
      deadline: t.deadline || null,
      items,
      files: items.flatMap((it) => it.files.map((f) => ({ n: it.n, file: f }))),
    }
  })
  return blocks.sort((a, b) => new Date(b.deadline || 0) - new Date(a.deadline || 0))
}
