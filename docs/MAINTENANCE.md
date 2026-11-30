# What can stop the app, and what to do

Everything runs on the owner's own free accounts: GitHub Pages (hosting) and Supabase (database, files, login, edge functions). Nothing depends on anyone else.

1. Supabase pauses a free project after about 7 days with no activity. The database has two scheduled jobs (pg_cron) that call the project every minute and every 10 minutes, which counts as activity. If the project ever shows "Paused" in the Supabase dashboard, press Restore. Do not delete the jobs ava-daily-push and ava-lib-push.
2. Supabase free limits: 500 MB database, 1 GB file storage, 5 GB traffic per month, 50,000 monthly active users. If a limit is hit, uploads or loading can fail until the month resets or space is freed (delete old files in Storage).
3. Gmail app password (email sending) and the Gemini key: if the Google account password is changed, or the key is deleted or hits its free quota, emails or AI features stop. Create a new app password or key and save it in Supabase > Edge Functions > Secrets, under the same name.
4. Push notification keys (VAPID): do not regenerate them. If they change, everyone must turn notifications on again.
5. GitHub Pages: the repository must stay public with Pages on (branch main). Each push to main redeploys. If Actions are disabled after long inactivity, open the repo > Actions and enable them.
6. Per-page admin passwords are stored hashed. A forgotten one can be cleared by the amin in لوحة الأمين > كلمات سر الصفحات, then set again.
7. Domain: the app lives at aonyadel1-gif.github.io. If the GitHub username changes, the address, install and notification subscriptions all break.
