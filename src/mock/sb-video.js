// ---------------------------------------------------------------------------
// فيديو: عميل Supabase وهمي ببيانات تجريبية. ملف غير متتبَّع — مش بيتكوميت أبداً.
// الوضع من الرابط: ?mock=member | pending | auth
// ---------------------------------------------------------------------------
const MODE = (() => {
  try { return new URLSearchParams(location.search).get('mock') || 'member' } catch { return 'member' }
})()

const day = 864e5
const now = Date.now()
const iso = (d) => new Date(now + d * day).toISOString()
const dateOnly = (d) => new Date(now + d * day).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })

// أسماء وأرقام تجريبية مخترعة — مفيش أي عضو حقيقي هنا
const me = {
  id: 'm1', full_name: 'عوني عادل', phone: '01000000001', year: 'الثانية', department: 'محاسبة',
  status: 'accepted', photo_path: 'm1/photo.jpg', birth_date: '2004-03-12', gender: 'ولد',
  created_at: iso(-40), graduated_year: null, email: 'aony.adel@example.com',
  denomination: 'أرثوذكسية', governorate: 'سوهاج', district: 'طهطا', village: 'طهطا',
  section: 'الشعبة الأدبية', joined_year: 2023, skills: 'ترنيم وتنظيم',
  housing_name: 'لا يوجد سكن', housing_desc: '', landlord_name: '', landlord_phone: '',
  confessor_name: 'أبونا مقار', confessor_phone: '01000000009',
  guardian_type: 'الأب', guardian_phone: '01000000008',
}

const members = [
  me,
  { id: 'm2', full_name: 'بيشوي سمير', phone: '01000000002', year: 'الثالثة', department: 'هندسة', status: 'accepted', photo_path: null, birth_date: dateOnly(0), gender: 'ولد', created_at: iso(-20) },
  { id: 'm3', full_name: 'كيرلس سمير', phone: '01000000003', year: 'الرابعة', department: 'طب', status: 'accepted', photo_path: null, birth_date: dateOnly(6), gender: 'ولد', created_at: iso(-60) },
  { id: 'm4', full_name: 'مارينا عاطف', phone: '01000000004', year: 'الأولى', department: 'ألسن', status: 'accepted', photo_path: null, birth_date: dateOnly(12), gender: 'بنت', created_at: iso(-10) },
  { id: 'm5', full_name: 'مينا رأفت', phone: '01000000005', year: 'الثانية', department: 'تجارة', status: 'accepted', photo_path: null, birth_date: dateOnly(-3), gender: 'ولد', created_at: iso(-90) },
  { id: 'm6', full_name: 'دميانة صابر', phone: '01000000006', year: 'الثالثة', department: 'صيدلة', status: 'accepted', photo_path: null, birth_date: dateOnly(21), gender: 'بنت', created_at: iso(-75) },
  { id: 'm70', full_name: 'مارتينا هاني', phone: '01000000007', year: 'الأولى', department: 'ألسن', status: 'accepted', photo_path: null, birth_date: dateOnly(1), gender: 'بنت', created_at: iso(-55) },
  { id: 'm80', full_name: 'بيتر راضي', phone: '01000000018', year: 'الثانية', department: 'حاسبات', status: 'accepted', photo_path: null, birth_date: dateOnly(40), gender: 'ولد', created_at: iso(-45) },
]

const events = [
  { id: 'e1', title: 'اجتماع الأسرة الشهري', kind: 'meeting', event_date: dateOnly(0), event_time: '19:00', place: 'جمعية جنود المسيح' },
  { id: 'e2', title: 'رحلة دير مارمينا', kind: 'trip', event_date: '2026-11-21', event_time: '08:30', place: 'التجمع أمام الكنيسة' },
  { id: 'e3', title: 'يوم أسرة', kind: 'day', event_date: '2026-10-10', event_time: '10:00', place: 'قاعة الكنيسة الكبيرة' },
  { id: 'e4', title: 'سهرة الترانيم', kind: 'meeting', event_date: dateOnly(9), event_time: '19:30', place: 'قاعة الكنيسة الكبيرة' },
  { id: 'e5', title: 'خدمة', kind: 'service', event_date: dateOnly(14), event_time: '17:00', place: 'الكنيسة' },
]

// حضور العضو نفسه: صف واحد لكل فعالية متتبعة
const attMine = [
  { event_id: 'e1', title: 'اجتماع الأسرة', kind: 'meeting', event_date: '2026-12-05', status: 'present' },
  { event_id: 'e2', title: 'رحلة دير مارمينا', kind: 'trip', event_date: '2026-11-21', status: 'absent' },
  { event_id: 'e3', title: 'يوم أسرة', kind: 'day', event_date: '2026-10-10', status: 'present' },
  { event_id: 'e4', title: 'سهرة الترانيم', kind: 'meeting', event_date: dateOnly(9), status: 'pending' },
]

const lib = [
  { id: 'r1', category: 'audio', title: 'شرح مزمور ٢٣', description: 'أبونا بيشوي · ١٨ دقيقة', url: '', path: null, kind: 'audio', created_at: iso(-9) },
  { id: 'r2', category: 'book', title: 'قصة الإيمان', description: 'كتاب · ٤٥ دقيقة قراية', url: '', path: null, kind: 'book', created_at: iso(-12) },
  { id: 'r3', category: 'video', title: 'شرح القداس', description: 'فيديو · ٢٢ دقيقة', url: '', path: null, kind: 'video', created_at: iso(-20) },
  { id: 'r4', category: 'file', title: 'ملف الأسرة السنوي', description: 'PDF · ٨ صفحات', url: '', path: null, kind: 'file', created_at: iso(-30) },
]

