-- 2026-12-25 · دخول الأعضاء بكلمة سر (بدل انتظار موافقة الأمين)
-- كل التغييرات إضافية: عمودين جداد + دالة جديدة. الدالة القديمة member_enter زي ما هي.
-- الرجوع للخلف: drop function member_enter_pw(text,text,text); alter table members drop column password_hash, drop column password_set_at;

-- 1) تخزين كلمة السر (هاش bcrypt — مش نص صريح). فاضي = العضو لسه ما اختارش كلمة سر.
create extension if not exists pgcrypto;

alter table public.members add column if not exists password_hash text;
alter table public.members add column if not exists password_set_at timestamptz;

comment on column public.members.password_hash is 'هاش bcrypt لكلمة سر العضو — مش بيتعرض لأي عميل';

-- 2) دخول العضو: اسم + رقم + كلمة سر
--    أول مرة: بتتحفظ الكلمة وبيتفتح له على طول (من غير انتظار موافقة).
--    بعد كده: لازم نفس الكلمة.
--    الربط بالجهاز ومنع الجهاز التاني بيفضل زي ما هو (بينده member_enter القديمة في الآخر).
create or replace function public.member_enter_pw(p_phone text, p_name text, p_password text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_phone text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10);
  v_name  text := lower(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')));
  v_pw    text := coalesce(p_password, '');
  m       record;
begin
  if auth.uid() is null then return 'no_session'; end if;
  if length(v_phone) < 10 then return 'bad_phone'; end if;
  if length(v_name) < 3 then return 'bad_name'; end if;
  if length(v_pw) < 6 then return 'weak_password'; end if;

  select id, password_hash into m
  from public.members
  where right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = v_phone
    and lower(btrim(regexp_replace(coalesce(full_name, ''), '\s+', ' ', 'g'))) = v_name
  order by created_at
  limit 1;

  if m.id is null then return 'not_found'; end if;

  if m.password_hash is null then
    -- أول دخول: بنحفظ الكلمة وبنقبله على طول (مفيش انتظار موافقة)
    update public.members
       set password_hash = crypt(v_pw, gen_salt('bf')),
           password_set_at = now(),
           status = 'accepted'
     where id = m.id;
  elsif crypt(v_pw, m.password_hash) <> m.password_hash then
    return 'bad_password';
  end if;

  -- الربط بالجهاز والتحقق من الجهاز التاني زي ما هو
  return public.member_enter(p_phone, p_name);
end
$fn$;

revoke all on function public.member_enter_pw(text, text, text) from public;
grant execute on function public.member_enter_pw(text, text, text) to anon, authenticated;
