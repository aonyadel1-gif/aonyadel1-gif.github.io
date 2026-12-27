-- ============================================================================
-- الأمناء والصلاحيات + قفل التعيين والحضور على السيرفر
-- ملف واحد يتلصق مرة واحدة في Supabase > SQL Editor > Run.
--
-- اللي بيعمله:
--   ١) جدول الأمناء (amins) — مين عنده صلاحية الأمين، بدل ما تكون أسماء مكتوبة في الكود.
--      البداية بتتاخد من الأمناء الحاليين نفسهم (بنسأل الدالة الحالية is_amin()
--      على كل إيميل موجود في جدول staff)، فمفيش حد بيضيع ومفيش تخمين.
--   ٢) is_amin() بقت تقرا من الجدول ده — بنفس الاسم فكل الصفحات والسياسات
--      اللي بتستعملها بتتحدث لوحدها. مضاف/متشال أمين من غير أي تعديل في الكود.
--   ٣) قفل على السيرفر: تعيين مخدوم لخادم (follow_state.assigned_email) وفتح/قفل
--      اجتماع (attendance_cfg) بقوا للأمين بس. الخادم بيكمل شغله عادي (حالته،
--      ملاحظاته، متابعته، تسجيل حضور مخدوميه).
--   ٤) طلبات: إضافة أو شيل أمين لازم أمين تاني يوافق عليها، ومينفعش يتشال آخر أمين.
--   ٥) سجل: مين عمل إيه وامتى (أمين اتضاف/اتشال، صلاحيات، تعيين، فتح/قفل اجتماع).
--
-- إضافي بالكامل: مابيمسحش جدول ولا صف موجود. التغيير الوحيد على حاجة موجودة
-- هو جسم دالة is_amin() (والنسخة القديمة محفوظة في السجل ومرجّعة في قسم الرجوع).
--
-- إيه اللي بيقف قبل ما يتشغّل: التعيين وفتح/قفل الاجتماع لسه مفتوحين لأي خادم
-- على السيرفر، وصفحة الأمناء الجديدة مش هتشتغل.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- ١) جداول الأمناء والطلبات والسجل
-- ---------------------------------------------------------------------------
create table if not exists public.amins (
  email text primary key,
  name text,
  active boolean not null default true,
  tabs text[],                                   -- null = كل الصفحات
  added_by text,
  added_at timestamptz not null default now(),
  removed_by text,
  removed_at timestamptz
);
alter table public.amins enable row level security;
revoke all on public.amins from anon, authenticated;

create table if not exists public.admin_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('add', 'remove')),
  target_email text not null,
  requested_by text not null,
  requested_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by text,
  decided_at timestamptz
);
create index if not exists admin_requests_pending_idx on public.admin_requests (status, requested_at desc);
alter table public.admin_requests enable row level security;
revoke all on public.admin_requests from anon, authenticated;

create table if not exists public.admin_audit (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor text,
  action text not null,
  target text,
  detail jsonb
);
create index if not exists admin_audit_at_idx on public.admin_audit (at desc);
alter table public.admin_audit enable row level security;
revoke all on public.admin_audit from anon, authenticated;

-- ---------------------------------------------------------------------------
-- ٢) البداية: الأمناء الحاليين
--    بنجيب كل إيميل في staff + أي إيميل مكتوب جوه is_amin() نفسها، وبنسأل
--    is_amin() الحالية عن كل واحد فيهم. اللي ترد عليه بـ true هو الأمين.
--    لو ملقاش ولا واحد، الملف كله بيرجع من غير ما يغيّر حاجة.
-- ---------------------------------------------------------------------------
do $do$
declare
  r record;
  n int := 0;
  d text;