const data = {
  members,
  events,
  attendance: [{ event_id: 'e1', member_id: 'm1', status: 'present', method: 'code', at: iso(-5) }],
  attendance_cfg: events.map((e) => ({ event_id: e.id })),
  resource_items: lib,
  audio_items: [{ id: 'a1', title: 'ترنيمة الأسرة', kind: 'hymn', speaker: 'كورال الأسرة', duration_sec: 210, path: null }],
  lib_sections: [
    { id: 's1', title: 'تأملات', sort: 1 },
    { id: 's2', title: 'كتب', sort: 2 },
  ],
  lib_subs: [],
  lib_marks: [],
  lib_progress: [],
  lib_views: [],
  lib_reviews: [],
  archive_items: [
    { id: 'ar1', title: 'مخيم الصيف', year: '٢٠٢٥', description: '٨٤ صورة من المخيم' },
    { id: 'ar2', title: 'رحلة دير مارمينا', year: '٢٠٢٥', description: '٤٢ صورة' },
    { id: 'ar3', title: 'يوم الأسرة', year: '٢٠٢٤', description: '٦٧ صورة' },
  ],
  verses: [{ id: 'v1', text: 'الرَّبُّ نُورِي وَخَلاَصِي، مِمَّنْ أَخَافُ؟', ref: 'مزمور 27: 1' }],
  verse_cats: [],
  bible_stories: [
    { id: 'b1', title: 'الابن الضال', ref: 'لوقا ١٥', summary: 'رجع الابن لتاني مرة لبيت أبوه، والأب استقبله بالفرح.', lesson: 'الرجوع', day: dateOnly(0), created_at: new Date(Date.now() - 2 * 3600e3).toISOString() },
    { id: 'b2', title: 'السامري الصالح', ref: 'لوقا ١٠', summary: 'واحد غريب ساعد اللي كان واقع على الطريق.', lesson: 'الرحمة', day: dateOnly(-1), created_at: new Date(Date.now() - 5 * 3600e3).toISOString() },
  ],
  daily_questions: [{ id: 'dq1', question: 'مين اللي بنى الفلك؟', options: ['نوح', 'موسى', 'داود', 'إبراهيم'], answer: 0 }],
  prayers: [
    { id: 'p1', name: null, body: 'صلوا من أجل امتحانات الكلية', status: 'prayed', created_at: iso(-2) },
    { id: 'p2', name: 'بيشوي', body: 'ربنا يشفيكم', status: 'new', created_at: iso(-1) },
  ],
  suggestions: [{ id: 'sg1', body: 'نعمل يوم روحاني للشباب كل شهر', created_at: iso(-4) }],
  competitions: [
    { id: 'c1', title: 'مسابقة رحلة دير مارمينا', description: 'أسئلة عن الرحلة والقديس مارمينا', prize: 'شهادة تقدير من الأسرة', deadline: dateOnly(9), image_path: 'comp-marmina.svg', link: 'https://example.org/comp/marmina', created_at: iso(-3) },
    { id: 'c3', title: 'مسابقة يوم الأسرة', description: 'أسئلة عن يوم الأسرة وتراتيله', prize: 'كتاب + شهادة', deadline: dateOnly(14), image_path: 'comp-family.svg', link: 'https://example.org/comp/family', created_at: iso(-6) },
    { id: 'c2', title: 'مسابقة حفظ المزمور', description: 'حفظ المزمور ٢٣ كامل', prize: 'شهادة تقدير', deadline: dateOnly(-6), status: 'closed', winners: 'مريم فايز، بيشوي سمير', image_path: 'comp-psalm.svg', created_at: iso(-40) },
  ],
  quizzes: [{ id: 'q1', title: 'امتحان سفر التثنية', description: 'عشرين سؤال على سفر التثنية', time_limit_min: 30, opens_at: iso(-2), closes_at: iso(12), status: 'open', created_at: iso(-4) }],
  quiz_questions: [
    { id: 'qq1', question: 'مين اللي كتب سفر التثنية؟', options: ['موسى', 'يشوع', 'صموئيل', 'داود'], sort: 1 },
    { id: 'qq2', question: 'على جبل إيه مات موسى؟', options: ['نيبو', 'سيناء', 'الزيتون', 'حوريب'], sort: 2 },
    { id: 'qq3', question: 'التثنية معناها إيه؟', options: ['الوصايا المتكررة', 'الخروج', 'الناموس', 'العهد'], sort: 3 },
  ],
  member_quotes: [{ id: 'q1', name: 'مارينا', text: 'الأسرة هي البيت التاني.' }],
  member_posters: [
    { id: 'mp1', member_id: 'm1', image_path: 'certs/c1.jpg', caption: '🏆 شهادة تقدير: مسابقة سفر التثنية\nنتيجتك: 18 من 20', created_at: iso(-3) },
    { id: 'mp2', member_id: 'm1', image_path: 'certs/c2.jpg', caption: '🎓 شهادة حضور: مؤتمر الشباب', created_at: iso(-12) },
    { id: 'mp3', member_id: 'm1', image_path: 'posters/p1.jpg', caption: '🎂 بوستر عيد ميلادك', created_at: iso(-30) },
    { id: 'mp4', member_id: 'm1', image_path: 'certs/c3.jpg', caption: '🏅 شهادة تقدير: مسابقة سفر التكوين', created_at: iso(-60) },
  ],
  member_notifications: [],
  occasions: [],
  greeting_occasions: [],
  greetings: [],
  countdown_cfg: [],
  polls: [],
  poll_options: [],
  poll_votes: [],
  site_settings: [],
  forms: [],
  training_items: [],
  training_submissions: [],
  family_people: [],
  follow_state: [],
  push_days: [],
  push_cfg: [],
  notes: [],
}

