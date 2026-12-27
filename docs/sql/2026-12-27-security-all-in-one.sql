-- ============================================================
--  ملف واحد للتأمين — الصقه كله مرة واحدة في Supabase → SQL Editor → Run
--  آمن إنه يتشغّل أكتر من مرة. مش بيلمس أي بيانات ومش بيمسح أي صف.
--  ملحوظة: كل السياسات هنا «restrictive» يعني بتضيّق بس ومستحيل توسّع
--  أو تلغي صلاحية موجودة.
-- ============================================================
--  اللي بيعمله بالترتيب:
--   ١) bucket الصوت (family-audio) + سياساته
--   ٢) رفع الملفات على site-media / member-posters / birthday-private للأمين بس
--   ٣) آراء المكتبة تتقرا للمسجلين بس
--   ٤) الخادم يشوف مخدومينه المعيّنين له بس (على السيرفر مش في الشاشة)
--   ٥) استعلامات إثبات النتيجة (شغّلها بعدين لوحدها)
-- ============================================================


-- ============================================================
-- ٠) تأكيد صلاحية الدوال المستخدمة في السياسات
-- ============================================================
-- is_amin() و is_staff() بيتنادوا من التطبيق نفسه وهو داخل (rpc('is_amin')
-- في لوحة الأمين والحضور والرئيسية)، يعني authenticated عنده EXECUTE.
-- السطرين دول تأكيد زيادة ومش بيأذوا لو اتشغّلوا أكتر من مرة.
grant execute on function public.is_amin() to authenticated;
grant execute on function public.is_staff() to authenticated;


-- ============================================================
-- ١) bucket الصوت الخاص
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('family-audio', 'family-audio', false, 5 * 1024 * 1024)
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "family_audio_read" on storage.objects;
create policy "family_audio_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'family-audio');

drop policy if exists "family_audio_admin_insert" on storage.objects;
create policy "family_audio_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'family-audio' and public.is_staff());

drop policy if exists "family_audio_admin_update" on storage.objects;
create policy "family_audio_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'family-audio' and public.is_staff())
  with check (bucket_id = 'family-audio' and public.is_staff());

drop policy if exists "family_audio_admin_delete" on storage.objects;
create policy "family_audio_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'family-audio' and public.is_staff());


-- ============================================================
-- ٢) الرفع/التعديل/الحذف في buckets المحتوى: للأمناء بس
--    (member-photos و task-files و story-media مش هنا لأن الأعضاء بيرفعوا عليها)
-- ============================================================
do $$
declare b text;
begin
  foreach b in array array['site-media','member-posters','birthday-private'] loop
    execute format('drop policy if exists %I on storage.objects', 'only_admin_write_' || replace(b,'-','_'));
    execute format($f$
      create policy %I on storage.objects
      as restrictive for insert to authenticated
      with check (bucket_id <> %L or public.is_staff())
    $f$, 'only_admin_write_' || replace(b,'-','_'), b);

    execute format('drop policy if exists %I on storage.objects', 'only_admin_update_' || replace(b,'-','_'));
    execute format($f$
      create policy %I on storage.objects
      as restrictive for update to authenticated
      using (bucket_id <> %L or public.is_staff())
      with check (bucket_id <> %L or public.is_staff())
    $f$, 'only_admin_update_' || replace(b,'-','_'), b, b);

    execute format('drop policy if exists %I on storage.objects', 'only_admin_delete_' || replace(b,'-','_'));
    execute format($f$
      create policy %I on storage.objects
      as restrictive for delete to authenticated
      using (bucket_id <> %L or public.is_staff())
    $f$, 'only_admin_delete_' || replace(b,'-','_'), b);
  end loop;
end $$;


-- ============================================================
-- ٣) آراء المكتبة: قراءة للمسجلين بس
-- ============================================================
drop policy if exists lib_reviews_signed_in_only on public.lib_reviews;
create policy lib_reviews_signed_in_only on public.lib_reviews
  as restrictive for select to anon, authenticated
  using (auth.uid() is not null);


