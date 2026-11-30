# Restore guide (ava app)

This private repo is refreshed every night (01:17 UTC) by the "Backup" workflow.

## What is inside
- `data/public.sql.gz` - all tables and data of the app (members, content, settings, etc.) plus schema, functions, policies.
- `data/auth_users.csv.gz`, `data/auth_identities.csv.gz` - login accounts (one JSON row per account, password hashes included) so members keep their passwords.
- `data/storage_objects.csv`, `data/buckets.txt` - list of every stored file and which bucket is public.
- `files/<bucket>/...` - copies of files from PUBLIC buckets.
- `code.bundle` - the whole app code with full history (git bundle).
- `LAST_BACKUP.txt` - time of the last good run.

## NOT inside
- Files in PRIVATE buckets (only the list is saved).
- Edge function CODE (push notifications, AI, email) and its SECRETS (Gemini key, Gmail app password, VAPID keys, cron secret). Code can be copied from the Supabase dashboard (Edge Functions page) by hand; secrets must be re-created.
- Supabase project settings (auth providers, SMTP, redirect URLs).

## Restore into a new Supabase project (free)
1. Create a project at supabase.com. Copy its connection string (Session pooler).
2. `git clone` this repo, then:
   `gunzip -k data/*.gz`
   `psql "$NEW_DB_URL" -f data/public.sql`
   Accounts (run in psql against the new project):
   `create table tmp_u(j jsonb); create table tmp_i(j jsonb);`
   `\copy tmp_u from 'data/auth_users.csv' csv` and `\copy tmp_i from 'data/auth_identities.csv' csv`
   then insert only the non-generated columns, for example:
   ```
   do $$ declare c text; begin
   select string_agg(quote_ident(column_name),',') into c from information_schema.columns where table_schema='auth' and table_name='users' and is_generated='NEVER';
   execute format('insert into auth.users (%s) select %s from tmp_u, jsonb_populate_record(null::auth.users, j) r', c, c);
   select string_agg(quote_ident(column_name),',') into c from information_schema.columns where table_schema='auth' and table_name='identities' and is_generated='NEVER';
   execute format('insert into auth.identities (%s) select %s from tmp_i, jsonb_populate_record(null::auth.identities, j) r', c, c);
   end $$; drop table tmp_u, tmp_i;
   ```
   (Do this BEFORE loading public.sql if public tables reference auth.users.)
3. Create the same buckets (Storage page) with the same names/public flags (see `data/buckets.txt`), then upload `files/<bucket>/*`.
4. Re-create the edge functions (copy their code from the old dashboard while it still works) and set their secrets again. Re-create the pg_cron jobs too (see the cron.job table in public.sql if listed, otherwise ask a helper).
5. In the app code, change the Supabase URL and anon key to the new project (src/lib/supabase.js, or the .env used at build).

## Restore the code on another host
`git clone code.bundle app && cd app && git checkout main` then `npm ci && npm run build`; upload `dist/` to any static host (Netlify, Cloudflare Pages, GitHub Pages of a new account).

## Keeping it alive
- GitHub disables scheduled workflows after 60 days with no repo activity; the nightly commit counts as activity, so it keeps itself running. Check `LAST_BACKUP.txt` once a month.
- If the backup login `backup_ro` password changes, update the secret DB_URL (Settings > Secrets > Actions).

## Also restore
- Edge function code: docs/edge-functions/ in the private ava-backup repo (secrets must be re-entered by hand, see the README there).
- Cron jobs: docs/cron.sql (ava-backup repo).
- Private files are in files/<bucket>/ (member-photos, task-files, member-posters, birthday-private); re-upload to buckets of the same name.
- See docs/RENEWALS.md for what to watch.