const photos = ['174a806662.jpg', '1788710f43.jpg', '3f28c80a27.jpg', '488182fc82.jpg', '4a820b4932.jpg', '61328c1ee6.jpg', '6136156838.jpg', '6ca9032b1c.jpg']
// صور تجريبية محايدة: دايرة بحرف أول الاسم — مفيش صور ناس حقيقية في أي تسجيل
const AV_LETTERS = ['م', 'ك', 'ب', 'د', 'ج', 'ن', 'س', 'ر']
const AV_COLORS = ['#e8d9b8', '#dfe9f7', '#e6efe4', '#f3e0e0', '#e9e3f5']
const OWNER_PHOTO = '/avatar/owner.jpg'
const avatarSvg = (p) => {
  const s = String(p || 'x')
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973
  const bg = AV_COLORS[h % AV_COLORS.length]
  // سيلويت محايد (رأس وكتفين) بدل حرف الاسم — يبان كصورة شخص مش مربع فاضي
  return '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="' + bg + '"/><circle cx="80" cy="60" r="27" fill="#98a5bb"/><path d="M80 94c-27 0-47 17-47 41v25h94v-25c0-24-20-41-47-41z" fill="#98a5bb"/></svg>'
}
const posterSvg = (p) => {
  const seed = String(p || '')
  const t1 = /posters/i.test(seed) ? 'بوستر عيد ميلاد' : 'شهادة تقدير'
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="620" height="440"><rect width="620" height="440" fill="#fffdf6"/><rect x="14" y="14" width="592" height="412" fill="none" stroke="#b8893a" stroke-width="6"/><rect x="30" y="30" width="560" height="380" fill="none" stroke="#b8893a" stroke-width="2"/><text x="310" y="140" font-family="serif" font-size="38" fill="#8a6420" text-anchor="middle">' + t1 + '</text><text x="310" y="215" font-family="serif" font-size="26" fill="#333" text-anchor="middle">أسرة آڤا مينا</text><circle cx="310" cy="300" r="42" fill="none" stroke="#b8893a" stroke-width="3"/><text x="310" y="312" font-family="serif" font-size="30" fill="#b8893a" text-anchor="middle">★</text></svg>'
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}
const signedFor = (p) => (/^(posters|certs)\//.test(String(p || '')) ? posterSvg(p) : photoFor(p))
const pngCache = {}
function photoPng(p) {
  const key = String(p || 'x')
  if (pngCache[key]) return pngCache[key]
  const c = document.createElement('canvas')
  c.width = c.height = 400
  const x = c.getContext('2d')
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 360
  const g = x.createLinearGradient(0, 0, 400, 400)
  g.addColorStop(0, `hsl(${h} 45% 62%)`)
  g.addColorStop(1, `hsl(${(h + 40) % 360} 40% 38%)`)
  x.fillStyle = g
  x.fillRect(0, 0, 400, 400)
  x.fillStyle = 'rgba(255,255,255,.16)'
  x.beginPath()
  x.arc(300, 90, 80, 0, Math.PI * 2)
  x.fill()
  x.fillStyle = 'rgba(0,0,0,.14)'
  x.beginPath()
  x.moveTo(0, 400)
  x.lineTo(150, 190)
  x.lineTo(300, 400)
  x.fill()
  const num = (key.match(/\d+/) || [''])[0]
  if (num) {
    x.fillStyle = 'rgba(255,255,255,.85)'
    x.font = '700 96px Amiri, serif'
    x.textAlign = 'center'
    x.fillText(num, 200, 250)
  }
  const url = c.toDataURL('image/png')
  pngCache[key] = url
  return url
}
const photoFor = (p) => photoPng(p)


// ---------------------------------------------------------------------------
// بيانات لوحة الأمين: 24 عضو على 4 فرق، أسماء عادية، مفيش عضو حقيقي ولا رقم حقيقي
// ---------------------------------------------------------------------------
const seededMembers = [
  { id: 'm1', full_name: 'مينا جورج', phone: '01000000001', year: 'الأولى', department: 'هندسة', status: 'accepted', photo_path: null, birth_date: '2006-02-11', gender: 'ولد', created_at: iso(-40), graduated_year: null, section: 'الشعبة العلمية', email: 'm1@example.com' },
  { id: 'm2', full_name: 'كيرلس سمير', phone: '01000000002', year: 'الأولى', department: 'طب', status: 'accepted', photo_path: null, birth_date: '2005-07-03', gender: 'بنت', created_at: iso(-39), graduated_year: null, section: 'الشعبة الأدبية', email: 'm2@example.com' },
  { id: 'm3', full_name: 'بيشوي سمير', phone: '01000000003', year: 'الأولى', department: 'تجارة', status: 'accepted', photo_path: null, birth_date: '2004-11-21', gender: 'ولد', created_at: iso(-38), graduated_year: null, section: 'الشعبة العلمية', email: 'm3@example.com' },
  { id: 'm4', full_name: 'مارينا عاطف', phone: '01000000004', year: 'الأولى', department: 'صيدلة', status: 'accepted', photo_path: null, birth_date: '2006-05-09', gender: 'بنت', created_at: iso(-37), graduated_year: null, section: 'الشعبة الأدبية', email: 'm4@example.com' },
  { id: 'm5', full_name: 'مريم فايز', phone: '01000000005', year: 'الأولى', department: 'ألسن', status: 'accepted', photo_path: null, birth_date: '2005-01-27', gender: 'ولد', created_at: iso(-36), graduated_year: null, section: 'الشعبة العلمية', email: 'm5@example.com' },
  { id: 'm6', full_name: 'ديفيد سمير', phone: '01000000006', year: 'الأولى', department: 'علوم', status: 'accepted', photo_path: null, birth_date: '2006-09-14', gender: 'بنت', created_at: iso(-35), graduated_year: null, section: 'الشعبة الأدبية', email: 'm6@example.com' },
  { id: 'm7', full_name: 'ماري ممدوح', phone: '01000000007', year: 'الأولى', department: 'حاسبات', status: 'accepted', photo_path: null, birth_date: '2004-03-30', gender: 'ولد', created_at: iso(-34), graduated_year: null, section: 'الشعبة العلمية', email: 'm7@example.com' },
  { id: 'm80', full_name: 'بيتر راضي', phone: '01000000018', year: 'الأولى', department: 'آداب', status: 'accepted', photo_path: null, birth_date: '2005-12-08', gender: 'بنت', created_at: iso(-33), graduated_year: null, section: 'الشعبة الأدبية', email: 'm8@example.com' },
  { id: 'm9', full_name: 'يوستينا مجدي', phone: '01000000009', year: 'الثانية', department: 'هندسة', status: 'accepted', photo_path: null, birth_date: '2004-06-17', gender: 'ولد', created_at: iso(-32), graduated_year: null, section: 'الشعبة العلمية', email: 'm9@example.com' },
  { id: 'm10', full_name: 'شنودة فتحي', phone: '01000000010', year: 'الثانية', department: 'طب', status: 'accepted', photo_path: null, birth_date: '2003-10-05', gender: 'بنت', created_at: iso(-31), graduated_year: null, section: 'الشعبة الأدبية', email: 'm10@example.com' },
  { id: 'm11', full_name: 'كيرلس مجدي', phone: '01000000011', year: 'الثانية', department: 'تجارة', status: 'accepted', photo_path: null, birth_date: '2005-04-23', gender: 'ولد', created_at: iso(-30), graduated_year: null, section: 'الشعبة العلمية', email: 'm11@example.com' },
  { id: 'm12', full_name: 'مينا صفوت', phone: '01000000012', year: 'الثانية', department: 'صيدلة', status: 'accepted', photo_path: null, birth_date: '2006-08-12', gender: 'بنت', created_at: iso(-29), graduated_year: null, section: 'الشعبة الأدبية', email: 'm12@example.com' },
  { id: 'm13', full_name: 'مارتينا هاني', phone: '01000000013', year: 'الثانية', department: 'ألسن', status: 'accepted', photo_path: null, birth_date: '2004-01-09', gender: 'ولد', created_at: iso(-28), graduated_year: null, section: 'الشعبة العلمية', email: 'm13@example.com' },
  { id: 'm14', full_name: 'أبانوب رأفت', phone: '01000000014', year: 'الثانية', department: 'علوم', status: 'accepted', photo_path: null, birth_date: '2005-03-16', gender: 'بنت', created_at: iso(-27), graduated_year: null, section: 'الشعبة الأدبية', email: 'm14@example.com' },
  { id: 'm15', full_name: 'مريم نبيل', phone: '01000000015', year: 'الثانية', department: 'حاسبات', status: 'accepted', photo_path: null, birth_date: '2006-10-28', gender: 'ولد', created_at: iso(-26), graduated_year: null, section: 'الشعبة العلمية', email: 'm15@example.com' },
  { id: 'm16', full_name: 'بيشوي ماجد', phone: '01000000016', year: 'الثالثة', department: 'آداب', status: 'accepted', photo_path: null, birth_date: '2003-07-19', gender: 'بنت', created_at: iso(-25), graduated_year: null, section: 'الشعبة الأدبية', email: 'm16@example.com' },
  { id: 'm17', full_name: 'تاسوني مريم', phone: '01000000017', year: 'الثالثة', department: 'هندسة', status: 'accepted', photo_path: null, birth_date: '2005-06-02', gender: 'ولد', created_at: iso(-24), graduated_year: null, section: 'الشعبة العلمية', email: 'm17@example.com' },
  { id: 'm18', full_name: 'مينا رفعت', phone: '01000000018', year: 'الثالثة', department: 'طب', status: 'accepted', photo_path: null, birth_date: '2004-12-25', gender: 'بنت', created_at: iso(-23), graduated_year: null, section: 'الشعبة الأدبية', email: 'm18@example.com' },
  { id: 'm19', full_name: 'كيرلس عاطف', phone: '01000000019', year: 'الثالثة', department: 'تجارة', status: 'accepted', photo_path: null, birth_date: '2003-09-11', gender: 'ولد', created_at: iso(-22), graduated_year: null, section: 'الشعبة العلمية', email: 'm19@example.com' },
  { id: 'm20', full_name: 'سارة جمال', phone: '01000000020', year: 'الثالثة', department: 'صيدلة', status: 'accepted', photo_path: null, birth_date: '2006-11-06', gender: 'بنت', created_at: iso(-21), graduated_year: null, section: 'الشعبة الأدبية', email: 'm20@example.com' },
  { id: 'm21', full_name: 'مينا نبيل', phone: '01000000021', year: 'الثالثة', department: 'ألسن', status: 'accepted', photo_path: null, birth_date: '2004-04-14', gender: 'ولد', created_at: iso(-20), graduated_year: null, section: 'الشعبة العلمية', email: 'm21@example.com' },
  { id: 'm22', full_name: 'مارينا سمير', phone: '01000000022', year: 'الرابعة', department: 'علوم', status: 'new', photo_path: null, birth_date: '2005-08-21', gender: 'بنت', created_at: iso(-19), graduated_year: null, section: 'الشعبة الأدبية', email: 'm22@example.com' },
  { id: 'm23', full_name: 'بيشوي شريف', phone: '01000000023', year: 'الرابعة', department: 'حاسبات', status: 'new', photo_path: null, birth_date: '2006-01-30', gender: 'ولد', created_at: iso(-18), graduated_year: null, section: 'الشعبة العلمية', email: 'm23@example.com' },
  { id: 'm24', full_name: 'مينا هاني', phone: '01000000024', year: 'الرابعة', department: 'آداب', status: 'new', photo_path: null, birth_date: '2003-05-27', gender: 'بنت', created_at: iso(-17), graduated_year: null, section: 'الشعبة الأدبية', email: 'm24@example.com' }
]
data.members = seededMembers

// الأمناء (جدول staff بالميل فقط) + طلبات الخدام
data.staff = [
  { email: 'admin@example.com' },
  { email: 'magd.sedhom@example.com' },
  { email: 'nader.fahmy@example.com' },
]
data.servant_requests = [
  { id: 'sr1', full_name: 'مينا صفوت', phone: '01000000012', email: 'mina.s@example.com', status: 'new', created_at: iso(-2), note: 'خادم ابتدائي' },
  { id: 'sr2', full_name: 'كيرلس نبيل', phone: '01000000011', email: 'kyrillos@example.com', status: 'new', created_at: iso(-3), note: 'خادم إعدادي' },
  { id: 'sr3', full_name: 'دميانة رشدي', phone: '01000000019', email: 'damiana@example.com', status: 'new', created_at: iso(-5), note: 'خادمة ثانوي' },
]

// كود حضور مفتوح لفعالية e1 + 18 حاضر من 24
data.attendance_cfg = [{ event_id: 'e1', is_open: true, open_until: new Date(Date.now() + 42 * 60000).toISOString(), require_code: true, code: '482913' }, { event_id: 'e2' }, { event_id: 'e3' }]
data.attendance = []
// 18 حاضر + 2 بعذر في الجلسة المفتوحة e1 (عشان مفيش صفر على الشاشة)
;(function () {
  const ids = data.members.filter((m) => !m.graduated_year).slice(0, 20).map((m) => m.id)
  ids.forEach((id, i) => {
    data.attendance.push({ event_id: 'e1', member_id: id, status: i < 18 ? 'present' : 'excused', method: 'code', marked_by: 'admin@example.com', at: new Date(Date.now() - 1800e3).toISOString() })
  })
})()
for (let i = 1; i <= 18; i++) data.attendance.push({ event_id: 'e1', member_id: 'm' + i, status: 'present', method: 'code', at: iso(0) })
data.attendance.push({ event_id: 'e1', member_id: 'm19', status: 'excused', method: 'manual', at: iso(0) })
data.attendance.push({ event_id: 'e1', member_id: 'm20', status: 'excused', method: 'manual', at: iso(0) })
for (let i = 1; i <= 16; i++) data.attendance.push({ event_id: 'e2', member_id: 'm' + i, status: 'present', method: 'code', at: iso(-19) })
for (let i = 1; i <= 14; i++) data.attendance.push({ event_id: 'e3', member_id: 'm' + i, status: 'present', method: 'code', at: iso(-61) })

// الافتقاد: 6 صفوف، منهم 3 «مردش»
data.follow_state = [
  { member_id: 'm4', status: 'no_answer' }, { member_id: 'm7', status: 'no_answer' }, { member_id: 'm9', status: 'no_answer' },
  { member_id: 'm2', status: 'talked' }, { member_id: 'm5', status: 'talked' }, { member_id: 'm13', status: 'needs_follow' },
]
data.notes = [
  { id: 'n1', member_id: 'm4', kind: 'no_answer', note: 'اتصلت مرتين ومردش، هحاول تاني الأسبوع الجاي', created_at: iso(-1), by: 'admin@example.com' },
  { id: 'n2', member_id: 'm7', kind: 'no_answer', note: 'بعت رسالة واتساب ومردش لحد دلوقتي', created_at: iso(-2), by: 'admin@example.com' },
  { id: 'n3', member_id: 'm9', kind: 'no_answer', note: 'الرقم مقفول، هكلمه في الاجتماع', created_at: iso(-3), by: 'admin@example.com' },
  { id: 'n4', member_id: 'm2', kind: 'talked', note: 'اتكلمنا وهو هيرجع يحضر من الأسبوع الجاي', created_at: iso(-2), by: 'admin@example.com' },
  { id: 'n5', member_id: 'm5', kind: 'talked', note: 'زيارة في البيت وكانت كويسة', created_at: iso(-5), by: 'admin@example.com' },
  { id: 'n6', member_id: 'm13', kind: 'needs_follow', note: 'محتاج متابعة في الدراسة', created_at: iso(-4), by: 'admin@example.com' },
]

// التدريب والتاسكات: 2 تاسكات، واحد مسلّم بدرجة 9/10
data.training_items = [
  { id: 't1', title: 'أساسيات الخدمة', due_at: iso(3), assignment: 'all', created_at: iso(-4) },
  { id: 't2', title: 'طريقة الافتقاد', due_at: iso(9), assignment: 'all', created_at: iso(-2) },
]
data.training_submissions = [
  { id: 'ts1', item_id: 't1', member_id: 'm12', submitted_at: iso(0), done_at: iso(0), score: 9, total: 10 },
]

// غرامتين
data.fines = [
  { id: 'fn1', member_id: 'm11', amount: 25, reason: 'تأخير في الخلوة', created_at: iso(-3), paid: false, date: dateOnly(-3) },
  { id: 'fn2', member_id: 'm16', amount: 50, reason: 'غياب بدون عذر', created_at: iso(-9), paid: false, date: dateOnly(-9) },
]

// مسابقة واحدة بـ12 مشارك و3 فايزين
data.quiz_results = [
  { id: 'qr1', name: 'كيرلس سمير', score: 18, total: 20, score_mcq: 14, score_tf: 4, seconds: 512, created_at: iso(-6) },
  { id: 'qr2', name: 'مارينا عاطف', score: 17, total: 20, score_mcq: 13, score_tf: 4, seconds: 548, created_at: iso(-6) },
  { id: 'qr3', name: 'مينا صفوت', score: 16, total: 20, score_mcq: 12, score_tf: 4, seconds: 601, created_at: iso(-6) },
  { id: 'qr4', name: 'مريم فايز', score: 14, total: 20, score_mcq: 11, score_tf: 3, seconds: 640, created_at: iso(-6) },
  { id: 'qr5', name: 'بيشوي سمير', score: 13, total: 20, score_mcq: 10, score_tf: 3, seconds: 655, created_at: iso(-6) },
  { id: 'qr6', name: 'ديفيد سمير', score: 12, total: 20, score_mcq: 9, score_tf: 3, seconds: 700, created_at: iso(-6) },
  { id: 'qr7', name: 'ماري ممدوح', score: 12, total: 20, score_mcq: 9, score_tf: 3, seconds: 712, created_at: iso(-6) },
  { id: 'qr8', name: 'بيتر راضي', score: 11, total: 20, score_mcq: 8, score_tf: 3, seconds: 730, created_at: iso(-6) },
  { id: 'qr9', name: 'يوستينا مجدي', score: 10, total: 20, score_mcq: 8, score_tf: 2, seconds: 744, created_at: iso(-6) },
  { id: 'qr10', name: 'شنودة فتحي', score: 9, total: 20, score_mcq: 7, score_tf: 2, seconds: 760, created_at: iso(-6) },
  { id: 'qr11', name: 'كيرلس مجدي', score: 8, total: 20, score_mcq: 6, score_tf: 2, seconds: 775, created_at: iso(-6) },
  { id: 'qr12', name: 'مارتينا هاني', score: 7, total: 20, score_mcq: 5, score_tf: 2, seconds: 790, created_at: iso(-6) },
]
data.quiz_attempts = data.quiz_results.map((r) => ({ id: 'qa-' + r.id, quiz_id: 'q1', name: r.name, score: r.score, total: r.total, created_at: r.created_at }))
const comp2 = data.competitions.find((c) => c.id === 'c2')
if (comp2) comp2.winners = 'كيرلس سمير (١٨/٢٠) · مارينا عاطف (١٧/٢٠) · مينا صفوت (١٦/٢٠)'

// تصويت بـ47 صوت
data.polls = [{ id: 'pl1', question: 'تحب رحلة الشهر الجاي تكون فين؟', active: true, created_at: iso(-3) }]
data.poll_options = [
  { id: 'po1', poll_id: 'pl1', label: 'دير مارمينا', votes: 19 },
  { id: 'po2', poll_id: 'pl1', label: 'دير الأنبا بيشوي', votes: 14 },
  { id: 'po3', poll_id: 'pl1', label: 'يوم ترفيهي في المدينة', votes: 9 },
  { id: 'po4', poll_id: 'pl1', label: 'رحلة الغردقة', votes: 5 },
]
data.poll_votes = (() => {
  const out = []
  const dist = [['po1', 19], ['po2', 14], ['po3', 9], ['po4', 5]]
  let n = 0
  dist.forEach(([oid, c]) => { for (let i = 0; i < c; i++) out.push({ id: 'v' + (++n), poll_id: 'pl1', option_id: oid, member_id: 'm' + ((n % 24) + 1), created_at: iso(-2) }) })
  return out
})()

// طلبات صلاة: واحدة باسم وواحدة بدون اسم + اقتراحين + تهنئة + ستوري
data.prayers = [
  { id: 'p1', name: null, body: 'صلوا من أجل امتحانات الكلية', status: 'new', created_at: iso(-1) },
  { id: 'p2', name: 'بيشوي سمير', body: 'ربنا يشفيني ويقومني بالسلامة', status: 'new', created_at: iso(-2) },
]
data.suggestions = [
  { id: 'sg1', body: 'نعمل يوم روحاني للشباب كل شهر', created_at: iso(-4) },
  { id: 'sg2', body: 'نخلي الافتقاد مرة كل أسبوعين بدل الشهر', created_at: iso(-6) },
]
data.greetings = [{ id: 'gr1', member_id: 'm2', occasion: 'birthday', body: 'كل سنة وانت طيب يا بيشوي', created_at: iso(-1), sent: true }]
data.story_posts = [{ id: 'sp1', kind: 'image', caption: 'اجتماع الأسرة النهاردة', views: 23, hearts: 9, created_at: iso(0), image_path: null }]

// باقي الشاشات
data.forms = [
  { id: 'f1', title: 'استمارة رحلة الشهر', active: true, fields: [], created_at: iso(-4) },
  { id: 'f2', title: 'تسجيل خدمة الصيف', active: true, fields: [], created_at: iso(-9) },
]
data.form_responses = [
  { id: 'fr1', form_id: 'f1', member_id: 'm2', created_at: iso(-1) },
  { id: 'fr2', form_id: 'f1', member_id: 'm5', created_at: iso(-1) },
]
data.verses = [
  { id: 'v1', text: 'الرَّبُّ نُورِي وَخَلاَصِي، مِمَّنْ أَخَافُ؟', ref: 'مزمور 27: 1' },
  { id: 'v2', text: 'اَلرَّبُّ رَاعِيَّ فَلاَ يُعْوِزُنِي شَيْءٌ.', ref: 'مزمور 23: 1' },
  { id: 'v3', text: 'تَعَالَوْا إِلَيَّ يَا جَمِيعَ الْمُتْعَبِينَ.', ref: 'متى 11: 28' },
]
data.verse_cats = [{ id: 'vc1', title: 'تعزية' }, { id: 'vc2', title: 'رجاء' }]
data.daily_questions = [{ id: 'dq1', question: 'مين اللي بنى الفلك؟', options: ['نوح', 'موسى', 'داود', 'إبراهيم'], answer: 0 }]
data.bible_stories = [
  { id: 'b1', title: 'الابن الضال', ref: 'لوقا ١٥', summary: 'رجع الابن لتاني مرة لبيت أبوه، والأب استقبله بالفرح.', lesson: 'الرجوع', day: dateOnly(0), created_at: iso(-2) },
  { id: 'b2', title: 'السامري الصالح', ref: 'لوقا ١٠', summary: 'واحد غريب ساعد اللي كان واقع على الطريق.', lesson: 'الرحمة', day: dateOnly(-1), created_at: iso(-5) },
]
data.family_people = [
  { id: 'fp1', name: 'أبونا مقار', role: 'كاهن الأسرة', phone: null },
  { id: 'fp2', name: 'ماجد صبحي', role: 'أمين الأسرة', phone: '01000000099' },
  { id: 'fp3', name: 'نادر فهمي', role: 'أمين مساعد', phone: '01000000098' },
]
data.site_settings = [
  { key: 'hide_about', value: '0' }, { key: 'hide_first', value: '0' }, { key: 'hide_contact', value: '0' }, { key: 'hide_forms', value: '0' },
]
data.staff_requests = []
data.device_requests = [
  { id: 'dr1', full_name: 'كيرلس سمير', created_at: iso(-1) },
  { id: 'dr2', full_name: 'مارينا عاطف', created_at: iso(-2) },
]
data.push_subscriptions = []
data.birthday_posts = []
data.birthday_poster_viewers = []
data.birthday_wishes = [
  { id: 'bw1', member_id: 'm2', body: 'كل سنة وانت طيب يا بيشوي', hearts: 4, created_at: iso(0) },
]
data.occasions = [
  { id: 'oc1', title: 'عيد الأسرة', emoji: '🎉', enabled: true, month: 12, day: 20 },
  { id: 'oc2', title: 'عيد الميلاد المجيد', emoji: '🎄', enabled: true, month: 12, day: 25 },
  { id: 'oc3', title: 'رأس السنة', emoji: '✨', enabled: true, month: 1, day: 1 },
]
data.countdown_cfg = [{ key: 'occasions', on: true }, { key: 'birthdays', on: true }]
data.greeting_occasions = [
  { id: 'go1', name: 'عيد الميلاد المجيد', sort: 1 },
  { id: 'go2', name: 'رأس السنة', sort: 2 },
  { id: 'go3', name: 'عيد القيامة', sort: 3 },
]
// 18 من الـ24 ليهم صورة (أفاتار حرفي) — يبقى «6 من غير صورة» بدل 24
data.members.forEach((m, i) => { if (i < 18 && !m.photo_path) m.photo_path = 'av/' + m.id + '.jpg' })

// متخرجين (3) — خارج الـ24 النشطين، عشان الرقم يبقى 24/21/3/3
data.members.push(
  { id: 'g1', full_name: 'فادي ممدوح', phone: '01000000031', year: 'الرابعة', department: 'هندسة', status: 'accepted', photo_path: null, birth_date: '2002-04-19', gender: 'ولد', created_at: iso(-800), graduated_year: 2024, section: 'الشعبة العلمية', email: 'g1@example.com' },
  { id: 'g2', full_name: 'مارك رأفت', phone: '01000000032', year: 'الرابعة', department: 'تجارة', status: 'accepted', photo_path: null, birth_date: '2002-09-05', gender: 'ولد', created_at: iso(-770), graduated_year: 2025, section: 'الشعبة الأدبية', email: 'g2@example.com' },
  { id: 'g3', full_name: 'سارة نبيل', phone: '01000000033', year: 'الرابعة', department: 'صيدلة', status: 'accepted', photo_path: null, birth_date: '2003-01-23', gender: 'بنت', created_at: iso(-760), graduated_year: 2025, section: 'الشعبة العلمية', email: 'g3@example.com' },
)


// ---------------------------------------------------------------------------
// بيانات مميزات الأسرة (تجريبية بالكامل — أسماء مخترعة)
// ---------------------------------------------------------------------------
const mk = (d) => new Date(now + d * day).toISOString()
data.staff.push({ email: 'sara.fouad@example.com' }, { email: 'mina.safwat@example.com' })
data.staff_requests = [
  { email: 'admin@example.com', full_name: 'ماجد صبحي' },
  { email: 'sara.fouad@example.com', full_name: 'سارة فؤاد' },
  { email: 'mina.safwat@example.com', full_name: 'مينا صفوت' },
]
data.follow_state = [
  { member_id: 'm2', assigned_email: 'admin@example.com', status: 'talked', next_at: dateOnly(1), updated_at: iso(-3) },
  { member_id: 'm3', assigned_email: 'admin@example.com', status: null, next_at: dateOnly(-2), updated_at: iso(-9) },
  { member_id: 'm4', assigned_email: 'sara.fouad@example.com', status: 'needs_follow', next_at: dateOnly(1), updated_at: iso(-6) },
  { member_id: 'm5', assigned_email: 'sara.fouad@example.com', status: null, next_at: null, updated_at: iso(-14) },
  { member_id: 'm6', assigned_email: 'mina.safwat@example.com', status: 'no_answer', next_at: null, updated_at: iso(-1) },
]
data.notes = [
  { id: 'n1', member_id: 'm2', kind: 'call', note: 'اتكلمنا وهو تمام', created_at: iso(-2) },
  { id: 'n2', member_id: 'm4', kind: 'wa', note: 'مردش، هحاول تاني', created_at: iso(-4) },
  { id: 'n3', member_id: 'm6', kind: 'call', note: 'مشغول', created_at: iso(-12) },
  { id: 'n4', member_id: 'm3', kind: 'visit', note: 'زيارة', created_at: iso(-11) },
]
data.servant_tasks = [
  { id: 't1', title: 'تجهيز أسئلة مسابقة سفر التثنية', description: '٢٠ سؤال اختياري', deadline: mk(1) },
  { id: 't2', title: 'تقرير افتقاد الفرقة الأولى', description: '', deadline: mk(-2) },
  { id: 't3', title: 'ترتيب رحلة الدير', description: '', deadline: mk(9) },
]
data.servant_submissions = []
data.gallery_photos = [
  { id: 'gp1', image_path: 'gallery/1.jpg', caption: 'يوم أسرة أكتوبر', created_at: iso(-20) },
  { id: 'gp2', image_path: 'gallery/2.jpg', caption: 'يوم أسرة أكتوبر', created_at: iso(-20) },
  { id: 'gp3', image_path: 'gallery/3.jpg', caption: 'يوم أسرة أكتوبر', created_at: iso(-20) },
  { id: 'gp4', image_path: 'gallery/4.jpg', caption: 'رحلة دير مارمينا', created_at: iso(-9) },
  { id: 'gp5', image_path: 'gallery/5.jpg', caption: 'رحلة دير مارمينا', created_at: iso(-9) },
  { id: 'gp6', image_path: 'gallery/6.jpg', caption: 'رحلة دير مارمينا', created_at: iso(-9) },
]
data.forms = [
  { id: 'f1', title: 'خلوة الربيع', description: '٣ أيام في دير مارمينا — الأماكن محدودة', fields: [], show_on_site: true, active: true, created_at: iso(-4) },
  { id: 'f2', title: 'استمارة بيانات الأعضاء الجدد', description: '', fields: [], show_on_site: true, active: true, created_at: iso(-30) },
]
// حضور الشهر الحالي (للترتيب ولوحة الأرقام)
;(function () {
  const start = new Date()
  start.setDate(1)
  const ids = data.members.filter((m) => !m.graduated_year).slice(0, 12).map((m) => m.id)
  ids.forEach((id, i) => {
    const n = Math.max(1, 10 - i)
    for (let k = 0; k < n; k++) {
      const d = new Date(start.getTime() + k * 2 * day)
      if (d.getTime() > now) break
      const status = i >= 5 && k < 3 ? 'absent' : 'present'
      data.attendance.push({ event_id: 'e1', member_id: id, status, method: 'code', at: d.toISOString() })
    }
  })
})()
const monthK = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }).slice(0, 7)
const boardDemo = {
  month: monthK,
  at: new Date().toISOString(),
  rows: [
    { i: 1, n: 'بيشوي سمير', p: 140, pres: 12, quiz: 20 },
    { i: 2, n: 'كيرلس سمير', p: 120, pres: 10, quiz: 20 },
    { i: 3, n: 'مارينا عاطف', p: 90, pres: 8, quiz: 10 },
    { i: 4, n: 'مينا رأفت', p: 60, pres: 6, quiz: 0 },
    { i: 5, n: 'دميانة صابر', p: 40, pres: 4, quiz: 0 },
  ],
}
data.site_settings.push(
  { key: 'ft_board', value: '1' },
  { key: 'ft_remind', value: '1' },
  { key: 'ft_assign', value: '1' },
  { key: 'ft_numbers', value: '1' },
  { key: 'ft_bday', value: '1' },
  { key: 'ft_card', value: '1' },
  { key: 'ft_daily', value: '1' },
  { key: 'ft_miss', value: '1' },
  { key: 'ft_trips', value: '1' },
  { key: 'ft_album', value: '1' },
  { key: 'ft_cert', value: '1' },
  { key: 'ft_miss_n', value: '3' },
  { key: 'ft_board_top', value: '5' },
  { key: 'ft_board_att', value: '10' },
  { key: 'ft_board_quiz', value: '1' },
  { key: 'ft_remind_days', value: '1' },
  { key: 'ft_bday_days', value: '1' },
  { key: 'board_cache', value: JSON.stringify(boardDemo) },
  { key: 'trip_cfg', value: JSON.stringify({ f1: { places: 40, kind: 'khulwa' } }) },
  { key: 'trip_cache', value: JSON.stringify({ f1: 27 }) },
  { key: 'ft_pin', value: '1' },
  { key: 'ft_pin_tabs', value: 'fu,fn,pm,stf,num' },
  { key: 'admin_pin', value: "{\"v\":1,\"iters\":1000,\"salt\":\"ftn+OgldcJh/pFbg+Gl1gQ==\",\"hash\":\"4864d974c05096df589ba06bb606c1dd04d010724e0717338704946edc26d8c8\",\"len\":\"6\"}" },
)

