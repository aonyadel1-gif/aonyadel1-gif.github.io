// التبويب اللي يتفتح في لوحة الأمين لما نيجي من بره (زي كارت «افتقاد الأسبوع» في الرئيسية).
// متغير بسيط في الذاكرة، عشان الرئيسية متسحبش لوحة الأمين كلها معاها.
let pending = null
export const setPendingAdminTab = (id) => { pending = id }
export function takePendingAdminTab() {
  const v = pending
  pending = null
  return v
}
