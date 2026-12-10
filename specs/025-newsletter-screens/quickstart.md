# Quickstart: Newsletter screens

## Prerequisites

`corepack enable && pnpm install`; for Playwright in a cloud thread `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`.

## Local (sample data, no backend)

1. `pnpm dev:web` and open http://localhost:5173/sources: the Sources tab or sidebar item shows a waiting count; the Newsletters section starts with a "Newsletter senders" row.
2. Open the row: Waiting lists sample senders newest first with name, address, reason and first-seen time.
3. Approve one: it moves to Approved at once, the count drops, a message offers Undo; Undo brings it back.
4. Reject all waiting: confirm names the count; afterwards Waiting is empty and Undo restores it.
5. Approved: switch Always load images; Reject an approved sender: the confirmation names its stored newsletters.
6. Open a sample newsletter from the feed: images hidden with Load images and Always for this sender; Load images shows them; Always keeps them on next open; Stop hides them.
7. Repeat at 390 px and 1280 px in light, dark and e-ink (`?mode=` or the Display setting from spec 024).

## Checks

- `pnpm --filter @news-reader/client test`, `pnpm --filter @news-reader/ui test` (100% changed lines).
- `pnpm --filter @news-reader/client exec playwright test tests/e2e/senders.spec.ts tests/ui/senders.spec.ts tests/ui/letter.spec.ts`.
- `pnpm gate snug`, `pnpm gate qa-report --write`, `pnpm record:ui`.

## Dev (real data, after merge)

Sign in at https://news-reader-dev.vercel.app as the dev reader: Settings shows 92 waiting (Dec 10). Approve one real newsletter sender; within about 10 minutes its last 30 days appear in the feed. Open a stored newsletter and load images. SQL check (read only): `select status, count(*) from newsletter_senders group by 1`.
