# Quickstart: Saved newsletters

## Database

1. `pnpm gate migration-tests` and the database job (`supabase test db`) run `supabase/tests/database/37_saved_newsletters.test.sql`.
2. It checks: owner-only marks; another reader sees no mark; `saved_items` order; rejecting a sender keeps saved newsletters and deletes the others; kept ones are out of `feed_items` and its counts; unsaving a kept one deletes it; unsaving a followed one keeps it; Gmail disconnect deletes everything.

## App (demo)

1. `pnpm dev:web`, open `http://localhost:5173/feed?demo=1`.
2. Open a newsletter: the outlined bookmark is left of ⋯. Tap it: it fills. Reload: still filled.
3. Tap Saved in the nav (order Feed, Sources, Saved, Settings, Admin): the newsletter is first, with the sample saved ones after it.
4. Card ⋯ on Saved: Unsave: the card leaves with "Removed from Saved."
5. In the feed, card ⋯ on a newsletter shows Save; on news it does not.
6. Stop following a sender with a saved newsletter: the dialog says the saved one stays; it stays on Saved and leaves the feed; tapping its bookmark asks before deleting.
7. Repeat in dark (`&mode=dark`) and E-reader (`&mode=eink`); the empty Saved page shows the hint.

## Tests

- `pnpm --filter @news-reader/client test`, `pnpm --filter @news-reader/ui test`.
- `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test tests/ui/saved-newsletters.spec.ts`.
