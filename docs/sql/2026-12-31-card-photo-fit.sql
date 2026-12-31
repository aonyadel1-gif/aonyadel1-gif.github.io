-- ============================================================
-- تعديل صورة كارت الكريسماس: كل عضو يحفظ مكان وتكبير صورته جوه برواز البولارويد
-- بنفس مكان وبيانات ضبط الصور اللي موجود أصلًا: جدول site_settings، المفتاح cpf_<member_id>،
-- والقيمة "zoom,dx,dy" — بالظبط زي bpf_<member_id> بتاع بوستر عيد الميلاد.
-- إضافي بالكامل: دالة واحدة جديدة. مفيش جدول جديد، ومفيش أي تغيير على أي حاجة موجودة.
-- لازم يتنفذ مرة واحدة في Supabase ← SQL Editor قبل ما «حفظ» في شاشة التعديل يشتغل.
-- ============================================================

create or replace function public.card_fit_save(p_zoom numeric, p_dx numeric, p_dy numeric)
returns void
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  mid uuid;
  val text;
begin
  -- العضو صاحب الحساب الحالي (نفس طريقة my_fine_email)
  select a.member_id into mid
    from public.member_accounts a
   where a.user_id = auth.uid()
   limit 1;

  if mid is null then raise exception 'not_member'; end if;

  -- نفس شكل القيمة المستخدم في bpf_: "zoom,dx,dy"
  val := concat_ws(',',
    round(greatest(1, least(3, coalesce(p_zoom, 1)))::numeric, 3),
    round(greatest(-1, least(1, coalesce(p_dx, 0)))::numeric, 3),
    round(greatest(-1, least(1, coalesce(p_dy, 0)))::numeric, 3)
  );

  insert into public.site_settings (key, value)
  values ('cpf_' || mid::text, val)
  on conflict (key) do update set value = excluded.value;
end;
$fn$;

grant execute on function public.card_fit_save(numeric, numeric, numeric) to authenticated;
