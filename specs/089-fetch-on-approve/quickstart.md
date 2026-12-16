# Quickstart: check fetch on approve

## Local (automated)

1. `pnpm --filter @news-reader/gmail-edge test` and `pnpm --filter client test`: port fixtures, fetch runner, notice, store calls.
2. `uv run pytest services/gmail/newsletters`: the worker reads the same shared fixtures (`parse-cases.json`, `preview-cases.json`, `featured-cases.json`).
3. `pnpm gate migration-tests` and the database tests (local Supabase): functions refuse other readers' fetches, unapproved senders and finished fetches; Undo deletes items; duplicates are skipped; the storage policy.

## Dev (after merge, by hand)

1. The Deploy dev run shows the `functions` step deployed `gmail-approval` and set its two secrets.
2. Sign in on dev with a Gmail account that has a waiting sender with recent mail.
3. Token: approve the sender with the browser's network panel open. The function answers `200`; the token's scope (Google `tokeninfo`) is `gmail.readonly` only. If Google refuses the narrowed scope, the notice falls back to the 10-minute wording; record it and stop.
4. Approve a sender with up to 10 emails in 30 days: the notice says it is fetching, then "N newsletters added"; the newsletters are in the feed, unread, with their featured pictures, within 20 seconds (SC-001). Check `approval_fetches` for the row (`done`, counts).
5. Approve a sender with about 30 emails: all stored within 60 seconds, or the rest after one background check, none twice (SC-002, SC-003).
6. Approve a sender and tap Undo right away: no item of that sender remains; the sender is waiting again with its previews (SC-005).
7. Approve a sender whose mail was read in Gmail: it arrives unread (SC-004).
8. On a phone build: same as step 4; the phone makes no request to the senders' image hosts during the fetch (proxy log or network inspector).