const adminMe = {
  id: 'a1', full_name: 'ماجد صبحي', phone: '01000000099', year: null, department: null,
  status: 'accepted', photo_path: null, birth_date: '1994-06-02', gender: 'ولد',
  created_at: iso(-400), graduated_year: null, email: 'admin@example.com', section: null,
}

const rpc = {
  att_set: (a) => {
    if (!data.attendance_cfg) data.attendance_cfg = []
    let row = data.attendance_cfg.find((x) => x.event_id === a.p_event)
    const code = String(100000 + Math.floor(Math.random() * 899999))
    if (!row) { row = { event_id: a.p_event }; data.attendance_cfg.push(row) }
    row.is_open = !!a.p_open
    row.open_until = new Date(Date.now() + (a.p_minutes || 30) * 60000).toISOString()
    row.require_code = !!a.p_require_code
    row.code = code
    return code
  },
  staff_entry_requests: () => data.members.filter((m) => m.status === 'new').map((m) => m.id),
  staff_linked_members: () => ['m1', 'm2', 'm5'],
  staff_member_activity_v2: () => [
    { member_id: 'm1', last_ping: new Date(Date.now() - 40000).toISOString(), device: 'iPhone', away: false },
    { member_id: 'm2', last_ping: new Date(Date.now() - 3 * 3600e3).toISOString(), device: 'Android', away: true },
    { member_id: 'm5', last_ping: new Date(Date.now() - 26 * 3600e3).toISOString(), device: 'Android', away: true },
  ],
  staff_device_requests: () => data.device_requests || [],
  staff_approve_member: (a) => { const m = data.members.find((x) => x.id === a.p_id); if (m) m.status = 'accepted'; return 'ok' },
  staff_approve_requests: () => { data.members.forEach((m) => { if (m.status === 'new') m.status = 'accepted' }); return 'ok' },
  staff_approve_all_members: () => { data.members.forEach((m) => { m.status = 'accepted' }); return 'ok' },
  staff_logout_member: () => 'ok',
  staff_release_device: () => 'ok',
  staff_linked_members_after: () => ['m1','m5'],
  staff_decide_device: (a) => { data.device_requests = (data.device_requests || []).filter((x) => x.id !== a.p_id); return 'ok' },
  servant_list: () => data.servant_requests || [],
  servant_code_status: () => false,
  servant_gate_state: () => new Date(Date.now() + 7 * 864e5).toISOString(),
  servant_decide_pw: (a) => { const r = (data.servant_requests || []).find((x) => x.id === a.p_id); if (r) r.status = a.p_ok ? 'approved' : 'rejected'; return 'ok' },
  servant_set_pw: () => 'ok',
  servant_request: () => 'ok',
  fines_list: () => ({ r: 'ok', rows: (data.fines || []).map((f) => {
    const m = data.members.find((x) => x.id === f.member_id) || {}
    return { id: f.id, email: (m.email || 'member@example.com'), name: m.full_name || 'عضو', amount: f.amount, reason: f.reason, date: f.date, paid: !!f.paid }
  }), total: (data.fines || []).reduce((a, f) => a + (+f.amount || 0), 0) }),
  fines_add: () => 'ok',
  servant_set_code_pw: () => 'ok',
  perms_set: () => 'ok',
  page_pass_has: (a) => ['tk', 'sv'].includes(a && a.p_tab),
  training_track: (a) => ({ r: 'ok', rows: [
    { email: 'kirlos@example.com', name: 'كيرلس سمير', submitted_at: new Date(Date.now() - 26 * 3600e3).toISOString(), grade: 9, note: 'ممتاز، راجع الآية الأخيرة', body: 'خلصت التدريب وطبّقته مع 3 أعضاء.', sub_id: 's1' },
    { email: 'mina@example.com', name: 'مينا صفوت', done_at: new Date(Date.now() - 40 * 3600e3).toISOString(), sub_id: null },
    { email: 'peter@example.com', name: 'بيتر راضي', submitted_at: null, done_at: null, sub_id: null },
  ] }),
  training_review: () => 'ok',
  story_admin: () => [
    { id: 'sp1', kind: 'text', text: 'اجتماع الأسرة النهاردة ٧ م في قاعة الكنيسة، متنسوش تجيبوا الكتاب المقدس ❤️', caption: null, media_path: null, bg: '#1d2b4f', created_at: new Date(Date.now() - 3 * 3600e3).toISOString(), expires_at: new Date(Date.now() + 21 * 3600e3).toISOString(), views: 23, hearts: 9,
      viewers: [{ name: 'مينا جورج' }, { name: 'كيرلس سمير' }, { name: 'مارينا عاطف' }, { name: 'بيشوي سمير' }, { name: 'مريم فايز' }, { name: 'بيتر راضي' }, { name: 'يوستينا مجدي' }],
      replies: [{ name: 'كيرلس سمير', body: 'ربنا يبارك الخدمة 🙏', hearts: 2 }] },
    { id: 'sp2', kind: 'image', text: null, caption: 'لحظة من اجتماع الأسبوع اللي فات', media_path: 'st/sp2.jpg', bg: null, created_at: new Date(Date.now() - 26 * 3600e3).toISOString(), expires_at: new Date(Date.now() + 18 * 3600e3).toISOString(), views: 18, hearts: 6,
      viewers: [{ name: 'مينا جورج' }, { name: 'سارة جمال' }, { name: 'مينا صفوت' }], replies: [] },
  ],
  story_mine_stats: () => [],
  purge_stories: () => 0,
  training_pw_check: () => 'ok',
  training_servants: () => ({ r: 'ok', rows: [{ email: 'kirlos@example.com', name: 'كيرلس سمير' }, { email: 'mina@example.com', name: 'مينا صفوت' }] }),
  training_delete: () => 'ok',
  training_save: () => 'ok',
  fines_status: () => true,
  fines_list: () => ({ r: 'ok', rows: (data.fines || []).map((f) => {
    const m = data.members.find((x) => x.id === f.member_id) || {}
    return { id: f.id, email: (m.email || 'member@example.com'), name: m.full_name || 'عضو', amount: f.amount, reason: f.reason, date: f.date, paid: !!f.paid }
  }), total: (data.fines || []).reduce((a, f) => a + (+f.amount || 0), 0) }),
  fines_add: () => 'ok',
  fines_update: () => 'ok',
  page_pass_list: () => ['trn', 'fn', 'tk', 'sv'].map((t) => ({ tab: t, has: true })),
  page_pw_verify: (a) => !!(a && a.p_pass === '1234'),
  page_pass_set: () => 'ok',
  page_pass_clear: () => 'ok',
  perms_list: () => ({ r: 'ok', rows: [
    { email: 'kirlos@example.com', name: 'كيرلس سمير', tabs: ['mem', 'att', 'fol', 'trn', 'fn'] },
    { email: 'mina@example.com', name: 'مينا صفوت', tabs: ['mem', 'att'] },
    { email: 'peter@example.com', name: 'بيتر راضي', tabs: ['mem'] },
  ] }),

  my_member: MODE === 'auth' ? [] : [MODE === 'admin' ? adminMe : MODE === 'pending' ? { ...me, status: 'new' } : me],
  my_entry_ok: true,
  my_perms: {},
  my_fines: [],
  my_greetings: [],
  my_posters: data.member_posters,
  my_dq_stats: { total: 120, rank: 3, players: 24 },
  is_staff: () => MODE === 'admin' || staffAfterLogin,
  is_amin: () => MODE === 'admin' || staffAfterLogin,
  member_enter_pw: (a) => (/badpw/.test(location.search) ? 'bad_password' : 'ok'),
  member_enter: 'ok',
  member_ping: 'ok',
  verse_of_day: data.verses,
  story_of_day: data.bible_stories,
  story_list: data.bible_stories,
  story_text: [
    { verse: 11, text: 'وَقَالَ: إِنْسَانٌ كَانَ لَهُ ابْنَانِ.' },
    { verse: 12, text: 'فَقَالَ الأَصْغَرُ لأَبِيهِ: يَا أَبِي أَعْطِنِي الْقِسْمَ الَّذِي يَخُصُّنِي مِنَ الْمَالِ. فَقَسَمَ بَيْنَهُمَا مَعِيشَتَهُ.' },
    { verse: 13, text: 'وَبَعْدَ أَيَّامٍ لَيْسَتْ بِكَثِيرَةٍ جَمَعَ الابْنُ الأَصْغَرُ كُلَّ شَيْءٍ وَسَافَرَ إِلَى كُورَةٍ بَعِيدَةٍ، وَهُنَاكَ بَذَّرَ مَالَهُ بِعِيشَةٍ مُسْرِفَةٍ.' },
    { verse: 17, text: 'فَأَتَى إِلَى نَفْسِهِ وَقَالَ: كَمْ مِنْ أَجِيرٍ لأَبِي يَفْضُلُ عَنْهُ الْخُبْزُ وَأَنَا أَهْلِكُ جُوعًا!' },
    { verse: 20, text: 'فَقَامَ وَجَاءَ إِلَى أَبِيهِ. وَإِذْ كَانَ لَمْ يَزَلْ بَعِيدًا رَآهُ أَبُوهُ فَتَحَنَّنَ وَرَكَضَ وَوَقَعَ عَلَى عُنُقِهِ وَقَبَّلَهُ.' },
  ],
  story_mine_stats: [],
  att_open: events.filter((e) => e.event_date >= dateOnly(-1)).map((e) => ({ ...e, status: null })),
  att_open_all: events.map((e) => ({ ...e, status: null })),
  att_mine: attMine,
  att_checkin: 'ok',
  birthdays_upcoming: [
    { member_id: 'm3', full_name: 'كيرلس سمير', birth_date: dateOnly(6), days: 6 },
    { member_id: 'm4', full_name: 'مارينا عاطف', birth_date: dateOnly(12), days: 12 },
  ],
  birthdays_today: [{ member_id: 'm2', full_name: 'بيشوي سمير', birth_date: dateOnly(0), days: 0 }],
  birthday_board: [
    { member_id: 'm2', name: 'بيشوي سمير', birth_date: dateOnly(0), photo_path: null, wish_count: 7 },
    { member_id: 'm3', name: 'كيرلس سمير', birth_date: dateOnly(0), photo_path: null, wish_count: 3 },
    { member_id: 'm5', name: 'مارينا عاطف', birth_date: dateOnly(0), photo_path: null, wish_count: 1 },
  ],
  birthday_wishes_list_v2: [{ id: 'w1', member_id: 'm2', body: 'كل سنة وانت طيب', hearts: 3, mine: false }],
  birthday_wish_add: 'ok',
  birthday_wish_heart: { ok: true },
  daily_today: { id: 'dq1', category: 'religious', kind: 'mc' },
  daily_open: {
    status: 'ok', now: new Date().toISOString(), expires_at: new Date(Date.now() + 30000).toISOString(),
    question: 'مين اللي بنى الفلك؟', options: ['نوح', 'موسى', 'داود', 'إبراهيم'], kind: 'mc', category: 'religious', qpoints: 10,
  },
  daily_answer: { status: 'ok', correct: 0, is_correct: true, seconds: 6, points: 10 },
  quiz_taken2: false,
  quiz_start: [{ s_limit: 30, s_now: new Date().toISOString(), s_at: new Date().toISOString() }],
  quiz_get: data.quiz_questions,
  quiz_submit: [{ score: 8, total: 10 }],
  quiz_taken: false,
  lib_ratings: [],
  lib_top: [],
  lib_stats: [],
  lib_readers: [],
  poll_results: [],
  greetings_seen: true,
  servant_code_status: {},
  page_pass_has: false,
  page_pass_list: [],
  link_my_member: 'ok',
  link_my_member_checked: 'ok',
  staff_ensure_profile: null,
  promote_academic_year: null,
}

