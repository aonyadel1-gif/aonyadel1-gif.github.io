-- ============================================================
-- توضيح الغرامة: الخادم يبعت توضيح مكتوب، والأمين يقبل (الغرامة تتشال) أو يرفض (تفضل)
-- إضافي بالكامل: جدول جديد + دوال جديدة. مفيش أي تغيير على أي جدول أو دالة موجودة.
-- ============================================================

-- ١) جدول التوضيحات. محفوظ فيه صورة من الغرامة وقت التوضيح،
--    عشان لو الأمين قبل وشال الغرامة، السجل يفضل كامل.
create table if not exists public.fine_appeals (
  id uuid primary key default gen_random_uuid(),
  fine_id text not null,            -- نص عشان يشتغل سواء id الغرامة uuid أو رقم
  email text not null,
  member_id uuid,
  member_name text,
  fine_amount numeric,
  fine_reason text,
  fine_date date,
  note text not null,
  status text not null default 'open',      -- open | accepted | rejected
  created_at timestamptz not null default now(),
  decided_by text,
  decided_uid uuid,
  decided_at timestamptz
);
create index if not exists fine_appeals_fine_idx on public.fine_appeals (fine_id);
create index if not exists fine_appeals_email_idx on public.fine_appeals (lower(email));
create index if not exists fine_appeals_status_idx on public.fine_appeals (status);

-- مفيش وصول مباشر للجدول من التطبيق: كل حاجة عبر الدوال تحت (security definer)
alter table public.fine_appeals enable row level security;
revoke all on public.fine_appeals from anon, authenticated;

-- ٢) إيميل صاحب الحساب الحالي (نفس الطريقة اللي my_fines بيعرف بيها صاحب الغرامة)
create or replace function public.my_fine_email()
returns text
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select coalesce(
    (select lower(btrim(m.email))
       from public.member_accounts a
       join public.members m on m.id = a.member_id
      where a.user_id = auth.uid() and coalesce(btrim(m.email), '') <> ''
      limit 1),
    (select lower(btrim(s.email))
       from public.staff s
      where lower(btrim(s.email)) = lower(coalesce(auth.jwt() ->> 'email', ''))
      limit 1),
    ''
  );
$fn$;
grant execute on function public.my_fine_email() to authenticated;

-- ٣) الخادم يشوف توضيحاته هو بس
create or replace function public.my_fine_appeals()
returns table(fine_id text, status text, note text, created_at timestamptz, decided_by text, decided_at timestamptz)
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select a.fine_id, a.status, a.note, a.created_at, a.decided_by, a.decided_at
    from public.fine_appeals a
   where auth.uid() is not null
     and lower(a.email) = public.my_fine_email()
   order by a.created_at desc;
$fn$;
grant execute on function public.my_fine_appeals() to authenticated;

-- ٤) الخادم يبعت توضيح على غرامة اتبعتتله
create or replace function public.fine_appeal_add(p_fine_id text, p_note text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_email text := public.my_fine_email();
  f public.servant_fines;
  v_mid uuid;
  v_name text;
begin
  if auth.uid() is null then return 'no_auth'; end if;
  if coalesce(v_email, '') = '' then return 'no_member'; end if;
  if length(btrim(coalesce(p_note, ''))) < 5 then return 'too_short'; end if;

  select * into f from public.servant_fines where id::text = btrim(p_fine_id);
  if not found then return 'not_found'; end if;
  if lower(btrim(coalesce(f.email, ''))) <> v_email then return 'not_yours'; end if;
  if f.sent_at is null then return 'not_sent'; end if;
  if coalesce(f.paid, false) then return 'paid'; end if;
  if exists (select 1 from public.fine_appeals a where a.fine_id = btrim(p_fine_id) and a.status = 'open') then
    return 'already';
  end if;

  select m.id, m.full_name into v_mid, v_name
    from public.members m
   where lower(btrim(coalesce(m.email, ''))) = v_email
   limit 1;

  insert into public.fine_appeals (fine_id, email, member_id, member_name, fine_amount, fine_reason, fine_date, note)
  values (btrim(p_fine_id), v_email, v_mid, v_name, f.amount, f.reason, f.fine_date, btrim(p_note));
  return 'ok';
end $fn$;
grant execute on function public.fine_appeal_add(text, text) to authenticated;

-- ٥) الأمين يشوف التوضيحات (المفتوحة والقرارات)
create or replace function public.fine_appeals_list()
returns table(id uuid, fine_id text, member_id uuid, member_name text, email text,
              fine_amount numeric, fine_reason text, fine_date date, note text,
              status text, created_at timestamptz, decided_by text, decided_at timestamptz)
