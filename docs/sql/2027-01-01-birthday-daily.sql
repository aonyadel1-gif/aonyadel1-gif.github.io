-- ============================================================
-- عيد الميلاد اليومي + تهاني الأعضاء + الرد على التهنئة + تتبّع مين شاف
-- إضافي بالكامل: عمودين جداد على جدول التهاني الموجود + دوال جديدة.
-- مفيش أي تغيير على أي صف موجود، ومفيش أي دالة قديمة بتتغير.
-- لازم الملف ده يتنفذ مرة واحدة في Supabase SQL Editor قبل ما الرد والتتبّع يشتغلوا.
-- ============================================================

-- ٠) وقت تجهيز قايمة عيد الميلاد اليومي (الأمين بيغيّره من اللوحة). الافتراضي ٨ الصبح.
insert into public.site_settings (key, value)
values ('bday_prep_time', '08:00')
on conflict (key) do nothing;

-- ١) الرد على التهنئة: عمودين جداد على جدول birthday_wishes (إضافة بس)
alter table public.birthday_wishes add column if not exists reply text;
alter table public.birthday_wishes add column if not exists replied_at timestamptz;

-- ============================================================
-- ٢) التهنئة توصل لصاحب عيد الميلاد في صندوق الإشعارات
--    (تريجر على الجدول الموجود: بيشتغل مع أي تهنئة بتتكتب من أي مكان في التطبيق)
--    ولو الأمين عدّل نص التهنئة أو خفاها أو مسحها، الإشعار بيتظبط معاها.
-- ============================================================
create or replace function public.bday_wish_sync()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  k text;
  v_title text;
begin
  if tg_op = 'DELETE' then
    delete from public.member_notifications
     where kind = 'bwish' and ref_key = 'bwish:' || old.id::text;
    return old;
  end if;

  k := 'bwish:' || new.id::text;
  v_title := '💌 تهنئة من ' || coalesce(nullif(btrim(new.author_first), ''), 'عضو من الأسرة');

  if coalesce(new.hidden, false) then
    delete from public.member_notifications where kind = 'bwish' and ref_key = k;
    return new;
  end if;

  if exists (select 1 from public.member_notifications where kind = 'bwish' and ref_key = k) then
    update public.member_notifications
       set title = v_title,
           body = left(new.body, 500)
     where kind = 'bwish' and ref_key = k;
  else
    insert into public.member_notifications (member_id, kind, ref_key, title, body, go, created_at)
    values (new.poster_member_id, 'bwish', k, v_title, left(new.body, 500), 'bday', now());
  end if;
  return new;
end
$fn$;

drop trigger if exists bday_wish_sync on public.birthday_wishes;
create trigger bday_wish_sync
after insert or update of body, hidden or delete on public.birthday_wishes
for each row execute function public.bday_wish_sync();

-- ============================================================
-- ٣) الرد على التهنئة: صاحب عيد الميلاد بس هو اللي يرد، والرد بيوصل لصاحب التهنئة
-- ============================================================
create or replace function public.birthday_wish_reply(p_wish uuid, p_text text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_me uuid;
  w public.birthday_wishes;
  v_txt text := btrim(coalesce(p_text, ''));
  v_name text;
begin
  select id into v_me from public.my_member() limit 1;
  if v_me is null then return 'no'; end if;
  if length(v_txt) < 1 or length(v_txt) > 300 then return 'bad'; end if;

  select * into w from public.birthday_wishes where id = p_wish;
  if w.id is null then return 'missing'; end if;
  if w.poster_member_id <> v_me then return 'not_mine'; end if;

  update public.birthday_wishes
     set reply = v_txt, replied_at = now()
   where id = p_wish;

  select coalesce(nullif(split_part(btrim(full_name), ' ', 1), ''), 'صاحب العيد')
    into v_name
    from public.members where id = v_me;

  if w.author_member_id is not null and w.author_member_id <> v_me then
    if exists (
      select 1 from public.member_notifications
       where kind = 'bwreply' and ref_key = 'bwreply:' || p_wish::text
    ) then
      update public.member_notifications
         set body = left(v_txt, 500), title = '💬 ' || v_name || ' رد على تهنئتك', created_at = now()
       where kind = 'bwreply' and ref_key = 'bwreply:' || p_wish::text;
    else
      insert into public.member_notifications (member_id, kind, ref_key, title, body, go, created_at)
      values (w.author_member_id, 'bwreply', 'bwreply:' || p_wish::text,
              '💬 ' || v_name || ' رد على تهنئتك', left(v_txt, 500), 'bday', now());
    end if;
  end if;

  return 'ok';
end
$fn$;
grant execute on function public.birthday_wish_reply(uuid, text) to authenticated;

-- ============================================================
-- ٤) التهاني اللي وصلت لصاحب العيد النهارده (ومعاها الرد لو موجود)
-- ============================================================
create or replace function public.my_bday_wishes()
returns table(id uuid, author_first text, body text, reply text, replied_at timestamptz, created_at timestamptz)
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select w.id,
         coalesce(w.author_first, 'عضو') as author_first,
         w.body,
         w.reply,
         w.replied_at,
         w.created_at
    from public.birthday_wishes w
   where w.poster_member_id = (select id from public.my_member() limit 1)
     and coalesce(w.hidden, false) = false
     and (w.created_at at time zone 'Africa/Cairo')::date = (now() at time zone 'Africa/Cairo')::date
   order by w.created_at;