begin
  select pg_get_functiondef(p.oid) into d
  from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname = 'public' and p.proname = 'is_amin'
  limit 1;

  insert into public.admin_audit (actor, action, target, detail)
  values ('system', 'is_amin_before', 'public.is_amin()', jsonb_build_object('def', d));

  for r in
    select distinct lower(e) as email from (
      select email as e from public.staff where coalesce(email, '') <> ''
      union
      select m[1] as e from regexp_matches(coalesce(d, ''), '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', 'g') as m
    ) x
  loop
    -- auth.jwt() بتقرا من الاتنين، فبنظبط الاتنين عشان مايبقاش فيه لبس
    perform set_config('request.jwt.claims', jsonb_build_object('email', r.email, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim', jsonb_build_object('email', r.email, 'role', 'authenticated')::text, true);
    if public.is_amin() then
      insert into public.amins (email, added_by, added_at)
      values (r.email, 'system', now())
      on conflict (email) do update set active = true;
      n := n + 1;
    end if;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim', '', true);

  if n = 0 then
    raise exception 'مش قادر ألاقي الأمناء الحاليين. ابعتلي نتيجة: select pg_get_functiondef(''public.is_amin()''::regprocedure);';
  end if;
  raise notice 'اتسجل % أمين', n;
end
$do$;

-- ---------------------------------------------------------------------------
-- ٣) is_amin() بقت من الجدول
--    create or replace بنفس الاسم = نفس الدالة، فكل السياسات والدوال اللي
--    بتستعملها بتاخد السلوك الجديد فوراً من غير ما نلمسها.
-- ---------------------------------------------------------------------------
create or replace function public.is_amin()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select exists (
    select 1 from public.amins a
    where a.active
      and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$fn$;
grant execute on function public.is_amin() to authenticated;

-- مين أنا: أمين ولا لأ، وصلاحياتي في اللوحة (null = كل الصفحات)
create or replace function public.my_amin()
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select jsonb_build_object(
    'amin', coalesce((select a.active from public.amins a where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))), false),
    'tabs', (select a.tabs from public.amins a where a.active and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  );
$fn$;
grant execute on function public.my_amin() to authenticated;

-- ---------------------------------------------------------------------------
-- ٤) القفل على السيرفر
-- ---------------------------------------------------------------------------

-- (أ) تعيين مخدوم لخادم: الأمين بس. تغيير الحالة أو الملاحظة أو ميعاد المتابعة
--     بيفضل زي ما هو للخادم على مخدوميه.
create or replace function public.follow_state_guard_assign()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  n jsonb := to_jsonb(new);
begin
  if coalesce(n ->> 'assigned_email', '') is distinct from coalesce(o ->> 'assigned_email', '') then
    if not public.is_amin() then
      raise exception 'التعيين للأمين بس';
    end if;
    insert into public.admin_audit (actor, action, target, detail)
    values (lower(coalesce(auth.jwt() ->> 'email', '')), 'assign', n ->> 'member_id',
            jsonb_build_object('from', o ->> 'assigned_email', 'to', n ->> 'assigned_email'));
  end if;
  return new;
end
$fn$;

drop trigger if exists follow_state_guard_assign on public.follow_state;
create trigger follow_state_guard_assign
before insert or update on public.follow_state
for each row execute function public.follow_state_guard_assign();

-- (ب) فتح/قفل اجتماع أو تغيير كوده: الأمين بس
create or replace function public.att_cfg_guard_open()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  n jsonb := to_jsonb(new);
begin
  if coalesce(n ->> 'is_open', '') is distinct from coalesce(o ->> 'is_open', '')
     or coalesce(n ->> 'open_until', '') is distinct from coalesce(o ->> 'open_until', '')
     or coalesce(n ->> 'code', '') is distinct from coalesce(o ->> 'code', '')
     or coalesce(n ->> 'require_code', '') is distinct from coalesce(o ->> 'require_code', '') then
    if not public.is_amin() then
      raise exception 'فتح وقفل الحضور للأمين بس';
    end if;
    insert into public.admin_audit (actor, action, target, detail)
    values (lower(coalesce(auth.jwt() ->> 'email', '')), 'att_open', n ->> 'event_id',
            jsonb_build_object('from', o ->> 'is_open', 'to', n ->> 'is_open'));
  end if;
  return new;
end
$fn$;

drop trigger if exists att_cfg_guard_open on public.attendance_cfg;
create trigger att_cfg_guard_open
before insert or update on public.attendance_cfg
for each row execute function public.att_cfg_guard_open();

-- ---------------------------------------------------------------------------
-- ٥) الدوال اللي الصفحة بتستعملها
-- ---------------------------------------------------------------------------