language plpgsql
stable
security definer
set search_path to 'public'
as $fn$
begin
  if auth.uid() is null or not public.is_amin() then
    return;
  end if;
  return query
    select a.id, a.fine_id, a.member_id, a.member_name, a.email,
           a.fine_amount, a.fine_reason, a.fine_date, a.note,
           a.status, a.created_at, a.decided_by, a.decided_at
      from public.fine_appeals a
     order by (a.status = 'open') desc, a.created_at desc
     limit 500;
end $fn$;
grant execute on function public.fine_appeals_list() to authenticated;

-- ٦) قرار الأمين: قبول = الغرامة تتشال، رفض = تفضل. القرار بيتسجل باسمه ووقته
create or replace function public.fine_appeal_decide(p_id uuid, p_accept boolean)
returns text
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  a public.fine_appeals;
  v_by text;
begin
  if auth.uid() is null then return 'no_auth'; end if;
  if not public.is_amin() then return 'forbidden'; end if;

  select * into a from public.fine_appeals where id = p_id;
  if not found then return 'not_found'; end if;
  if a.status <> 'open' then return 'closed'; end if;

  select nullif(btrim(m.full_name), '') into v_by
    from public.member_accounts ac
    join public.members m on m.id = ac.member_id
   where ac.user_id = auth.uid()
   limit 1;

  update public.fine_appeals
     set status = case when p_accept then 'accepted' else 'rejected' end,
         decided_by = coalesce(v_by, 'أمين'),
         decided_uid = auth.uid(),
         decided_at = now()
   where id = p_id;

  if p_accept then
    delete from public.servant_fines where id::text = a.fine_id;
  end if;
  return 'ok';
end $fn$;
grant execute on function public.fine_appeal_decide(uuid, boolean) to authenticated;


-- ============================================================
-- ٧) إيقاف الإشعارات: مسح صف الاشتراك من السيرفر لما العضو يقفلها من فونه
--    (كان بيفضل موجود فعدّاد «مين مفعّل الإشعارات» بيعدّه مفعّل وهو مش مفعّل)
-- ============================================================
create or replace function public.push_unsub(p_endpoint text)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  n integer := 0;
  v_mid uuid;
begin
  if coalesce(btrim(p_endpoint), '') = '' then return 0; end if;
  select m.id into v_mid
    from public.member_accounts a
    join public.members m on m.id = a.member_id
   where a.user_id = auth.uid()
   limit 1;
  delete from public.push_subscriptions s
   where s.endpoint = btrim(p_endpoint)
     and (s.member_id = v_mid or s.member_id is null);
  get diagnostics n = row_count;
  return n;
end $fn$;
grant execute on function public.push_unsub(text) to authenticated, anon;

-- ============================================================
-- الرجوع (Rollback) — لو حبيت تلغي الميزة كلها:
--   drop function if exists public.push_unsub(text);
--   drop function if exists public.fine_appeal_decide(uuid, boolean);
--   drop function if exists public.fine_appeals_list();
--   drop function if exists public.fine_appeal_add(text, text);
--   drop function if exists public.my_fine_appeals();
--   drop function if exists public.my_fine_email();
--   drop table if exists public.fine_appeals;
-- (مفيش غرامة بتتشال بالـ rollback — القرارات اللي اتاخدت بتفضل زي ما هي)
-- ============================================================
