# CLAUDE.md (read first)

Ava Mina Family app (Arabic-first, RTL, English switch). Live: https://aonyadel1-gif.github.io/ . Repo: aonyadel1-gif/aonyadel1-gif.github.io, branch main (GitHub Pages via Actions, workflow "Deploy site"). Old repo Ava-Mina-Family must stay untouched.

Stack: React + Vite, Supabase (project caymfckypfcfuocxlykn). Public anon key is in the build env; never put service_role keys, tokens or passwords in this repo.

Rules (from the owner, Aony Adel):
- DB changes are additive only. Never change or drop existing data. Ask before anything that restricts existing behavior (grants, function changes).
- No secrets in chat or in the repo. Use vault links for secrets.
- Everything must be free (no paid AI). The in-app assistant is the rule-based FAQ plus the ask-agent edge function (Gemini free tier), NOT Anthropic.
- Admin panel is native in the app: More > "لوحة الأمين", or tap the version/logo 5 times. Staff = email listed in the `staff` table.
- Never use real member names in screenshots or reports. Test rows are named with "اختبار" and deleted after.
- Verify UI at phone width (390px) before reporting done.
- Deploys: push to main. If the "Deploy site" run fails with "No artifacts named github-pages", push an empty commit to retry.

See HANDOFF.md for where each feature lives, DB/RLS state, known gaps, and the shared log. Append a dated entry to the Log in HANDOFF.md at the end of every working session.