-- كل حاجة الصفحة محتاجاها في نداء واحد
create or replace function public.admin_people()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.is_amin() then raise exception 'not_amin'; end if;
  return jsonb_build_object(
    'me', me,
    'amins', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'email', a.email, 'name', a.name, 'tabs', a.tabs,
        'added_by', a.added_by, 'added_at', a.added_at) order by a.added_at), '[]'::jsonb)
      from public.amins a where a.active
    ),
    'removed', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'email', a.email, 'removed_by', a.removed_by, 'removed_at', a.removed_at) order by a.removed_at desc), '[]'::jsonb)
      from (select * from public.amins where not active order by removed_at desc limit 20) a
    ),
    'staff', (
      select coalesce(jsonb_agg(s.email order by s.email), '[]'::jsonb) from public.staff s
    ),
    'pending', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'target', p.target_email,
        'by', p.requested_by, 'at', p.requested_at) order by p.requested_at desc), '[]'::jsonb)
      from public.admin_requests p where p.status = 'pending'
    ),
    'log', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'at', x.at, 'actor', x.actor, 'action', x.action, 'target', x.target) order by x.at desc), '[]'::jsonb)
      from (select * from public.admin_audit where action <> 'is_amin_before' order by at desc limit 40) x
    )
  );
end
$fn$;
grant execute on function public.admin_people() to authenticated;

-- طلب إضافة أو شيل أمين (محتاج موافقة أمين تاني)
create or replace function public.admin_amin_request(p_email text, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  em text := lower(btrim(coalesce(p_email, '')));
  n_active int;
  id uuid;
begin
  if not public.is_amin() then raise exception 'not_amin'; end if;
  if em = '' or position('@' in em) = 0 then raise exception 'اكتب إيميل صح'; end if;
  if p_kind not in ('add', 'remove') then raise exception 'نوع الطلب غلط'; end if;

  select count(*) into n_active from public.amins where active;
  if p_kind = 'remove' then
    if not exists (select 1 from public.amins a where a.active and lower(a.email) = em) then
      raise exception 'الإيميل ده مش أمين';
    end if;
    if n_active <= 1 then raise exception 'مينفعش يتشال آخر أمين'; end if;
  else
    if exists (select 1 from public.amins a where a.active and lower(a.email) = em) then
      raise exception 'الإيميل ده أمين أصلاً';
    end if;
  end if;

  if exists (select 1 from public.admin_requests r where r.status = 'pending' and r.kind = p_kind and lower(r.target_email) = em) then
    raise exception 'فيه طلب زي ده مستني موافقة';
  end if;

  insert into public.admin_requests (kind, target_email, requested_by)
  values (p_kind, em, me) returning id into id;

  insert into public.admin_audit (actor, action, target, detail)
  values (me, 'request_' || p_kind, em, jsonb_build_object('request_id', id));

  return jsonb_build_object('id', id, 'kind', p_kind, 'target', em);
end
$fn$;
grant execute on function public.admin_amin_request(text, text) to authenticated;

-- موافقة أو رفض — لازم أمين تاني غير صاحب الطلب
create or replace function public.admin_amin_decide(p_id uuid, p_ok boolean)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r public.admin_requests;
  n_active int;
begin
  if not public.is_amin() then raise exception 'not_amin'; end if;
  select * into r from public.admin_requests where id = p_id;
  if r.id is null then raise exception 'الطلب مش موجود'; end if;
  if r.status <> 'pending' then raise exception 'الطلب ده اتحسم خلاص'; end if;
  if lower(r.requested_by) = me then raise exception 'لازم أمين تاني هو اللي يوافق على طلبك'; end if;

  if not p_ok then
    update public.admin_requests set status = 'rejected', decided_by = me, decided_at = now() where id = p_id;
    insert into public.admin_audit (actor, action, target, detail) values (me, 'reject_' || r.kind, r.target_email, jsonb_build_object('request_id', p_id));
    return jsonb_build_object('ok', false, 'kind', r.kind, 'target', r.target_email);
  end if;

  if r.kind = 'add' then
    insert into public.amins (email, active, added_by, added_at)
    values (lower(r.target_email), true, r.requested_by, now())
    on conflict (email) do update set active = true, removed_by = null, removed_at = null, added_by = r.requested_by, added_at = now();
    -- كمان لازم يبقى في staff عشان يقدر يفتح لوحة الأمين
    insert into public.staff (email) values (lower(r.target_email)) on conflict do nothing;
  else
    select count(*) into n_active from public.amins where active;
    if n_active <= 1 then raise exception 'مينفعش يتشال آخر أمين'; end if;
    update public.amins set active = false, removed_by = me, removed_at = now() where lower(email) = lower(r.target_email);
  end if;

  update public.admin_requests set status = 'approved', decided_by = me, decided_at = now() where id = p_id;
  insert into public.admin_audit (actor, action, target, detail)
  values (me, 'approve_' || r.kind, r.target_email, jsonb_build_object('request_id', p_id, 'requested_by', r.requested_by));

  return jsonb_build_object('ok', true, 'kind', r.kind, 'target', r.target_email);
end
$fn$;
grant execute on function public.admin_amin_decide(uuid, boolean) to authenticated;

-- صلاحيات أمين في اللوحة (null = كل الصفحات). بتتطبق على طول، ومحتاجة أمين بس.
create or replace function public.admin_amin_tabs(p_email text, p_tabs text[])
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  em text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.is_amin() then raise exception 'not_amin'; end if;
  if not exists (select 1 from public.amins a where a.active and lower(a.email) = em) then
    raise exception 'الإيميل ده مش أمين';
  end if;
  update public.amins set tabs = p_tabs where lower(email) = em;
  insert into public.admin_audit (actor, action, target, detail)
  values (me, 'set_tabs', em, jsonb_build_object('tabs', p_tabs));
  return jsonb_build_object('ok', true, 'tabs', p_tabs);
end
$fn$;
grant execute on function public.admin_amin_tabs(text, text[]) to authenticated;

-- سجل كامل (للأمين)
create or replace function public.admin_log(p_limit int default 100)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
begin
  if not public.is_amin() then raise exception 'not_amin'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('at', x.at, 'actor', x.actor, 'action', x.action, 'target', x.target, 'detail', x.detail) order by x.at desc)
    from (select * from public.admin_audit where action <> 'is_amin_before' order by at desc limit greatest(1, least(500, coalesce(p_limit, 100)))) x
  ), '[]'::jsonb);
