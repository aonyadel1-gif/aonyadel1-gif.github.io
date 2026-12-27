-- ============================================================
-- فحص أمني للقراءة فقط (مش بيغيّر أي حاجة)
-- شغّله كله مرة واحدة في Supabase → SQL Editor → New query → Run
-- وابعت النتيجة زي ما هي.
-- ============================================================

-- ١) كل جداول public: هل RLS شغال ولا لأ؟ (اللي RLS مقفول عليه = مفتوح للكل)
select c.relname as "table",
       c.relrowsecurity as "rls_on",
       c.relforcerowsecurity as "forced"
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relrowsecurity asc, c.relname;

-- ٢) كل السياسات على الجداول وعلى التخزين
select schemaname as "schema",
       tablename as "table",
       policyname as "policy",
       permissive,
       roles,
       cmd,
       qual as "using",
       with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, cmd, policyname;

-- ٣) الـbuckets: عام ولا خاص، والحدود
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by name;

-- ٤) الدوال اللي بتشتغل بصلاحية المالك (security definer) — دي اللي لازم تتأمن
select p.proname as "function",
       pg_get_function_identity_arguments(p.oid) as "args",
       p.prosecdef as "security_definer",
       p.proacl as "grants"
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
order by p.proname;

-- ٥) إيه اللي الزائر (anon) يقدر يعمله على الجداول
select table_name, privilege_type
from information_schema.role_table_grants
where grantee = 'anon' and table_schema = 'public'
order by table_name, privilege_type;

-- ٦) كام صف في كل جدول حسّاس (عشان نعرف لو فيه تسريب فعلاً)
select 'members' as t, count(*) from public.members
union all select 'notes', count(*) from public.notes
union all select 'follow_state', count(*) from public.follow_state
union all select 'attendance', count(*) from public.attendance
union all select 'prayers', count(*) from public.prayers
union all select 'form_responses', count(*) from public.form_responses
union all select 'staff', count(*) from public.staff;
