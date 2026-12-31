# HANDOFF

Shared notes between Instinct (the assistant working for Aony) and Claude Code. Keep it secret-free.

## Where things live
- src/App.jsx: shell, tabs, More sheet (tile grid), navigation stack, floating AI Assistant button (.ai-fab in src/styles/app.css).
- src/screens/Home.jsx: Home (verse, daily question, events, birthday-today card under events, custom sections, birthday posters, member posters "بوسترات ليك").
- src/screens/Main.jsx + src/lib/daily.js: daily question (rpc daily_today / daily_open / daily_answer).
- src/screens/Assistant.jsx + src/lib/assistant.js: assistant chat (FAQ, falls back/asks ask-agent).
- src/screens/Admin.jsx and src/screens/admin/*.jsx: native admin, 23 tabs. Competitions tab (tabs1.jsx) holds certificates tool (admin/certs.jsx) and quiz results.
- src/lib/i18n.js, i18n-extra.js: Arabic/English strings. DB values stay Arabic (e.g. gender "بنت"/"ولد"); translate labels only.

## Certificates (Competitions tab > شهادات تقدير)
Upload template image, set name position/size/color on a canvas, pick recipients (picked members, top of exam, top of daily question). Delivery: WhatsApp (share sheet with image on phones, else download + wa.me link) or in-app via member_posters (bucket member-posters, path certs/<uuid>.jpg), shown on Home under "بوسترات ليك". No DB change was needed.

## Assistant button spec
Round dark-blue sparkle button, gold ring, gold pill label "AI Assistant" (always English), bottom-left above the nav on Home only, gentle float + pulse, fades while scrolling so it never covers content. Opens the assistant screen. The More tile stays.

## DB / RLS state (checked Nov 28, 2026 against live)
- Backup before hardening: taken Nov 28 (schema + data JSON), kept outside the repo.
- OK: birthdays_today() not callable by anon; ask-agent requires login; member_accounts policies (self read, staff manage); members self-update guarded by trigger members_guard_self_update; staff-only writes on site-media, member-posters, birthday-private.
- OPEN, waiting for owner decision: (1) daily_open/daily_answer callable by anon with name+phone (impersonation). Fix: use daily_open_me/daily_answer_me for signed-in members, revoke anon on the old two (guests could no longer play). (2) birthdays_today returns full names to signed-in users; change to first name only. (3) anon upload to member-photos has no size/type limit; add bucket limit.
- Never run the real promote_academic_year. A call with year '0001/0002' is a safe no-op.

## Known gaps
- Real new-member signup gate test with a fresh Google account not done.
- Which of migrations 0001-0032 were applied is not mapped file by file; compare live functions with RUN-THIS-0025-to-0032.sql.
- WhatsApp cannot attach an image from a link: phones use the share sheet, others download the image first.

## Log (append newest at the bottom, format: date, who, what)
- 2026-11-28, Instinct: ported app to new repo; native admin (23 tabs, 5-tap entry); certificates tool; Home AI Assistant button; birthday-today card moved under events; RLS audit above.

- 2026-11-28 (Aony's agent): Join now requires Google sign-in first (gate in Join.jsx). birthdays_today() returns first two names only. Storage policy swap for member-photos: registration photo upload authenticated-only; forms/ uploads stay anon, bucket limited to 5 MB images/pdf.
- 2026-11-28 (Aony's agent): Member gate. DB: applied 0033 sections 1-2 (my_member full row, norm_ar, link_my_member_checked(phone,name)); SKIPPED its section 3 because the policy name "member reads own photo" already exists (name = my_photo_path()) and the drop would have weakened it. Extended trigger function members_guard_self_update to also block academic_year and graduated_year. members-self-service.sql NOT applied: live DB already has stricter equivalents (member updates own row, member uploads/updates own photo limited to <member_id>/photo.jpg, guard trigger). Its rollback line "revoke update on members from authenticated" would break things, do not run it. Rollback for this change: restore the old guard function (without the two fields) and drop function link_my_member_checked, norm_ar. App: src/screens/Gate.jsx (link by name+phone, register, under review when status is new), enterDemo removed. link_my_member(phone) kept for now.
- 2026-11-28 (Aony's agent): Google sign-in removed from Join. Entry is email code, then name+phone link (or in-app registration), then admin acceptance. Team photos and hymn copied into public/team (no longer loaded from the old repo). Fusha pass over UI strings (keys in i18n-extra changed in step; assistant keywords keep dialect and add Fusha). SW ava-v8 bypasses Range requests (audio). Supabase Site URL set to the root.
- Members now enter with name + phone only (anonymous Supabase session + rpc member_enter, rate limited). Staff keep email-code login via "دخول الأمناء" on the welcome screen.
- 2026-12-27 (Aony's agent): توضيح الغرامة + عدّاد الإشعارات. DB: `docs/sql/2026-12-27-fine-appeals.sql` (جدول fine_appeals + دوال my_fine_email / my_fine_appeals / fine_appeal_add / fine_appeals_list / fine_appeal_decide — إضافي بالكامل، مفيش تغيير على أي جدول أو دالة موجودة؛ لازم يتنفذ في Supabase SQL Editor قبل ما الميزة تشتغل). App: الخادم في الرئيسية (StaffReminders) بقى فيه «✍️ وضّح» على كل غرامة، وبيشوف حالة التوضيح (وصل / اتقبل / اترفض)؛ تبويب غرامات الخدام فيه قسم «توضيحات مستنية قرارك» بزرار اقبل (الغرامة تتشال) وارفض (تفضل)، وسجل قرارات باسم الأمين ووقته؛ «ابعت للخادم» بقى كمان بيحط إشعار في صندوق إشعارات الخادم، والقرار بيوصل للخادم كإشعار. مفتاح الميزة `ft_appeal` في «مميزات الأسرة». تبويب الإشعارات: كارت «مين مفعّل الإشعارات» (X من Y + قايمة اللي لسه + نسخ الأسماء). العدّاد من صفوف push_subscriptions، وإيقاف الإشعارات بقى بيمسح الصف من السيرفر كمان (`push_unsub` في نفس ملف الSQL) فالعدّاد مظبوط.

- 2026-12-27 (Aony's agent): تاب «إرسال رسالة» بقى فيه اختيار القناة قبل الإرسال: «💬 واتساب» (زي ما هو: زرار لكل عضو وعلامة «تم») أو «📱 التطبيق» (إشعار جوه التطبيق + على الموبايل). قناة التطبيق: الرسالة بتتحفظ في صندوق إشعارات كل عضو (`member_notifications` بنوع manual) وبتتبعت على الفون بنفس دالة `daily-push` (mode=manual) اللي بيستخدمها تبويب الإشعارات، فإعداد «اسم العضو في الإشعار» (`push_name_on`) بيتطبق زي باقي الإشعارات. «{الاسم}» بتتحول لـ «{name}» والسيرفر بيحط اسم كل عضو الأول. اختيار الكل/ناس محددين زي ما هو، وفي قناة التطبيق بتقتصر على اللي دخلوا التطبيق. خانة الرسالة بقت 5 سطور (كانت بارتفاع سطر واحد). مفيش تغيير في قاعدة البيانات.
- 2026-12-29 (Aony's agent): تبويب «الإشعارات» بقى شاشة واحدة لكل الأنواع. صف لكل نوع (اليومي، الفعاليات، تهاني الميلاد، المكتبة، التذكير التاني) فيه أيقونة واسم وحالة شغال/متوقف والميعاد ومفتاح تشغيل/إيقاف؛ والضغط على «تعديل النص والشكل» بيفتح شيت فيه الميعاد والقالب والمتغيرات + معاينة حية لنص الإشعار + «جرّب عليّا» + حفظ. الإرسال اليدوي من نفس الشاشة: «رسالة مخصصة» بتفتح تبويب `bc` زي ما هو، و«تهنئة ميلاد يدوي» نفس شاشة ManualSend. التذكير التاني انتقل من كارت pushExtra لصف في القائمة، ومفاتيحه `push_remind_*` في site_settings زي ما هي (pushExtra بقى «اسم العضو في الإشعار» بس). مكوّن جديد `Toggle` في kit.jsx وخاصية `extra` في FormDialog (إضافية). مفيش أي تغيير في قاعدة البيانات ولا في نص/شكل أي إشعار بيوصل للعضو. sw → ava-v35. فرع `notif-hub-2027`، PR #46.

- 2026-12-31 (Aony's agent): تبويب جديد «تفريغ التاسكات» (`tfl`, `src/screens/admin/taskDigest.jsx`) — كل تاسك في كارت وأسماء اللي سلّموه مرتّبة أبجديًا في عمودين، في صفحة واحدة من غير اختيار؛ مع بحث بالاسم، فلتر تاسك اختياري، و٣ أزرار: نسخ الأسماء (نص سطر لكل اسم جاهز لواتساب)، PDF (`digestPdfBlob` في tasksPdf.js — كل التاسكات في ملف واحد)، وإرسال للتطبيق (بيحط النص في `ava_bc_text` ويفتح تاب `bc`). البوابة بكلمة سر التاسكات نفسها (`useSrvPass('tk')`) والتبويب في AMIN_ONLY. **قايمة واحدة في كل حاجة** (`src/lib/taskRoster.js` → `buildTaskRoster`): `staff` ناقص الأمناء (`admin_people`) ناقص marinasafwat006@gmail.com ناقص أي صف من غير اسم — بقت مستخدمة في شاشة «تاسكات الخدام» وكشف الـPDF القديم (`tasksPdfBlob` بياخد `roster` جاهز) والشاشة الجديدة والنسخ، فالأرقام متطابقة. مفيش أي تغيير في قاعدة البيانات. sw → ava-v41. فرع `task-digest`، PR منفصل (مش #53/#54).
