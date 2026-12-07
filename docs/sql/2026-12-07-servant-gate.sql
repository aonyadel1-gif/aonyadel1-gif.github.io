-- 2026-12-07 · بوابة تسجيل الخدام من لوحة الأمين + الاسم المسجل بالرقم
-- كل التغييرات إضافية: جدولين جداد + دوال جديدة + شرط واحد في servant_request.
-- الرجوع للخلف: drop الجداد، وservant_request ترجع نسختها القديمة (بدون سطر البوابة).

-- 1) بوابة تسجيل الخدام: صف واحد = مفتوحة لحد التاريخ ده
create table if not exists public.servant_gate (
  id integer primary key default 1,
  open_until timestamptz not null
);
alter table public.servant_gate enable row level security;
revoke all on public.servant_gate from anon, authenticated;

-- 2) سجل محاولات البحث بالرقم (لتحديد المعدل)
create table if not exists public.member_lookup_attempts (
  id bigserial primary key,
  user_id uuid,
  phone10 text,
  at timestamptz not null default now()
);
create index if not exists member_lookup_attempts_at_idx on public.member_lookup_attempts (at);
create index if not exists member_lookup_attempts_phone_idx on public.member_lookup_attempts (phone10, at);
alter table public.member_lookup_attempts enable row level security;
revoke all on public.member_lookup_attempts from anon, authenticated;

-- 3) حالة البوابة: التاريخ لو مفتوحة، فاضي لو مقفولة
create or replace function public.servant_gate_state()
returns timestamptz
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select case when g.open_until > now() then g.open_until else null end
  from public.servant_gate g
  where g.id = 1
$fn$;

-- 4) فتح البوابة: كود جديد (أو اللي يكتبه) + مدة
create or replace function public.servant_gate_open(p_code text default '', p_hours integer default 24)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_code text := btrim(coalesce(p_code, ''));
  v_until timestamptz;
  r text;
begin
  if not public.can_tab('sv') then return jsonb_build_object('r', 'forbidden'); end if;
  if v_code = '' then
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  end if;
  if char_length(v_code) < 6 or char_length(v_code) > 64 then
    return jsonb_build_object('r', 'too_short');
  end if;
  r := public.servant_set_code(v_code);
  if r <> 'ok' then return jsonb_build_object('r', r); end if;
  v_until := now() + make_interval(hours => greatest(1, least(coalesce(p_hours, 24), 720)));
  insert into public.servant_gate (id, open_until) values (1, v_until)
  on conflict (id) do update set open_until = excluded.open_until;
  return jsonb_build_object('r', 'ok', 'code', v_code, 'until', v_until);
end
$fn$;

-- 5) قفل البوابة: يمسح الكود والموعد
create or replace function public.servant_gate_close()
returns text
language plpgsql
security definer
set search_path to 'public'
as $fn$
begin
  if not public.can_tab('sv') then return 'forbidden'; end if;
  delete from public.servant_code where id = 1;
  delete from public.servant_gate where id = 1;
  return 'ok';
end
$fn$;

-- 6) الاسم المسجل بالرقم: الاسم لو الرقم في الأسرة، فاضي لو مش موجود، locked لو المحاولات كتير
create or replace function public.member_name_by_phone(p_phone text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_uid uuid := auth.uid();
  v_phone text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10);
  v_name text;
begin
  if v_uid is null then return null; end if;
  if length(v_phone) < 10 then return null; end if;
  delete from public.member_lookup_attempts where at < now() - interval '2 days';
  if (select count(*) from public.member_lookup_attempts where user_id = v_uid and at > now() - interval '15 minutes') >= 6
     or (select count(*) from public.member_lookup_attempts where phone10 = v_phone and at > now() - interval '1 hour') >= 12 then
    return 'locked';
  end if;
  insert into public.member_lookup_attempts (user_id, phone10) values (v_uid, v_phone);
  select m.full_name into v_name
  from public.members m
  where right(regexp_replace(coalesce(m.phone, ''), '[^0-9]', '', 'g'), 10) = v_phone
  order by m.created_at
  limit 1;
  return v_name;
end
$fn$;

revoke all on function public.servant_gate_state() from public;
revoke all on function public.servant_gate_open(text, integer) from public;
revoke all on function public.servant_gate_close() from public;
revoke all on function public.member_name_by_phone(text) from public;
grant execute on function public.servant_gate_state() to anon, authenticated;
grant execute on function public.servant_gate_open(text, integer) to authenticated;
grant execute on function public.servant_gate_close() to authenticated;
grant execute on function public.member_name_by_phone(text) to authenticated;

-- 7) servant_request: نفس الجسم بالحرف + شرط البوابة (لو البوابة اتقفلت بالتاريخ، التسجيل يقفل)
create or replace function public.servant_request(p_name text, p_phone text, p_email text, p_code text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare n text; e text; ph text; c public.servant_code; u uuid := auth.uid(); g timestamptz;
begin
  if u is null then return 'no_session'; end if;
  delete from public.servant_code_attempts where at < now() - interval '1 hour';
  if (select count(*) from public.servant_code_attempts where uid = u and at > now() - interval '15 minutes') >= 5 or (select count(*) from public.servant_code_attempts where at > now() - interval '15 minutes') >= 40 then return 'locked'; end if;
  select * into c from public.servant_code where id = 1;
  if not found then return 'closed'; end if;
  select s.open_until into g from public.servant_gate s where s.id = 1;
  if g is not null and g < now() then return 'closed'; end if;
  if encode(sha256(convert_to(c.salt || coalesce(p_code,''), 'utf8')), 'hex') <> c.hash then insert into public.servant_code_attempts (uid) values (u); return 'bad_code'; end if;
  n := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g'));
  e := lower(btrim(coalesce(p_email,'')));
  ph := btrim(coalesce(p_phone,''));
  if char_length(n) < 3 or char_length(n) > 80 or array_length(string_to_array(n,' '),1) < 2 then return 'bad_name'; end if;
  if ph !~ '^01[0-9]{9}$' then return 'bad_phone'; end if;
  if char_length(e) > 254 or e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then return 'bad_email'; end if;
  if exists (select 1 from public.staff s where lower(s.email) = e) then return 'already_staff'; end if;
  if exists (select 1 from public.staff_requests r where lower(r.email) = e) then return 'exists'; end if;
  if (select count(*) from public.staff_requests where status = 'pending') >= 200 then return 'busy'; end if;
  insert into public.staff_requests (email, full_name, phone) values (e, n, ph);
  return 'ok';
end $fn$;
