# Quickstart: Gmail newsletter ingest

## Automated (no network)
```bash
uv run pytest services/gmail/newsletters
pnpm gate coverage
```
The end-to-end test runs the whole pass against the faked Gmail and Supabase: pending senders recorded, nothing stored for them, approval, items and bodies stored once, rerun stores nothing, a revoked reader marked while others finish, and no mail text or token in any log.

## One real run on the dev database (Chris's Gmail), after 013 and 015 are merged and deployed
1. Sign in at the dev app's connect page (spec 015) so a Gmail account and token exist.
2. `gmail-newsletters run` once: it prints counts and the pending senders it found.
3. `gmail-newsletters senders list --status pending`, choose senders, `senders approve <id>...`.
4. `gmail-newsletters run` again: approved senders' last 30 days appear as items; check `items`, `newsletter_bodies`, `newsletter_images` for that reader.
5. Run it a third time: nothing new is stored.
6. Reject one sender: its items, bodies and images are gone.
The Render cron service (`*/10 * * * *`, command `uv run gmail-newsletters run`) is created from `render.yaml` with its secrets entered by hand in Render's settings.
