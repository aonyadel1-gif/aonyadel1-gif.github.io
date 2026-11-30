# Renewals and things to watch (all free tier)

| What | When | Action |
|---|---|---|
| Supabase project paused | after ~7 days of no activity (cron jobs keep it active) | Open the dashboard monthly. If "Paused", click Restore. |
| Supabase limits | 500 MB database, 1 GB storage | Currently about 28 MB of files. Check Usage page every few months. |
| Legacy Supabase API keys | retire early 2027 | The app uses the new publishable key already. Do not use legacy keys. |
| GitHub Actions schedule | GitHub pauses scheduled runs after 60 days without repo activity | The nightly backup commits every day, which keeps it alive. If it stops, press Run workflow. |
| Backup repo | must stay PRIVATE | It holds member data. No collaborators. |
| Backup key | Supabase secret key named backup_storage, GitHub secret SB_SECRET_KEY | Revoke in Supabase > Settings > API Keys if the backup repo is ever exposed. |
| Accounts | GitHub, Supabase, Google | Turn on 2-step verification and keep recovery codes. |