end
$fn$;
grant execute on function public.admin_log(int) to authenticated;

-- ============================================================================
-- ٦) استعلامات التأكيد (شغّلها لوحدها بعد ما الملف يخلص)
-- ============================================================================
-- (أ) الأمناء الحاليين:
-- select email, active, added_by, added_at from public.amins order by added_at;
--
-- (ب) الدالة بقت من الجدول:
-- select proname, prosrc like '%from public.amins%' as reads_table
-- from pg_proc where proname = 'is_amin';
--
-- (ج) التعيين مقفول على الخادم — جرّبها بحساب خادم من التطبيق، أو من هنا:
-- select public.is_amin();
--
-- (د) مفيش ولا أمين مسجّل (لازم ترجع رقم أكبر من صفر):
-- select count(*) from public.amins where active;
--
-- (هـ) آخر اللي حصل:
-- select at, actor, action, target from public.admin_audit order by at desc limit 20;

-- ============================================================================
-- ٧) الرجوع (لو احتجت ترجع is_amin() القديمة بالظبط، والأقفال تتشال)
-- ============================================================================
-- drop trigger if exists follow_state_guard_assign on public.follow_state;
-- drop function if exists public.follow_state_guard_assign();
-- drop trigger if exists att_cfg_guard_open on public.attendance_cfg;
-- drop function if exists public.att_cfg_guard_open();
-- drop function if exists public.admin_people();
-- drop function if exists public.admin_amin_request(text, text);
-- drop function if exists public.admin_amin_decide(uuid, boolean);
-- drop function if exists public.admin_amin_tabs(text, text[]);
-- drop function if exists public.admin_log(int);
-- drop function if exists public.my_amin();
-- do $do$
-- declare d text;
-- begin
--   select detail ->> 'def' into d from public.admin_audit
--    where action = 'is_amin_before' order by at desc limit 1;
--   if d is not null then execute d; end if;
-- end $do$;
-- (الجداول amins / admin_requests / admin_audit بتفضل موجودة، مابيأثرش على حاجة)
