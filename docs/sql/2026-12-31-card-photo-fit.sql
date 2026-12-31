-- ============================================================
-- تعديل صورة كارت الكريسماس: كل عضو يحفظ مكان وتكبير صورته جوه برواز البولارويد
-- إضافي بالكامل: جدول جديد + ٣ دوال جديدة. مفيش أي تغيير على أي جدول أو دالة موجودة.
-- لازم يتنفذ مرة واحدة في Supabase ← SQL Editor قبل ما زرار «تعديل الصورة» يشتغل.
-- ============================================================

-- ١) الجدول: صف واحد لكل عضو فيه التكبير والإزاحة (بالبكسل في مقاس الكارت 1199×1312)
create table if not exists public.card_photo_fit (
  member_id uuid primary key references public.members(id) on delete cascade,
  zoom numeric not null default 1,          -- ١ = التغطية الافتراضية، لحد ٤
  offset_x numeric not null default 0,      -- موجب = الصورة تتحرك يمين
  offset_y numeric not null default 0,      -- موجب = الصورة تتحرك تحت
  updated_at timestamptz not null default now()
);

-- مفيش وصول مباشر للجدول من التطبيق: كل حاجة عبر الدوال تحت (security definer)
alter table public.card_photo_fit enable row level security;
revoke all on public.card_photo_fit from anon, authenticated;

-- ٢) العضو صاحب الحساب الحالي (نفس طريقة my_fine_email)
create or replace function public.my_card_member_id()
returns uuid
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select a.member_id
    from public.member_accounts a
   where a.user_id = auth.uid()
   limit 1;
$fn$;
grant execute on function public.my_card_member_id() to authenticated;

-- ٣) ضبط العضو بتاعه هو بس
create or replace function public.my_card_fit()
returns table(zoom numeric, offset_x numeric, offset_y numeric)
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select f.zoom, f.offset_x, f.offset_y
    from public.card_photo_fit f
   where f.member_id = public.my_card_member_id();
$fn$;
grant execute on function public.my_card_fit() to authenticated;

-- ٤) الحفظ (نفس عضو الحساب الحالي بس، والقيم بتتقص على المدى المسموح)
create or replace function public.card_fit_save(p_zoom numeric, p_offset_x numeric, p_offset_y numeric)
returns void
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  mid uuid := public.my_card_member_id();
begin
  if mid is null then raise exception 'not_member'; end if;
  insert into public.card_photo_fit (member_id, zoom, offset_x, offset_y, updated_at)
  values (
    mid,
    greatest(1, least(4, coalesce(p_zoom, 1))),
    greatest(-2000, least(2000, coalesce(p_offset_x, 0))),
    greatest(-2000, least(2000, coalesce(p_offset_y, 0))),
    now()
  )
  on conflict (member_id) do update
     set zoom = excluded.zoom,
         offset_x = excluded.offset_x,
         offset_y = excluded.offset_y,
         updated_at = now();
end;
$fn$;
grant execute on function public.card_fit_save(numeric, numeric, numeric) to authenticated;

-- ٥) الأمين/الخادم يقرا ضبط كل الأعضاء (عشان كارت التحميل والـZIP يطلع زي ما العضو ظبطه)
create or replace function public.card_fits_all()
returns table(member_id uuid, zoom numeric, offset_x numeric, offset_y numeric)
language plpgsql
stable
security definer
set search_path to 'public'
as $fn$
begin
  if not public.is_staff() then raise exception 'not_staff'; end if;
  return query select f.member_id, f.zoom, f.offset_x, f.offset_y from public.card_photo_fit f;
end;
$fn$;
grant execute on function public.card_fits_all() to authenticated;
