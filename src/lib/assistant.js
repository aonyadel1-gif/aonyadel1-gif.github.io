// مساعد الأسرة — إجابات من محتوى التطبيق نفسه، بدون أي خدمة مدفوعة أو مفتاح.
// كل مدخل فيه كلمات مفتاحية عربية، وإجابة عربي وإنجليزي، وشاشة ممكن تفتح.

export const KB = [
  {
    id: 'about',
    k: ['مين انتم', 'مين انتو', 'الاسره ايه', 'ايه هي الاسره', 'تعريف', 'عن الاسره', 'افا مينا', 'ava mina', 'الاسره دي', 'مين احنا', 'ما هي الأسرة', 'ما هي الأسرة', 'هذه الأسرة'],
    a: 'أسرة آڤا مينا (Ava Mina Family) أسرة جامعيين بتجمع طلاب الكلية في جو روحي واجتماعي. أهدافنا إننا نبني علاقات محبة، ونشجع بعض روحياً، ونكتشف مواهبنا ونخدم بيها.',
    en: 'Ava Mina Family is a university-student family that brings the college together in a warm, spiritual setting: real friendships, encouragement, and discovering our talents to serve.',
    go: 'about',
    goLabel: 'عن الأسرة',
  },
  {
    id: 'place',
    k: ['الكلية', 'المكان', 'سوهاج', 'علوم ماليه', 'فين الاسره', 'الجامعه', 'أين الأسرة'],
    a: 'الأسرة لطلاب كلية العلوم المالية والإدارية بسوهاج.',
    en: 'The family is for students of the Faculty of Financial and Administrative Sciences in Sohag.',
    go: 'about',
    goLabel: 'عن الأسرة',
  },
  {
    id: 'father',
    k: ['ابونا', 'الراعي', 'اب الاسره', 'ديفيد', 'الكاهن', 'ابويا الروحي'],
    a: 'أب الأسرة والراعي هو أبونا ديفيد وليم، كاهن كنيسة مارمينا بالحواويش في الكوثر، وموكّل من مطرانية أخميم وساقلته لرعاية الأسرة.',
    en: 'The family priest is Fr. David, priest of St. Mina Church in El-Hawawish, El-Kawthar, delegated by the Akhmim and Saqulta diocese.',
    go: 'about',
    goLabel: 'عن الأسرة',
  },
  {
    id: 'servants',
    k: ['الخدام', 'الامين', 'امين الاسره', 'مين المسؤول', 'مين بيدير', 'مارينا', 'عوني'],
    a: 'أمين الأسرة عوني عادل، وأمينة الأسرة مارينا صفوت، وأب الأسرة أبونا ديفيد وليم. أي مشكلة في بياناتك أو في التطبيق كلّم الأمين.',
    en: 'Aony Adel is the family secretary, Marina Safwat the vice-secretary, and Fr. David the priest. For anything about your data or the app, talk to the secretary.',
    go: 'contact',
    goLabel: 'تواصل معنا',
  },
  {
    id: 'join',
    k: ['اسجل', 'التسجيل', 'عضويه', 'عايز اسجل', 'انضم', 'اشترك', 'تسجيل جديد', 'خطوات التسجيل', 'أريد التسجيل'],
    a: 'التسجيل ٥ خطوات: بياناتك وصورتك، دراستك، سكنك، أب اعترافك وبيانات الطوارئ، وبعدين توافق على القواعد. من تاب "التسجيل" في الأسفل، وبياخد ٥ دقايق.',
    en: 'Registration is 5 short steps: your details and photo, your study, your housing, your confessor and emergency contact, then agreeing to the rules. It takes about 5 minutes.',
    go: 'join',
    goLabel: 'افتح التسجيل',
  },
  {
    id: 'join-required',
    k: ['لازم اسجل', 'من غير تسجيل', 'مش عايز اسجل', 'التسجيل ضروري', 'من غير حساب', 'لا أريد التسجيل'],
    a: 'التسجيل ليس شرطاً لاستخدام التطبيق، لكنه يُظهر بياناتك ويوصل إليك الفعاليات والتذكيرات ورابط جروب الأسرة.',
    en: 'Registration is not required to use the app, but it is what links your data and gets you events, reminders and the family group link.',
    go: 'join',
    goLabel: 'افتح التسجيل',
  },
  {
    id: 'signin',
    k: ['دخول', 'ازاي ادخل', 'الكود', 'كود', 'مش واصل', 'مش جاي', 'ايميل', 'login', 'بسجل دخول', 'الرابط', 'كيف أدخل', 'لم يصل', 'لن يأتي'],
    a: 'الدخول بالاسم ورقم الهاتف كما سجلتهما، ولا حاجة لكود أو بريد. إن لم تجد عضويتك فتأكد من كتابة الاسم والرقم كما سجلتهما، أو تواصل مع الأمين. وبعد قبول الأمين لعضويتك تدخل التطبيق.',
    en: 'You sign in with your full name and phone number exactly as you registered them. No code and no email needed. If your membership does not come up, re-check the spelling of the name and the phone number, or contact the secretary. After the secretary accepts your membership you can get in.',
    go: 'settings',
    goLabel: 'الإعدادات',
  },
  {
    id: 'link',
    k: ['ربط الحساب', 'مش لاقي بياناتي', 'بياناتي مش ظاهره', 'اربط', 'رقم الموبايل', 'مش عضو', 'لا أجد بياناتي', 'بياناتي غير ظاهرة', 'لست عضواً'],
    a: 'إن دخلت ولم تظهر بياناتك فهذا يعني أن حسابك غير مربوط بعضويتك. من حسابي ← بياناتي اكتب رقم الهاتف الذي سجلت به وسنربطه بك.',
    en: 'If you are signed in but your member data does not show, your account is not linked yet. Open Account → My data and enter the phone number you registered with.',
    go: 'profile',
    goLabel: 'بياناتي',
  },
  {
    id: 'edit-data',
    k: ['اعدل بياناتي', 'تعديل البيانات', 'اغير بياناتي', 'اغير صورتي', 'بياناتي', 'صورتي'],
    a: 'من حسابي → بياناتي تقدر تعدّل بياناتك وتغيّر صورتك في أي وقت. الحالة والتخرج بيتحددوا من الأمين.',
    en: 'From Account → My data you can edit your details and change your photo anytime. Status and graduation are set by the secretary.',
    go: 'profile',
    goLabel: 'بياناتي',
  },
  {
    id: 'notifications',
    k: ['الاشعارات', 'اشعار', 'نوتيفيكيشن', 'تنبيه', 'ايه اللي بيوصلني', 'ماذا يصلني'],
    a: 'من الإعدادات تقدر تفعّل الإشعارات: آية اليوم كل يوم، وتنبيه بسؤال اليوم. اختيارية، وتقدر تلغيها في أي وقت.',
    en: 'In Settings you can turn on notifications: the daily verse and a reminder for the daily question. They are optional and can be turned off anytime.',
    go: 'settings',
    goLabel: 'الإعدادات',
  },
  {
    id: 'daily',
    k: ['سؤال اليوم', 'السؤال', 'مسابقه يوميه', 'نقاط', 'اجاوب', 'الترتيب'],
    a: 'ينزل سؤال اليوم كل يوم في تبويب المسابقات: تفتحه وتجيب قبل انتهاء الوقت، وتحصل على نقاط إن كانت إجابتك صحيحة. سؤال اليوم مرتبط بعضويتك، فسجّل دخولك لتلعب.',
    en: 'The daily question is in the Quiz tab: open it, answer before the timer ends, and score points for a correct answer. It is tied to your membership, so sign in to play.',
    go: 'quiz',
    goLabel: 'المسابقات',
  },
  {
    id: 'events',
    k: ['فعاليات', 'الفعاليه', 'ايفنت', 'اللي جاي', 'مواعيد', 'لقاء', 'خلوه', 'القادم'],
    a: 'الفعاليات القادمة بتظهر في الرئيسية، وكل الفعاليات من المزيد → الفعاليات. مواعيد خدمة الخلوة والمؤتمرات بتنزل هناك.',
    en: 'Upcoming events show on the home screen; all of them are under More → Events.',
    go: 'events',
    goLabel: 'الفعاليات',
  },
  {
    id: 'library',
    k: ['المكتبه', 'مواد', 'ملفات', 'صوتيات', 'ترانيم', 'تسجيلات', 'audio'],
    a: 'تضم المكتبة المواد والملفات التي تنشرها الأسرة، وتضم الصوتيات الترانيم والتسجيلات. كلاهما في الأسفل وفي المزيد.',
    en: 'The library holds the family materials and files, and Audio holds hymns and recordings.',
    go: 'library',
    goLabel: 'المكتبة',
  },
  {
    id: 'archive',
    k: ['الارشيف', 'archive', 'القديم'],
    a: 'يضم الأرشيف كل ما نُشر سابقاً من مواد وفعاليات، ويمكنك الوصول إليه من الأسفل.',
    en: 'The archive keeps earlier materials and events.',
    go: 'archive',
    goLabel: 'الأرشيف',
  },
  {
    id: 'prayers',
    k: ['صلاه', 'صلوات', 'طلب صلاه', 'اطلب صلاه', 'ادعولي'],
    a: 'من المزيد ← الصلوات يمكنك إرسال طلب صلاة. تصل الطلبات إلى الأمناء فقط، ولا يراها أحد غيرهم.',
    en: 'Under More → Prayers you can send a prayer request. Only the secretaries see it.',
    go: 'prayers',
    goLabel: 'الصلوات',
  },
  {
    id: 'competitions',
    k: ['مسابقات', 'مسابقه', 'امتحان', 'كويز', 'quiz', 'تحدي'],
    a: 'المسابقات في تبويب المسابقات: سؤال اليوم والمسابقات الموسمية مثل مسابقة سفر التثنية. ومن المزيد ← المسابقات ترى المتاح حالياً.',
    en: 'Competitions live in the Quiz tab and under More → Competitions.',
    go: 'comps',
    goLabel: 'المسابقات',
  },
  {
    id: 'forms',
    k: ['استماره', 'استمارات', 'فورم', 'form', 'تسجيل في فعاليه', 'حجز'],
    a: 'الاستمارات التي تنشرها الأسرة (مثل التسجيل في فعالية أو خدمة) في المزيد ← الاستمارات.',
    en: 'Family forms (event or service sign-ups) are under More → Forms.',
    go: 'forms',
    goLabel: 'الاستمارات',
  },
  {
    id: 'poll',
    k: ['تصويت', 'استفتاء', 'poll', 'راي', 'vote'],
    a: 'التصويت في المزيد → التصويت. بتختار وبتشوف النتيجة.',
    en: 'Polls are under More → Poll.',
    go: 'poll',
    goLabel: 'التصويت',
  },
  {
    id: 'contact',
    k: ['تواصل', 'رقم', 'تليفون', 'واتس', 'whatsapp', 'فيسبوك', 'اكلم مين', 'مشكله'],
    a: 'من المزيد → تواصل معنا: رقم الأسرة 01010032148، ورقم أبونا ديفيد وليم 01273466140، وصفحة الأسرة على فيسبوك.',
    en: 'Under More → Contact: family number 01010032148, Fr. David 01273466140, and the family Facebook page.',
    go: 'contact',
    goLabel: 'تواصل معنا',
  },
  {
    id: 'privacy',
    k: ['خصوصيه', 'بياناتي امنه', 'مين بيشوف', 'امان', 'privacy'],
    a: 'بياناتك محفوظة في قاعدة بيانات محمية بصلاحيات، ومحدش يقدر يشوفها غير الأمناء. تقدر تقرأ سياسة الخصوصية من الموقع.',
    en: 'Your data sits in a protected database with row-level rules; only the secretaries can see it.',
  },
  {
    id: 'delete-account',
    k: ['احذف حسابي', 'مسح الحساب', 'الغاء الحساب', 'delete account', 'امسح بياناتي'],
    a: 'من حسابي يمكنك حذف حسابك (الدخول والربط بالعضوية). أما بياناتك كعضو عند الأمين فاطلب منه حذفها.',
    en: 'From Account you can delete your login and link. Your member record is deleted by the secretary on request.',
    go: 'account',
    goLabel: 'حسابي',
  },
  {
    id: 'birthday',
    k: ['عيد ميلاد', 'اعياد', 'ميلادي', 'birthday'],
    a: 'أعياد النهارده بتظهر في الرئيسية، وقائمة الأعياد كلها في المزيد → أعياد الميلاد. تاريخ الميلاد بيتاخد من بياناتك.',
    en: "Today's birthdays show on the home screen; the full list is under More → Birthdays.",
    go: 'birthdays',
    goLabel: 'أعياد الميلاد',
  },
  {
    id: 'group',
    k: ['جروب', 'جروبه', 'group', 'رابط الجروب', 'واتساب جروب'],
    a: 'جروب الأسرة على واتساب هو مكان آية اليوم وخدمة الخلوة. رابط الجروب بيوصلك من الأمين بعد التسجيل.',
    en: 'The family WhatsApp group is where the daily verse and the khulwa service happen. The secretary sends you the link after registration.',
  },
  {
    id: 'rules',
    k: ['قواعد', 'القوانين', 'rules', 'الالتزام', 'شروط'],
    a: 'قواعد الأسرة في عن الأسرة → القواعد، وبتوافق عليها في آخر خطوة من التسجيل. الالتزام بالقواعد أساس استمرار العضوية.',
    en: 'The family rules are under About → Rules, and you agree to them in the last registration step.',
    go: 'about',
    goLabel: 'القواعد',
  },
  {
    id: 'admin',
    k: ['لوحه الامين', 'ادمن', 'admin', 'كلمه السر', 'صلاحيات'],
    a: 'تُفتح لوحة الأمين من الإعدادات بالضغط على رقم الإصدار ٧ مرات، ثم الدخول ببريد الأمين وكلمة السر. لا يوجد زر ظاهر للأمين.',
    en: 'The admin panel opens from Settings by tapping the version number 7 times, then signing in with the admin email and password.',
    go: 'settings',
    goLabel: 'الإعدادات',
  },
  {
    id: 'problem',
    k: ['مش شغال', 'خطا', 'مش بيفتح', 'بطيء', 'مشكلة', 'باج', 'مش بيتحمل', 'لا يعمل', 'لا يفتح', 'لا يتحمّل'],
    a: 'إن لم يعمل شيء: جرّب إغلاق التطبيق وفتحه مرة أخرى، وتأكد من الإنترنت. وإن استمرت المشكلة فراسلنا من المزيد ← تواصل معنا واذكر ما حدث وعلى أي جهاز (أيفون أم أندرويد).',
    en: 'If something is not working, close and reopen the app and check your connection. If it persists, tell us via More → Contact with the device type.',
    go: 'contact',
    goLabel: 'تواصل معنا',
  },
]

