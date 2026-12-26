-- bucket خاص للصوت: الملاحظات الصوتية بعد الافتقاد + إعلان الأمين (الاحتياطي)
-- يتشغل أكتر من مرة من غير أي خطأ (idempotent).
-- مش بيلمس أي جدول من جداول الأسرة — بيعمل bucket وسياسات Storage بس.

-- ١) الـ bucket: خاص (private)، أقصى حجم ٥ ميجا للملف
insert into storage.buckets (id, name, public, file_size_limit)
values ('family-audio', 'family-audio', false, 5 * 1024 * 1024)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit;

-- ٢) القراءة: أي عضو مسجّل دخول يقدر يقرا (التطبيق بياخد لينك موقّع قصير الأجل)
drop policy if exists "family_audio_read" on storage.objects;
create policy "family_audio_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'family-audio');

-- ٣) الرفع: الأمين بس
drop policy if exists "family_audio_admin_insert" on storage.objects;
create policy "family_audio_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'family-audio' and public.is_amin());

-- ٤) التعديل (استبدال ملاحظة)
drop policy if exists "family_audio_admin_update" on storage.objects;
create policy "family_audio_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'family-audio' and public.is_amin())
  with check (bucket_id = 'family-audio' and public.is_amin());

-- ٥) الحذف: الأمين بس
drop policy if exists "family_audio_admin_delete" on storage.objects;
create policy "family_audio_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'family-audio' and public.is_amin());
