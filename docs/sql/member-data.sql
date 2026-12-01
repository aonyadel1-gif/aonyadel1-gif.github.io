-- تصدير/حذف بيانات عضو واحد (تبويب الأعضاء → تخريج/نسخة/حذف)
-- إضافي فقط: بينشئ دالتين جديدتين، مابيغيّرش أي حاجة موجودة.

create or replace function public.staff_export_member(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  m public.members;
  ph text;
  nk text;
  nm text;
  fl jsonb;
begin
  if not public.is_amin() then raise exception 'not_admin'; end if;
  select * into m from public.members where id = p_id;
  if m.id is null then raise exception 'member_not_found'; end if;

  ph := right(regexp_replace(coalesce(m.phone, ''), '\D', '', 'g'), 10);
  nm := btrim(coalesce(m.full_name, ''));
  nk := lower(btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(m.full_name, ''), '[أإآ]', 'ا', 'g'), 'ة', 'ه', 'g'), 'ى', 'ي', 'g')));

  select coalesce(jsonb_agg(x), '[]'::jsonb) into fl from (
    select 'member-photos'::text as bucket, m.photo_path as path where m.photo_path is not null
    union all
    select 'member-posters', p.image_path from public.member_posters p where p.member_id = p_id and p.image_path is not null
    union all
    select 'birthday-private', b.photo_path from public.birthday_posts b where b.member_id = p_id and b.photo_path is not null
    union all
    select 'task-files', f from public.training_submissions t cross join lateral unnest(coalesce(t.files, '{}'::text[])) f
      where coalesce(m.email, '') <> '' and lower(t.email) = lower(m.email)
    union all
    select 'task-files', f from public.servant_submissions s cross join lateral jsonb_array_elements_text(coalesce(s.files, '[]'::jsonb)) f
      where coalesce(m.email, '') <> '' and lower(s.email) = lower(m.email)
  ) x;

  return jsonb_build_object(
    'exported_at', now(),
    'member', to_jsonb(m),
    'tables', jsonb_build_object(
      'attendance', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.attendance t where t.member_id = p_id),
      'birthday_posts', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.birthday_posts t where t.member_id = p_id),
      'birthday_viewers', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.birthday_viewers t where t.member_id = p_id),
      'daily_answers', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.daily_answers t where t.member_id = p_id),
      'device_requests', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.device_requests t where t.member_id = p_id),
      'follow_state', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.follow_state t where t.member_id = p_id),
      'greeting_recipients', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.greeting_recipients t where t.member_id = p_id),
      'member_accounts', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.member_accounts t where t.member_id = p_id),
      'member_entry_ok', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.member_entry_ok t where t.member_id = p_id),
      'member_posters', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.member_posters t where t.member_id = p_id),
      'member_presence', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.member_presence t where t.member_id = p_id),
      'notes', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.notes t where t.member_id = p_id),
      'push_subscriptions', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.push_subscriptions t where t.member_id = p_id),
      'quiz_attempts', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.quiz_attempts t where t.member_id = p_id),
      'story_hearts', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.story_hearts t where t.member_id = p_id),
      'story_replies', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.story_replies t where t.member_id = p_id),
      'story_views', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.story_views t where t.member_id = p_id),
      'training_submissions', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.training_submissions t where coalesce(m.email, '') <> '' and lower(t.email) = lower(m.email)),
      'servant_submissions', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.servant_submissions t where coalesce(m.email, '') <> '' and lower(t.email) = lower(m.email)),
      'servant_fines', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.servant_fines t where coalesce(m.email, '') <> '' and lower(t.email) = lower(m.email)),
      'quiz_results', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.quiz_results t where t.name_key = nk),
      'dq_attempts', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.dq_attempts t where t.phone10 = ph),
      'member_entry_attempts', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.member_entry_attempts t where t.phone10 = ph),
      'prayers', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.prayers t where btrim(t.name) = nm),
      'member_quotes', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.member_quotes t where btrim(t.name) = nm)
    ),
    'files', fl
  );
end $fn$;

