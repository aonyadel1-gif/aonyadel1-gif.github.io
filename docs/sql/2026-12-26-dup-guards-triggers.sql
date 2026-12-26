-- منع تكرار التسجيل: تريجرين على members و staff_requests
-- (نسخة مطابقة لما هو شغال على السيرفر من 26 ديسمبر)
-- ملاحظة مهمة: الخادم أصلاً عضو في الأسرة، فالتريجرين بيفحصوا التكرار جوه نفس النوع بس:
--   members: التكرار جوه members
--   staff_requests: التكرار جوه staff_requests و staff
-- مفيش فهارس فريدة هنا؛ الفهارس بتتضاف بعد تنضيف المتبقي.

create or replace function public.ava_pn(p text) returns text
language sql immutable as
'select right(regexp_replace(coalesce($1,''''),''[^0-9]'','''','''g'''),11)';

create or replace function public.ava_em(p text) returns text
language sql immutable as
'select lower(btrim(coalesce($1,'''')))';

create or replace function public.ava_member_guard() returns trigger
language plpgsql security definer set search_path = public as '
declare p text;
begin
p := public.ava_pn(new.phone);
if p is null or p = '''' then return new; end if;
if exists (select 1 from public.members m where public.ava_pn(m.phone) = p and m.id is distinct from new.id) then
raise exception ''duplicate key: الرقم ده مسجل بالفعل كعضو'';
end if;
return new;
end';

create or replace function public.ava_request_guard() returns trigger
language plpgsql security definer set search_path = public as '
declare p text; e text;
begin
p := public.ava_pn(new.phone);
e := public.ava_em(new.email);
if e <> '''' and exists (select 1 from public.staff s where public.ava_em(s.email) = e) then
raise exception ''البريد ده مسجل بالفعل كأمين'';
end if;
if e <> '''' and exists (select 1 from public.staff_requests r where public.ava_em(r.email) = e) then
raise exception ''البريد ده له طلب مسجل بالفعل'';
end if;
if p <> '''' and exists (select 1 from public.staff_requests r where public.ava_pn(r.phone) = p) then
raise exception ''الرقم ده له طلب مسجل بالفعل'';
end if;
return new;
end';

drop trigger if exists ava_member_no_dupe on public.members;
create trigger ava_member_no_dupe before insert on public.members
for each row execute function public.ava_member_guard();

drop trigger if exists ava_request_no_dupe on public.staff_requests;
create trigger ava_request_no_dupe before insert on public.staff_requests
for each row execute function public.ava_request_guard();
