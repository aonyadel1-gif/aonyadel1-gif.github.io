-- ============================================================
-- تقوية التخزين (Storage) — سياسات «مُقيِّدة» بتضيّق بس ومش بتوسّع
-- ============================================================
-- ليه restrictive؟ لأن القاعدة بتتجمع بـ AND مع أي سياسة موجودة، فمهما كانت
-- السياسات القديمة بتسمح، الشرط الجديد لازم يتحقق كمان. يعني مستحيل تفتح حاجة
-- بالغلط، ومستحيل تلغي صلاحية موجودة بالغلط. الأمان هنا بيزيد بس.
--
-- قبل ما تشغّله: شغّل 2026-12-27-audit.sql وابعت النتيجة، عشان نتأكد إن
-- is_amin() شغالة على المستخدم المسجّل (authenticated). لو رجّعت خطأ في التجربة
-- اللي تحت، متكملش وشوف البديل في آخر الملف.
--
-- تجربة سريعة قبل التنفيذ (بعد ما تدخل التطبيق كأمين، شغّل ده في SQL Editor):
--   select public.is_staff();
-- ============================================================

-- ١) رفع/تعديل/حذف ملفات: الأمين بس، في الـbuckets دي بس.
--    ليه مش كل الـbuckets؟ لأن دي اللي الأعضاء بيرفعوا عليها فعلاً ومتقفلة عليها هيبقى
--    التسجيل/التسليمات/الستوري بتتكسر: member-photos (صورة العضو وقت التسجيل)،
--    task-files (تسليم التاسكات)، story-media (ستوري الأعضاء).
do $$
declare b text;
begin
  foreach b in array array['site-media','member-posters','birthday-private'] loop
    execute format('drop policy if exists %I on storage.objects', 'only_admin_write_' || replace(b,'-','_'));
    execute format($f$
      create policy %I on storage.objects
      as restrictive
      for insert to authenticated
      with check (bucket_id <> %L or public.is_staff())
    $f$, 'only_admin_write_' || replace(b,'-','_'), b);
  end loop;
end $$;

-- ٢) نفس الحاجة للتعديل والحذف
do $$
declare b text;
begin
  foreach b in array array['site-media','member-posters','birthday-private'] loop
    execute format('drop policy if exists %I on storage.objects', 'only_admin_update_' || replace(b,'-','_'));
    execute format($f$
      create policy %I on storage.objects
      as restrictive
      for update to authenticated
      using (bucket_id <> %L or public.is_staff())
      with check (bucket_id <> %L or public.is_staff())
    $f$, 'only_admin_update_' || replace(b,'-','_'), b, b);

    execute format('drop policy if exists %I on storage.objects', 'only_admin_delete_' || replace(b,'-','_'));
    execute format($f$
      create policy %I on storage.objects
      as restrictive
      for delete to authenticated
      using (bucket_id <> %L or public.is_staff())
    $f$, 'only_admin_delete_' || replace(b,'-','_'), b);
  end loop;
end $$;

-- ٣) (اختياري، محتاج موافقتك) تقييد رفع العضو في member-photos على مساره بس
--    (لو التطبيق بيرفع باسم تاني، السطر ده هيمنع الرفع — شيله وقتها)
-- drop policy if exists own_photo_insert on storage.objects;
-- create policy own_photo_insert on storage.objects
--   as restrictive for insert to authenticated
--   with check (bucket_id <> 'member-photos' or name like auth.uid()::text || '%');

-- ============================================================
-- لو is_amin() مش متاحة للمستخدم المسجّل، بديل جاهز (اختر واحد بس):
--
--   create or replace function public.is_staff()
--   returns boolean language sql stable security definer set search_path to 'public'
--   as $fn$
--     select exists (
--       select 1 from public.staff s
--       where lower(s.email) = lower(coalesce(auth.jwt() ->> 'email',''))
--     );
--   $fn$;
--   grant execute on function public.is_staff() to authenticated;
--
-- الرجوع (Rollback): امسح السياسات اللي اتضافت:
--   drop policy if exists only_admin_write_site_media on storage.objects;
--   drop policy if exists only_admin_update_site_media on storage.objects;
--   drop policy if exists only_admin_delete_site_media on storage.objects;
--   ... ونفس الأسماء لباقي الـbuckets (member_posters, birthday_private,
--       task_files, member_photos, story_media)
-- ============================================================