export const SUGGESTIONS = [
  'كيف أسجل؟',
  'كيف أدخل التطبيق؟',
  'كيف يعمل سؤال اليوم؟',
  'كيف أربط حسابي ببياناتي؟',
  'أين الفعاليات القادمة؟',
  'مين أب الأسرة؟',
  'أكلّم مين لو في مشكلة؟',
]

const AR_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g

export function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .replace(AR_MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// بندور على أطول عبارة مفتاحية موجودة في السؤال، وأطول تطابق بيكسب
export function match(text) {
  const q = normalize(text)
  if (!q) return null
  let best = null
  let bestScore = 0
  for (const item of KB) {
    let score = 0
    for (const key of item.k) {
      const k = normalize(key)
      if (k && q.includes(k)) score += k.length
    }
    if (score > bestScore) {
      bestScore = score
      best = item
    }
  }
  return bestScore >= 3 ? best : null
}

export function reply(text, lang) {
  const hit = match(text)
  if (hit) return { text: (lang === 'en' && hit.en) || hit.a, entry: hit }
  return {
    text:
      lang === 'en'
        ? 'I could not find an answer for that in the app. Try other words, or send your question to the family secretary from More → Contact.'
        : 'لم أجد إجابة لهذا السؤال في التطبيق. جرّب أن تسأل بطريقة أخرى، أو أرسل سؤالك للأمين من المزيد ← تواصل معنا.',
    entry: null,
    fallback: true,
  }
}
