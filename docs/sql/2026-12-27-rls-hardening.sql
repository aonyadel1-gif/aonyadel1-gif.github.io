-- ============================================================
-- تقوية قراءة الجداول — سياسات restrictive (بتضيّق بس، مستحيل توسّع)
-- ============================================================

-- ١) آراء المكتبة (lib_reviews): تتقرا للمسجلين بس، مش للزوار.
--    الاتفاق: المكتبة أصلاً جوه التطبيق بعد تسجيل الدخول، فالزائر يشوف فاضي.
--    ملحوظة: القيد ده على القراءة بس. الإضافة/التعديل لصاحبها زي ما هي.
drop policy if exists lib_reviews_signed_in_only on public.lib_reviews;
create policy lib_reviews_signed_in_only on public.lib_reviews
  as restrictive
  for select to anon, authenticated
  using (auth.uid() is not null);

-- ٢) نماذج التسجيل (forms): التعريفات تفضل مقروءة للزائر (صفحة التسجيل محتاجاها)،
--    والردود (form_responses) مقفولة أصلاً. مفيش تغيير هنا — للتوضيح بس.

-- الرجوع (Rollback):
--   drop policy if exists lib_reviews_signed_in_only on public.lib_reviews;
