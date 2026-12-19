# Quickstart: check Bluesky account search

## Sample app (no backend)

1. `pnpm dev:web`, open `http://localhost:5173/admin/outlets/new?demo=admin`.
2. Type `Tampa Bay` and Search: sample results show with verification and follower counts; the Tampa Bay Times account says Listed under Tampa Bay Times.
3. Select Profile on a result: banner, counts, verifiers and recent posts show; Back to results returns to the same list.
4. Choose an unlisted result: today's account card, activity and outlet fields appear.
5. Type `@houstonchronicle.com`: it goes straight to the account, as before.

## Automated

- `pnpm --filter @news-reader/client test` (unit and component tests)
- `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test tests/ui/admin.spec.ts`
- `pnpm gate snug`

## On dev (Chris, after merge)

1. Admin › Outlets › + Add outlet, search "Boston Globe": `bostonglobe.com` first, Verified by Bluesky.
2. Search "The Athletic": `theathletic.com` shows Check no longer valid and Trusted verifier; open its profile and Open on Bluesky.
3. Search "Washington Post": `washingtonpost.com` shows Listed under The Washington Post.
