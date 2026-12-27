-- ============================================================================
-- الإشعارات: اسم العضو + نسبة الفتح + تذكير بعد ساعة
-- ملف واحد يتلصق مرة واحدة في Supabase > SQL Editor > Run.
-- إضافي فقط: مابيغيّرش ولا بيمسح أي جدول أو صف موجود، ومابيلمسش أي نص إشعار
-- موجود (القوالب اللي في لوحة الأمين زي ما هي).
--
-- إيه اللي بيقف شغال قبل ما يتشغّل الملف:
--   1) اسم العضو في صندوق الإشعارات (جوه التطبيق): بيظهر «{name}» زي ما هو.
--      (اسم العضو في الإشعار اللي على الموبايل شغال من غير الملف، لأنه بيتحط في التطبيق نفسه.)
--   2) كارت «نسبة الفتح» في لوحة الأمين: بيقول إنه محتاج اللصقة.
--   3) التذكير التاني: الإعدادات بتتحفظ، بس مفيش حاجة بتتبعت.
-- كل حاجة تانية في الإشعارات (القوالب، المواعيد، الصور، الإرسال اليدوي) مابتتأثرش خالص.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0) إعدادات الميزتين (بتتضاف بس لو مش موجودة، فلو ظبطتها من اللوحة مش هتتغير)
-- ---------------------------------------------------------------------------
insert into public.site_settings (key, value)
select v.key, v.value
from (values
  ('push_name_on', '1'),
  ('push_remind_on', '0'),
  ('push_remind_mins', '60'),
  ('push_remind_title', 'يا {name}، لسه ما قريتش آية النهاردة 🌿'),
  ('push_remind_body', 'آية النهاردة مستنياك — دقيقة واحدة وتخلصها. اضغط تفتحها.')
) as v(key, value)
where not exists (select 1 from public.site_settings s where s.key = v.key);

-- ---------------------------------------------------------------------------
-- 1) اسم العضو في نص الإشعار (صندوق الإشعارات)
--    - أي «{name}» في العنوان أو النص بيتحوّل لاسم العضو الأول.
--    - إشعار آية اليوم لو عنوانه مش بيبدأ بـ«يا»، بيتحط قبله «يا <الاسم>،».
--    - لو الأمين قفل «اسم العضو في الإشعار» من اللوحة (push_name_on = '0')
--      النص بيفضل زي ما هو.
-- ---------------------------------------------------------------------------
create or replace function public.notif_fill_name()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_on text;
  nm text;
begin
  v_on := coalesce((select value from public.site_settings where key = 'push_name_on'), '1');
  if v_on = '0' then return new; end if;

  select btrim(split_part(btrim(coalesce(full_name, '')), ' ', 1)) into nm
  from public.members where id = new.member_id;
  nm := coalesce(nullif(nm, ''), 'صديقنا');

  new.title := replace(coalesce(new.title, ''), '{name}', nm);
  new.body := replace(coalesce(new.body, ''), '{name}', nm);

  if coalesce(new.kind, '') in ('daily', 'verse')
     and coalesce(new.title, '') <> ''
     and position('يا ' in new.title) <> 1 then
    new.title := 'يا ' || nm || '، ' || new.title;
  end if;

  return new;
end
$fn$;

drop trigger if exists notif_fill_name on public.member_notifications;
create trigger notif_fill_name
before insert on public.member_notifications
for each row execute function public.notif_fill_name();

-- ---------------------------------------------------------------------------
-- 2) نسبة الفتح: كام عضو فتح كل إشعار، ويوم بيوم (للأمين/الخدام في اللوحة بس)
--    الأرقام من member_notifications: read_at معناه إن العضو فتح الإشعار.
-- ---------------------------------------------------------------------------
create or replace function public.push_open_stats(p_days int default 14)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  d int := greatest(1, least(90, coalesce(p_days, 14)));
  out jsonb;
begin
  if not public.is_staff() then raise exception 'not_staff'; end if;

  with r as (
    select mn.kind,
           coalesce(mn.ref_key, mn.id::text) as ref,
           min(mn.title) as title,
           min(mn.created_at) as sent_at,
           count(*)::int as sent,
           count(mn.read_at)::int as opened
    from public.member_notifications mn
    where mn.created_at >= now() - make_interval(days => d)
    group by mn.kind, coalesce(mn.ref_key, mn.id::text)
  ), dd as (
    select to_char((mn.created_at at time zone 'Africa/Cairo')::date, 'YYYY-MM-DD') as day,
           count(*)::int as sent,
           count(mn.read_at)::int as opened
    from public.member_notifications mn
    where mn.created_at >= now() - make_interval(days => d)
    group by 1
  )
  select jsonb_build_object(
    'days', d,
    'totals', (select jsonb_build_object('sent', coalesce(sum(sent), 0), 'opened', coalesce(sum(opened), 0)) from r),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'sent', sent, 'opened', opened) order by day), '[]'::jsonb) from dd),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'ref', ref, 'title', title, 'sent_at', sent_at, 'sent', sent, 'opened', opened) order by sent_at desc), '[]'::jsonb) from (select * from r order by sent_at desc limit 40) x)
  ) into out;

  return out;
end
$fn$;

grant execute on function public.push_open_stats(int) to authenticated;

