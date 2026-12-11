# Quickstart: Sync newsletter labels and read state to Gmail

## Automated checks

```bash
corepack enable && pnpm install
pnpm gate contracts --check
supabase start && pnpm gate migration-tests        # runs 19_gmail_sync.test.sql
(cd services/gmail/newsletters && uv run pytest)   # labels, batch, fallback, history, runner
pnpm --filter client test                          # scopes, notice, Settings line
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter client exec playwright test tests/ui/gmail-sync.spec.ts
pnpm gate snug
```

Expected: all pass; 100% changed-line coverage.

## Dev check by hand (after deploy to dev)

1. Chris opens the dev app signed in with Gmail connected (read-only grant from before): the "Keep Gmail in step" notice shows above the feed.
2. Tap "Turn on": Google opens with his account chosen and asks for the wider permission (the unverified-app screen may come first, as today). Allow.
3. Back in the app: "Gmail is in step…" shows; the notice is gone; Settings › Gmail says "Keep Gmail in step: on".
4. Within one worker run (≤ 10 min, or run the `gmail-newsletters-dev` cron by hand in Render): Gmail has a "News reader" label on every stored newsletter; newsletters read in the app are read in Gmail.
5. Mark one newsletter unread in the app; after the next run it is unread in Gmail.
6. Read a different stored newsletter in Gmail; after the next run it shows read in the app.
7. The worker log line for the reader shows `labelled=… read=… unread=… from_gmail=… dropped=… failed=0`.
8. Repeat steps 2-3 on a second device after tapping "Not now" there first: the notice does not come back on that device; Settings still offers it until granted.