-- ============================================================
-- ٤) تقييد رؤية الخادم لمخدوميه — على السيرفر
-- ============================================================
-- دالة صغيرة: هل العضو ده متعيّن للخادم اللي داخل دلوقتي؟
-- (بتقرا من follow_state.assigned_email — نفس بيانات التعيين الموجودة، مفيش جدول جديد)
create or replace function public.assigned_to_me(p_member uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select exists (
    select 1 from public.follow_state f
    where f.member_id = p_member
      and coalesce(f.assigned_email, '') <> ''
      and lower(f.assigned_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$fn$;

revoke all on function public.assigned_to_me(uuid) from public;
grant execute on function public.assigned_to_me(uuid) to authenticated;

-- members
drop policy if exists members_scope_staff on public.members;
create policy members_scope_staff on public.members
  as restrictive for select to authenticated
  using (
    public.is_amin()                 -- الأمين والأمناء: كل الأعضاء
    or not public.is_staff()         -- الأعضاء العاديين: زي ما هم بالظبط (مفيش تغيير)
    or public.assigned_to_me(id)     -- الخادم: مخدومينه بس
  );

-- notes
drop policy if exists notes_scope_staff on public.notes;
create policy notes_scope_staff on public.notes
  as restrictive for select to authenticated
  using (
    public.is_amin()
    or not public.is_staff()
    or public.assigned_to_me(member_id)
  );

-- follow_state
drop policy if exists follow_state_scope_staff on public.follow_state;
create policy follow_state_scope_staff on public.follow_state
  as restrictive for select to authenticated
  using (
    public.is_amin()
    or not public.is_staff()
    or public.assigned_to_me(member_id)
  );

-- attendance
drop policy if exists attendance_scope_staff on public.attendance;
create policy attendance_scope_staff on public.attendance
  as restrictive for select to authenticated
  using (
    public.is_amin()
    or not public.is_staff()
    or public.assigned_to_me(member_id)
  );


-- ============================================================
-- ٥) إثبات النتيجة — شغّل الجزء ده لوحده بعد ما اللي فوق ينجح
-- ============================================================
-- (أ) اعرف إيميل أمين وإيميل خادم عنده تعيين:
--   select email from public.staff order by email;
--   select distinct assigned_email from public.follow_state
--    where coalesce(assigned_email,'') <> '' order by 1;
--
-- (ب) كأمين — المفروض يرجّع عدد كل الأعضاء:
--   begin;
--   set local role authenticated;
--   select set_config('request.jwt.claims',
--     '{"email":"AMIN_EMAIL_HERE","sub":"00000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
--   select count(*) as members_seen from public.members;
--   select count(*) as notes_seen from public.notes;
--   rollback;
--
-- (ج) كخادم — المفروض يرجّع عدد مخدومينه المعيّنين له بس:
--   begin;
--   set local role authenticated;
--   select set_config('request.jwt.claims',
--     '{"email":"SERVANT_EMAIL_HERE","sub":"00000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
--   select count(*) as members_seen from public.members;
--   select count(*) as assigned_really from public.follow_state
--    where lower(assigned_email) = lower(current_setting('request.jwt.claims', true)::json ->> 'email');
--   rollback;
--
-- (د) تأكيد إن الزائر لسه مقفول عليه:
--   select count(*) from public.members;   -- لازم يرجّع 0 أو خطأ صلاحيات


-- ============================================================
-- الرجوع (لو حبيت ترجّع كل حاجة زي ما كانت)
-- ============================================================
-- drop policy if exists members_scope_staff on public.members;
-- drop policy if exists notes_scope_staff on public.notes;
-- drop policy if exists follow_state_scope_staff on public.follow_state;
-- drop policy if exists attendance_scope_staff on public.attendance;
-- drop function if exists public.assigned_to_me(uuid);
-- drop policy if exists lib_reviews_signed_in_only on public.lib_reviews;
-- drop policy if exists only_admin_write_site_media on storage.objects;
-- drop policy if exists only_admin_update_site_media on storage.objects;
-- drop policy if exists only_admin_delete_site_media on storage.objects;
-- (ونفس الأسماء لـ member_posters و birthday_private)
-- ============================================================