-- ---------------------------------------------------------------------------
-- 3) التذكير التاني: كل ١٠ دقايق بيدوّر على إشعار تلقائي عدّى عليه الميعاد
--    ولسه ما اتفتحش، ويحط تذكير بنص مختلف في صندوق الإشعارات، ويحاول يبعته
--    على الموبايل بنفس دالة الإشعارات (daily-push) وبنفس السر اللي في الجدولة.
--    لو نداء الموبايل فشل، التذكير بيفضل في صندوق الإشعارات ومابيحصلش أي خطأ.
-- ---------------------------------------------------------------------------
create or replace function public.push_remind_tick()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_on text;
  v_mins int;
  v_title text;
  v_body text;
  cmd text;
  v_url text;
  v_secret text;
  r record;
  v_t text;
  v_b text;
  n_ins int := 0;
  n_q int := 0;
  n_f int := 0;
begin
  select value into v_on from public.site_settings where key = 'push_remind_on';
  if coalesce(v_on, '0') <> '1' then
    return jsonb_build_object('on', false, 'inserted', 0, 'queued', 0, 'failed', 0);
  end if;

  v_mins := coalesce(nullif(regexp_replace(coalesce((select value from public.site_settings where key = 'push_remind_mins'), '60'), '\D', '', 'g'), '')::int, 60);
  if v_mins < 15 then v_mins := 15; end if;
  if v_mins > 720 then v_mins := 720; end if;

  v_title := coalesce(nullif((select value from public.site_settings where key = 'push_remind_title'), ''), 'يا {name}، لسه ما فتحتش الإشعار');
  v_body := coalesce(nullif((select value from public.site_settings where key = 'push_remind_body'), ''), 'الإشعار اللي فات مستنيك — اضغط تفتحه.');

  -- رابط الدالة والسر بناخدهم من الجدولة الموجودة نفسها، مش مكتوبين هنا
  select command into cmd from cron.job where jobname = 'ava-daily-push';
  v_url := substring(cmd from 'https://[^'']+/functions/v1/daily-push');
  v_secret := substring(cmd from '''x-cron-secret''\s*,\s*''([^'']+)''');

  for r in
    select mn.id, mn.member_id, mn.go
    from public.member_notifications mn
    where mn.read_at is null
      and coalesce(mn.kind, '') in ('daily', 'verse', 'events', 'event', 'library')
      and mn.created_at <= now() - make_interval(mins => v_mins)
      and mn.created_at > now() - make_interval(mins => v_mins + 60)
      and not exists (
        select 1 from public.member_notifications x
        where x.member_id = mn.member_id
          and x.kind = 'remind'
          and x.ref_key = 'remind:' || mn.id::text
      )
    order by mn.created_at
    limit 300
  loop
    insert into public.member_notifications (member_id, kind, ref_key, title, body, go, created_at)
    values (r.member_id, 'remind', 'remind:' || r.id::text, v_title, v_body, coalesce(r.go, 'home'), now())
    returning title, body into v_t, v_b;
    n_ins := n_ins + 1;

    begin
      perform net.http_post(
        url := v_url,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
        body := jsonb_build_object('mode', 'manual', 'member_ids', jsonb_build_array(r.member_id), 'title', v_t, 'body', v_b),
        timeout_milliseconds := 15000
      );
      n_q := n_q + 1;
    exception when others then
      n_f := n_f + 1;
    end;
  end loop;

  return jsonb_build_object('on', true, 'inserted', n_ins, 'queued', n_q, 'failed', n_f, 'url_found', v_url is not null);
end
$fn$;

-- جدولة التذكير كل ١٠ دقايق (لو الجدولة القديمة موجودة بنفس الاسم بتتشال وتتعاد)
do $do$
begin
  begin
    perform cron.unschedule('ava-remind-push');
  exception when others then
    null;
  end;
  perform cron.schedule('ava-remind-push', '*/10 * * * *', $c$select public.push_remind_tick()$c$);
exception when others then
  raise notice 'مش قادر أجدول التذكير: %', sqlerrm;
end
$do$;

-- ============================================================================
-- 4) استعلامات التأكيد (شغّلها لوحدها بعد ما الملف يخلص)
-- ============================================================================
-- (أ) الدالة راجعة أرقام؟
-- select public.push_open_stats(14);
--
-- (ب) مين مستحق تذكير دلوقتي — قراءة بس، مابتبعتش حاجة:
-- select count(*) as waiting
-- from public.member_notifications mn
-- where mn.read_at is null
--   and coalesce(mn.kind, '') in ('daily', 'verse', 'events', 'event', 'library')
--   and mn.created_at <= now() - interval '60 minutes'
--   and mn.created_at > now() - interval '120 minutes';
--
-- (ج) تجربة التذكير مرة واحدة بالكامل (بتحط التذكيرات المستحقة وتبعتها):
-- select public.push_remind_tick();
--
-- (د) نتيجة الإرسال للسيرفر — 200 معناه الدالة قبلت الإرسال،
--     401/403 معناه الدالة بترفض النداء الآلي وساعتها التذكير بيوصل
--     في صندوق الإشعارات بس (محتاج سطرين في دالة daily-push):
-- select id, status_code, left(content::text, 160) as body
-- from net._http_response order by id desc limit 5;

-- ============================================================================
-- 5) الرجوع (لو حبيت تلغي كل حاجة من غير ما تلمس أي بيانات)
-- ============================================================================
-- drop trigger if exists notif_fill_name on public.member_notifications;
-- drop function if exists public.notif_fill_name();
-- drop function if exists public.push_open_stats(int);
-- do $do$ begin begin perform cron.unschedule('ava-remind-push'); exception when others then null; end; end $do$;
-- drop function if exists public.push_remind_tick();
-- delete from public.site_settings where key in ('push_name_on','push_remind_on','push_remind_mins','push_remind_title','push_remind_body');