create or replace function public.staff_delete_member(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  m public.members;
  ph text;
  nk text;
  nm text;
  fl jsonb;
  c jsonb := '{}'::jsonb;
  n int;
  uids uuid[];
  auth_del boolean := false;
  uniq boolean := false;
begin
  if not public.is_amin() then raise exception 'not_admin'; end if;
  select * into m from public.members where id = p_id;
  if m.id is null then raise exception 'member_not_found'; end if;
  if coalesce(m.email, '') <> '' and exists (select 1 from public.staff s where lower(s.email) = lower(m.email)) then
    raise exception 'member_is_staff';
  end if;

  ph := right(regexp_replace(coalesce(m.phone, ''), '\D', '', 'g'), 10);
  nm := btrim(coalesce(m.full_name, ''));
  nk := lower(btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(m.full_name, ''), '[أإآ]', 'ا', 'g'), 'ة', 'ه', 'g'), 'ى', 'ي', 'g')));
  -- الاسم لو مش فريد مانمسحش حاجة متسجلة بالاسم بس (احتياطي)
  uniq := (select count(*) from public.members x where lower(btrim(x.full_name)) = lower(nm)) <= 1;

  select coalesce(jsonb_agg(x), '[]'::jsonb) into fl from (
    select 'member-photos'::text as bucket, m.photo_path as path where m.photo_path is not null
    union all
    select 'member-posters', p.image_path from public.member_posters p where p.member_id = p_id and p.image_path is not null
    union all
    select 'birthday-private', b.photo_path from public.birthday_posts b where b.member_id = p_id and b.photo_path is not null
    union all
    select 'task-files', f from public.training_submissions t cross join lateral unnest(coalesce(t.files, '{}'::text[])) f
      where coalesce(m.email, '') <> '' and lower(t.email) = lower(m.email)
    union all
    select 'task-files', f from public.servant_submissions s cross join lateral jsonb_array_elements_text(coalesce(s.files, '[]'::jsonb)) f
      where coalesce(m.email, '') <> '' and lower(s.email) = lower(m.email)
  ) x;

  select array_agg(user_id) into uids from public.member_accounts where member_id = p_id;

  delete from public.attendance where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('attendance', n);
  delete from public.birthday_posts where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('birthday_posts', n);
  delete from public.birthday_viewers where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('birthday_viewers', n);
  delete from public.daily_answers where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('daily_answers', n);
  delete from public.device_requests where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('device_requests', n);
  delete from public.follow_state where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('follow_state', n);
  delete from public.greeting_recipients where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('greeting_recipients', n);
  delete from public.member_entry_ok where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('member_entry_ok', n);
  delete from public.member_posters where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('member_posters', n);
  delete from public.member_presence where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('member_presence', n);
  delete from public.notes where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('notes', n);
  delete from public.push_subscriptions where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('push_subscriptions', n);
  delete from public.quiz_attempts where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('quiz_attempts', n);
  delete from public.story_hearts where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('story_hearts', n);
  delete from public.story_replies where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('story_replies', n);
  delete from public.story_views where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('story_views', n);

  if coalesce(m.email, '') <> '' then
    delete from public.training_submissions where lower(email) = lower(m.email); get diagnostics n = row_count; c := c || jsonb_build_object('training_submissions', n);
    delete from public.servant_submissions where lower(email) = lower(m.email); get diagnostics n = row_count; c := c || jsonb_build_object('servant_submissions', n);
    delete from public.servant_fines where lower(email) = lower(m.email); get diagnostics n = row_count; c := c || jsonb_build_object('servant_fines', n);
  end if;

  delete from public.dq_attempts where phone10 = ph; get diagnostics n = row_count; c := c || jsonb_build_object('dq_attempts', n);
  delete from public.member_entry_attempts where phone10 = ph; get diagnostics n = row_count; c := c || jsonb_build_object('member_entry_attempts', n);

  if uniq then
    delete from public.quiz_results where name_key = nk; get diagnostics n = row_count; c := c || jsonb_build_object('quiz_results', n);
    delete from public.prayers where btrim(name) = nm; get diagnostics n = row_count; c := c || jsonb_build_object('prayers', n);
    delete from public.member_quotes where btrim(name) = nm; get diagnostics n = row_count; c := c || jsonb_build_object('member_quotes', n);
  end if;

  delete from public.member_accounts where member_id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('member_accounts', n);
  delete from public.members where id = p_id; get diagnostics n = row_count; c := c || jsonb_build_object('members', n);

  if uids is not null and array_length(uids, 1) > 0 then
    begin
      delete from auth.users where id = any(uids);
      auth_del := true;
    exception when others then
      auth_del := false;
    end;
  end if;

  return jsonb_build_object('deleted', c, 'files', fl, 'auth_deleted', auth_del, 'name_unique', uniq);
end $fn$;
