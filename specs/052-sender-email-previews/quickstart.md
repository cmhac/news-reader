# Quickstart: check sender email previews

## Local

1. `pnpm gate contracts --check`, `pnpm gate migration-tests` and the pgTAP suite pass (previews table, cap of 5, delete on decision, Undo refill marker, RLS).
2. `uv run pytest services/gmail/newsletters` passes (preview saved for a pending sender only, snippet unescaped and cut, fill step).
3. `pnpm dev:web`, open `/sources/senders` (demo data): tap the caret on a waiting sender; 5 previews show under the intro line; a second tap closes it. Approved and Rejected tabs have no caret and no Gmail link.
4. `pnpm --filter client test` and the Playwright UI suite pass.

## On dev after merge (Chris or a thread with his go-ahead)

1. Wait for the next Gmail worker run (10 minutes) after the migration deploys.
2. Open Sources › Newsletter senders on the phone; open the caret on the waiting sender; up to 5 of its recent emails show.
3. Reject it; check in the Supabase dashboard that `newsletter_previews` has no rows for that sender.
