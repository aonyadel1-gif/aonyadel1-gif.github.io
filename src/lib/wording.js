// صيغة الكلام حسب نوع العضو: البنت مؤنث والولد مذكر.
// القيمة في الداتابيز 'بنت' أو 'ولد' (شوف GENDER_TO_DB في member.js).
export const isGirl = (m) => String((m && m.gender) || '').trim() === 'بنت'

// byGender(عضو, نص الولد, نص البنت)
export const byGender = (m, boy, girl) => (isGirl(m) ? girl : boy)

export const firstName = (m) => String((m && m.full_name) || '').trim().split(/\s+/)[0] || ''

// تهنئة عيد الميلاد (واتساب — تبويب الأعضاء)
export const birthdayGreet = (m) => {
  const n = firstName(m)
  return byGender(
    m,
    `كل سنة وانت طيب يا ${n} ❤️\nربنا يفرّح قلبك ويبارك حياتك ويحفظك قريب منه.\nأسرة آڤا مينا`,
    `كل سنة وانتِ طيبة يا ${n} ❤️\nربنا يفرّح قلبكِ ويبارك حياتكِ ويحفظكِ قريبة منه.\nأسرة آڤا مينا`,
  )
}

// تهنئة عيد الميلاد (واتساب — تبويب الأرقام)
export const birthdayWish = (m) => {
  const n = firstName(m)
  return byGender(
    m,
    `كل سنة وانت طيب يا ${n} 🎂\nأسرة آڤا مينا بتحبك وبتتمنالك سنة سعيدة.`,
    `كل سنة وانتِ طيبة يا ${n} 🎂\nأسرة آڤا مينا بتحبكِ وبتتمنالكِ سنة سعيدة.`,
  )
}

// عنوان ونص إشعار عيد الميلاد
export const birthdayPushTitle = (m) => `🎂 ${byGender(m, 'كل سنة وإنت طيب يا ', 'كل سنة وإنتِ طيبة يا ')}${firstName(m)}`
export const birthdayPushBody = (m) =>
  byGender(m, 'أسرة آڤا مينا بتحبك وبتتمنالك سنة سعيدة', 'أسرة آڤا مينا بتحبكِ وبتتمنالكِ سنة سعيدة')

// رسالة اطمئنان (صفحة العضو)
export const checkInMsg = (m) =>
  `سلام ونعمة يا ${firstName(m)} 🌿\n${byGender(m, 'عامل إيه؟', 'عاملة إيه؟')} كنا حابين نطمن عليك ونسمع أخبارك.\nأسرة آڤا مينا`

// رسالة متابعة (الافتقاد)
export const followUpMsg = (m) =>
  `سلام ونعمة يا ${firstName(m)} 🌿\nوحشتنا في أسرة آڤا مينا، ${byGender(m, 'عامل إيه', 'عاملة إيه')} وأخبارك إيه؟ كنا حابين نطمن عليك ونسمع منك.`

// تهنئة المواظبة على الحضور
export const attendancePraise = (m, pct) =>
  `مبروك يا ${firstName(m)} 🏅\n${byGender(m, 'انت من المواظبين', 'انتي من المواظبات')} في أسرة آڤا مينا، نسبة حضورك ${pct}%. ربنا يباركك ويديك فرح الخدمة.`

// نص المشاركة اللي بيتبعت مع كارت الكريسماس
export const cardShareText = (m) =>
  byGender(m, 'كل سنة وانت طيب 🎄 — أسرة آڤا مينا', 'كل سنة وانتِ طيبة 🎄 — أسرة آڤا مينا')
