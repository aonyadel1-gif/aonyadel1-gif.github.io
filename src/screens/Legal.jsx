import { Head } from './Main.jsx'
import { useStore } from '../lib/store.jsx'

const UPDATED_AR = 'آخر تحديث: نوفمبر 2026'
const UPDATED_EN = 'Last updated: November 2026'

const PRIVACY = [
  { title: 'البيانات التي نجمعها', items: [
    'بيانات التسجيل في الأسرة: الاسم الكامل، رقم الهاتف، تاريخ الميلاد، النوع، وصورة شخصية إن أُرسلت.',
    'الردود على النماذج والأسئلة اليومية التي تُرسل من التطبيق.',
    'بيانات الإشعارات: رابط الجهاز المشترك في الإشعارات فقط، دون أي بيانات شخصية.',
  ] },
  { title: 'استخدام البيانات', items: [
    'تنظيم خدمة الأسرة والتواصل مع الأعضاء.',
    'عرض بوسترات أعياد الميلاد، وإرسال آية اليوم وتنبيه سؤال اليوم للمشتركين.',
  ] },
  { title: 'حماية البيانات', items: [
    'صور الأعضاء تُحفظ في مكان خاص، ولا تظهر لأي زائر.',
    'الدخول إلى لوحة الإدارة محمي بحساب، والبيانات تُعرض للأمناء فقط.',
    'لا نبيع بيانات الأعضاء ولا نشاركها مع أي جهة خارج الأسرة.',
  ] },
  { title: 'الإشعارات', items: ['الإشعارات اختيارية. يمكنك تفعيلها أو إلغاؤها في أي وقت من إعدادات المتصفح أو الهاتف.'] },
  { title: 'حقوقك', items: [
    'يمكنك أن تطلب الاطلاع على بياناتك أو تعديلها أو حذفها بالتواصل مع أمين الأسرة.',
    'يمكنك إلغاء اشتراكك في الإشعارات في أي وقت.',
  ] },
  { title: 'التواصل', items: ['لأي سؤال عن الخصوصية، تواصل مع أمين الأسرة من صفحة "تواصل معنا".'] },
]

const PRIVACY_EN = [
  { title: 'Data we collect', items: [
    'Family registration details: full name, phone number, date of birth, gender, and a photo if you send one.',
    'Answers to the forms and the daily question that are sent from the app.',
    'Notification data: only the device subscription link used for notifications, with no personal data.',
  ] },
  { title: 'How we use the data', items: [
    'Running the family service and staying in touch with members.',
    'Showing birthday posters, and sending the verse of the day and the daily question reminder to subscribers.',
  ] },
  { title: 'Data protection', items: [
    'Member photos are kept in a private place and are not shown to any visitor.',
    'The admin panel is protected by an account, and the data is shown to admins only.',
    'We do not sell member data and do not share it with anyone outside the family.',
  ] },
  { title: 'Notifications', items: ['Notifications are optional. You can turn them on or off at any time from your browser or phone settings.'] },
  { title: 'Your rights', items: [
    'You can ask to see, correct or delete your data by contacting the family admin.',
    'You can turn off notifications at any time.',
  ] },
  { title: 'Contact', items: ['For any question about privacy, contact the family admin from the Contact page.'] },
]

