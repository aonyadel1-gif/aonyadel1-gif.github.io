// كل صفحة في التطبيق ليها رابط مشاركة واحد. أي صفحة جديدة تتضاف هنا بتظهر لوحدها في صفحة "روابط المشاركة"،
// وبتشتغل كمان كرابط مباشر (?go=...) من غير أي كود زيادة.
// عشان تضيف صفحة جديدة: ضيف سطر هنا بس (id اللي هيتبعت في الرابط، الشاشة اللي بتفتح، الاسم، والقسم).

export const GO_TABS = ['home', 'quiz', 'join', 'library', 'archive']

// الصفحات اللي بتفتح جوه الرئيسية (stack) أو كشاشة كاملة
export const GO_PAGES = {
  events: 'events',
  birthday: 'birthdays',
  birthdays: 'birthdays',
  prayers: 'prayers',
  attendance: 'attendance',
  about: 'about',
  first: 'first',
  contact: 'contact',
  forms: 'forms',
  poll: 'poll',
  comps: 'comps',
  search: 'search',
  account: 'account',
  notifications: 'notifications',
  assistant: 'assistant',
  gallery: 'gallery',
  exam: 'exam',
  terms: 'terms',
  privacy: 'privacy',
  profile: 'profile',
  posters: 'posters',
}

// القايمة اللي بتظهر في صفحة الروابط (اللينكات اللي بتتبعت للأعضاء)
export const DESTS = [
  { id: 'home', label: 'الصفحة الرئيسية', group: 'الأساسيات' },
  { id: 'join', label: 'تسجيل عضو جديد', group: 'الأساسيات' },
  { id: 'library', label: 'المكتبة', group: 'الأساسيات' },
  { id: 'quiz', label: 'سؤال اليوم', group: 'الأساسيات' },
  { id: 'verse', label: 'آية اليوم', group: 'الأساسيات' },
  { id: 'story', label: 'قصة اليوم', group: 'الأساسيات' },
  { id: 'events', label: 'الفعاليات', group: 'الأنشطة' },
  { id: 'birthdays', label: 'أعياد الميلاد', group: 'الأنشطة' },
  { id: 'prayers', label: 'طلبات الصلاة', group: 'الأنشطة' },
  { id: 'attendance', label: 'تسجيل الحضور', group: 'الأنشطة' },
  { id: 'comps', label: 'المسابقات', group: 'الأنشطة' },
  { id: 'poll', label: 'التصويت', group: 'الأنشطة' },
  { id: 'forms', label: 'النماذج', group: 'الأنشطة' },
  { id: 'gallery', label: 'صور الأسرة', group: 'الأنشطة' },
  { id: 'archive', label: 'الأرشيف', group: 'الأنشطة' },
  { id: 'exam', label: 'الاختبارات', group: 'الأنشطة' },
  { id: 'search', label: 'البحث', group: 'حسابي' },
  { id: 'account', label: 'حسابي', group: 'حسابي' },
  { id: 'notifications', label: 'الإشعارات', group: 'حسابي' },
  { id: 'profile', label: 'ملفي', group: 'حسابي' },
  { id: 'assistant', label: 'المساعد', group: 'حسابي' },
  { id: 'about', label: 'عن الأسرة', group: 'معلومات' },
  { id: 'first', label: 'أول مرة معانا', group: 'معلومات' },
  { id: 'contact', label: 'اتصل بينا', group: 'معلومات' },
  { id: 'terms', label: 'الشروط', group: 'معلومات' },
  { id: 'privacy', label: 'الخصوصية', group: 'معلومات' },
]

export const DEST_GROUPS = ['الأساسيات', 'الأنشطة', 'حسابي', 'معلومات']

export function shareUrl(base, id, item) {
  const b = base || (typeof window !== 'undefined' ? new URL('./', window.location.href).href : '/')
  return b + '?go=' + encodeURIComponent(id) + (item ? '&item=' + encodeURIComponent(item) : '')
}