const ok = (t) => ({ data: data[t] || [], error: null, count: (data[t] || []).length })

function builder(table) {
  const self = {}
  const st = { op: 'select', payload: null, filters: [] }
  const noop = ['select', 'order', 'limit', 'range', 'filter', 'match', 'contains', 'csv', 'abortSignal', 'neq', 'in', 'is', 'not', 'or', 'gte', 'lte', 'gt', 'lt', 'ilike', 'like']
  noop.forEach((k) => { self[k] = () => self })
  self.eq = (c, v) => { st.filters.push([c, v]); return self }
  self.insert = (q) => { st.op = 'insert'; st.payload = q; return self }
  self.update = (q) => { st.op = 'update'; st.payload = q; return self }
  self.upsert = (q) => { st.op = 'upsert'; st.payload = q; return self }
  self.delete = () => { st.op = 'delete'; return self }
  const hit = (r) => st.filters.every(([c, v]) => String(r[c]) === String(v))
  const uid = () => 'x' + Math.random().toString(36).slice(2, 10)
  const run = () => {
    if (!data[table]) data[table] = []
    const rows = data[table]
    if (st.op === 'insert' || st.op === 'upsert') {
      const list = Array.isArray(st.payload) ? st.payload : [st.payload]
      const out = []
      for (const src of list) {
        const row = { id: src.id || uid(), created_at: src.created_at || new Date().toISOString(), ...src }
        const i = rows.findIndex((x) => x.id && x.id === row.id)
        if (i >= 0) rows[i] = { ...rows[i], ...row }
        else rows.push(row)
        out.push(row)
      }
      return { data: out, error: null, count: out.length }
    }
    if (st.op === 'update') {
      let n = 0
      rows.forEach((r) => { if (hit(r)) { Object.assign(r, st.payload); n++ } })
      return { data: null, error: null, count: n }
    }
    if (st.op === 'delete') {
      let n = 0
      for (let i = rows.length - 1; i >= 0; i--) if (hit(rows[i])) { rows.splice(i, 1); n++ }
      return { data: null, error: null, count: n }
    }
    const out = rows.filter(hit)
    return { data: out, error: null, count: out.length }
  }
  self.maybeSingle = () => Promise.resolve({ data: (run().data || [])[0] || null, error: null })
  self.single = () => Promise.resolve({ data: (run().data || [])[0] || null, error: null })
  self.then = (res) => Promise.resolve(run()).then(res)
  return self
}