$fn$;
grant execute on function public.my_bday_wishes() to authenticated;

-- ============================================================
-- ٥) التهاني اللي أنا كتبتها، ورد صاحب العيد عليها (عشان تبان للطرفين)
-- ============================================================
create or replace function public.my_bday_wishes_sent(p_days int default 30)
returns table(id uuid, to_member uuid, to_name text, body text, reply text, replied_at timestamptz, created_at timestamptz)
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select w.id,
         w.poster_member_id as to_member,
         coalesce(m.full_name, '—') as to_name,
         w.body,
         w.reply,
         w.replied_at,
         w.created_at
    from public.birthday_wishes w
    left join public.members m on m.id = w.poster_member_id
   where w.author_member_id = (select id from public.my_member() limit 1)
     and w.created_at >= now() - make_interval(days => greatest(1, least(180, coalesce(p_days, 30))))
   order by w.created_at desc
   limit 100;
$fn$;
grant execute on function public.my_bday_wishes_sent(int) to authenticated;

-- ============================================================
-- ٦) تعديل ومسح رسالة اتبعتت لعضو (الأمين بس) — عشان التتبّع والتحكم
--    العضو بيقدر يكتب على إشعاراته هو بس، فالتعديل والمسح لصفوف حد تاني بيمر من هنا.
-- ============================================================
create or replace function public.notif_admin_edit(p_ids uuid[], p_title text, p_body text)
returns int
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare n int;
begin
  if not public.is_staff() then raise exception 'not_staff'; end if;
  if p_ids is null or array_length(p_ids, 1) is null then return 0; end if;
  update public.member_notifications
     set title = coalesce(nullif(btrim(p_title), ''), title),
         body = p_body
   where id = any(p_ids);
  get diagnostics n = row_count;
  return n;
end
$fn$;
grant execute on function public.notif_admin_edit(uuid[], text, text) to authenticated;

create or replace function public.notif_admin_delete(p_ids uuid[])
returns int
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare n int;
begin
  if not public.is_staff() then raise exception 'not_staff'; end if;
  if p_ids is null or array_length(p_ids, 1) is null then return 0; end if;
  delete from public.member_notifications where id = any(p_ids);
  get diagnostics n = row_count;
  return n;
end
$fn$;
grant execute on function public.notif_admin_delete(uuid[]) to authenticated;

-- ============================================================
-- ٧) استعلامات تأكيد (شغّلها لوحدها بعد ما الملف يخلص)
-- ============================================================
-- select public.my_bday_wishes();
-- select public.my_bday_wishes_sent(30);
-- select kind, count(*) from public.member_notifications where kind in ('bwish','bwreply','bday') group by 1;
-- select key, value from public.site_settings where key = 'bday_prep_time';

-- ============================================================
-- ٨) الرجوع (لو حبيت تلغي كل حاجة من غير ما تلمس بيانات)
-- ============================================================
-- drop trigger if exists bday_wish_sync on public.birthday_wishes;
-- drop function if exists public.bday_wish_sync();
-- drop function if exists public.birthday_wish_reply(uuid, text);
-- drop function if exists public.my_bday_wishes();
-- drop function if exists public.my_bday_wishes_sent(int);
-- drop function if exists public.notif_admin_edit(uuid[], text, text);
-- drop function if exists public.notif_admin_delete(uuid[]);
-- alter table public.birthday_wishes drop column if exists reply;
-- alter table public.birthday_wishes drop column if exists replied_at;
-- delete from public.site_settings where key = 'bday_prep_time';
-- delete from public.member_notifications where kind in ('bwish','bwreply');
