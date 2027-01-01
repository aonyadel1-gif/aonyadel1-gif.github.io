-- ============================================================
-- 2027-01-01 · مسح نظام التهاني نهائيًا (بيانات بس)
-- التطبيق بقى من غير تهاني، فالملف ده بيمسح الصفوف القديمة والإشعارات المرتبطة بيها.
-- كل بلوك لوحده — ينفّذ بالترتيب في Supabase SQL Editor.
-- ملحوظة: مفيش أي حذف لجداول أو دوال هنا. الدوال القديمة (birthday_wish_add وغيرها)
-- بقت مش مستخدمة في التطبيق، ولو حبيت تشيلها بعدين فيه بلوك اختياري في الآخر.
-- ============================================================

-- ١) الإشعارات اللي كانت بتتولد من التهاني والردود
delete from public.member_notifications
 where kind in ('bwish', 'bwreply');

-- ٢) القلوب اللي كانت على التهاني (لو الجدول موجود)
do $$
begin
  if to_regclass('public.birthday_wish_hearts') is not null then
    execute 'delete from public.birthday_wish_hearts';
  end if;
end $$;

-- ٣) التريجر اللي بيحوّل التهاني لإشعارات (عشان مفيش حاجة ترجع تتكتب)
drop trigger if exists bday_wish_sync on public.birthday_wishes;

-- ٤) التهاني نفسها
delete from public.birthday_wishes;

-- ============================================================
-- اختياري (بعد التأكد إن مفيش حاجة بقت بتستخدمها):
--   drop function if exists public.bday_wish_sync();
--   drop function if exists public.birthday_wish_add(uuid, text);
--   drop function if exists public.birthday_wish_reply(uuid, text);
--   drop function if exists public.my_bday_wishes();
--   drop function if exists public.my_bday_wishes_sent(int);
--   drop function if exists public.birthday_wishes_list_v2(uuid);
-- الرجوع للخلف: مفيش — البيانات اتمسحت. لو حبيت ترجّع النظام تاني، التريجر والدوال
-- موجودين في docs/sql/2027-01-01-birthday-daily.sql.
-- ============================================================