// وضع auth: جلسة مجهولة زي التطبيق الحقيقي، بس من غير عضو مربوط — عشان تظهر شاشة الدخول بالاسم والرقم
// الأوضاع: member | pending | auth | admin — وضع admin بيدخل لوحة الأمين من غير باسورد
let staffAfterLogin = false
let authCb = null
const session = { user: { id: MODE === 'pending' ? 'u2' : MODE === 'auth' ? 'u0' : MODE === 'admin' ? 'u9' : 'u1', email: MODE === 'auth' ? null : MODE === 'admin' ? 'admin@example.com' : 'demo@example.com' }, access_token: 'demo' }

export const isConfigured = true
export const supabase = {
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    getUser: async () => ({ data: { user: session?.user || null }, error: null }),
    onAuthStateChange: (cb) => { authCb = cb; return { data: { subscription: { unsubscribe() { authCb = null } } } } },
    signInAnonymously: async () => ({ data: { session }, error: null }),
    signInWithPassword: async () => { staffAfterLogin = true; if (authCb) setTimeout(() => authCb('SIGNED_IN', session), 30); return { data: { session }, error: null } },
    signInWithOtp: async () => ({ data: {}, error: null }),
    verifyOtp: async () => ({ data: { session }, error: null }),
    signOut: async () => ({ error: null }),
    signUp: async () => (/suberr/.test(location.search) ? { data: {}, error: { message: 'Error sending confirmation email' } } : { data: {}, error: null }),
  },
  from: builder,
  rpc: async (name, args) => {
    const v = rpc[name]
    if (typeof v === 'function') {
      try { return { data: v(args || {}), error: null } } catch (e) { return { data: null, error: { message: String((e && e.message) || e) } } }
    }
    return { data: name in rpc ? v : [], error: null }
  },
  storage: {
    from: () => ({
      createSignedUrl: async (_p) => ({ data: { signedUrl: signedFor(_p) }, error: null }),
      createSignedUrls: async (list) => ({ data: (list || []).map((x) => ({ path: x, signedUrl: signedFor(x) })), error: null }),
      getPublicUrl: (p) => ({ data: { publicUrl: photoFor(p) } }),
      download: async (p) => ({ data: new Blob([avatarSvg(p)], { type: 'image/svg+xml' }), error: null }),
      upload: async () => ({ data: {}, error: null }),
      remove: async () => ({ data: {}, error: null }),
      list: async () => ({ data: [], error: null }),
    }),
  },
  channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}), unsubscribe: () => {} }),
}