const TERMS = [
  { title: 'استخدام التطبيق', items: [
    'هذا التطبيق لأعضاء أسرة آڤا مينا ولزوارها.',
    'اكتب معلومات صحيحة عن نفسك، ولا تنتحل شخصية غيرك.',
    'لا ترسل كلامًا مسيئًا أو ضارًا أو مزعجًا في الاقتراحات أو طلبات الصلاة.',
  ] },
  { title: 'الحساب', items: [
    'حسابك مسؤوليتك. حافظ على جهازك وبياناتك.',
    'من حق الأمين فك ربط حساب بعضوية إذا رُبط بالخطأ.',
  ] },
  { title: 'المحتوى', items: [
    'المحتوى (الآيات والترانيم والفعاليات) ملك للأسرة، ويُمنع إعادة نشره لأغراض تجارية.',
    'يجوز للأمين تعديل المحتوى أو إزالته في أي وقت.',
  ] },
  { title: 'التطبيق والإشعارات', items: [
    'يعمل التطبيق على المتصفح ويمكن تثبيته على الشاشة الرئيسية. قد نحسّنه أو نغيّر شكله.',
    'الإشعارات اختيارية، ويمكنك إلغاؤها في أي وقت.',
    'يُحدَّث التطبيق بشكل دوري، ولا نضمن أن يعمل كل شيء دائمًا بنسبة 100%.',
  ] },
  { title: 'المسؤولية', items: [
    'يُقدَّم التطبيق "كما هو". الأسرة غير مسؤولة عن أي خسارة ناتجة عن استخدامه.',
    'إن حدثت مشكلة، راسلنا من صفحة "تواصل معنا" وسنحاول حلها.',
  ] },
  { title: 'التعديلات والتواصل', items: [
    'قد نعدّل الشروط، ويسري التعديل فور نشره.',
    'لأي سؤال عن الشروط، تواصل مع أمين الأسرة من صفحة "تواصل معنا".',
  ] },
]

const TERMS_EN = [
  { title: 'Using the app', items: [
    'This app is for the members and visitors of the Ava Mina family.',
    'Give correct information about yourself, and do not pretend to be someone else.',
    'Do not send offensive, harmful or upsetting words in suggestions or prayer requests.',
  ] },
  { title: 'Your account', items: [
    'Your account is your responsibility. Keep your device and your data safe.',
    'The admin may unlink an account from a membership if it was linked by mistake.',
  ] },
  { title: 'Content', items: [
    'The content (verses, hymns, events) belongs to the family, and republishing it for commercial purposes is not allowed.',
    'The admin may edit or remove content at any time.',
  ] },
  { title: 'The app and notifications', items: [
    'The app runs in the browser and can be installed on the home screen. We may improve it or change how it looks.',
    'Notifications are optional, and you can turn them off at any time.',
    'The app is updated regularly, and we cannot guarantee that everything always works 100%.',
  ] },
  { title: 'Liability', items: [
    'The app is provided "as is". The family is not responsible for any loss caused by using it.',
    'If something goes wrong, message us from the Contact page and we will try to fix it.',
  ] },
  { title: 'Changes and contact', items: [
    'We may update the terms, and a change applies as soon as it is published.',
    'For any question about the terms, contact the family admin from the Contact page.',
  ] },
]

function LegalDoc({ title, sections, updated, onBack }) {
  return (
    <div className="scroll">
      <Head onBack={onBack} eyebrow={updated} title={title} />
      <div className="stack gap12">
        {sections.map((s) => (
          <section key={s.title} className="card" style={{ padding: 18 }}>
            <p className="h3" style={{ margin: '0 0 8px', color: 'var(--gold-text)' }}>{s.title}</p>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: 'grid', gap: 8, lineHeight: 1.9 }}>
              {s.items.map((it) => (<li key={it} className="small">{it}</li>))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

export function PrivacyPage({ onBack }) {
  const { lang } = useStore()
  const en = lang === 'en'
  return <LegalDoc title={en ? 'Privacy policy' : 'سياسة الخصوصية'} updated={en ? UPDATED_EN : UPDATED_AR} sections={en ? PRIVACY_EN : PRIVACY} onBack={onBack} />
}
export function TermsPage({ onBack }) {
  const { lang } = useStore()
  const en = lang === 'en'
  return <LegalDoc title={en ? 'Terms of use' : 'شروط الاستخدام'} updated={en ? UPDATED_EN : UPDATED_AR} sections={en ? TERMS_EN : TERMS} onBack={onBack} />
}
