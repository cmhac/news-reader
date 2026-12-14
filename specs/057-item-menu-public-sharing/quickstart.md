# Quickstart: item menu and public newsletter sharing

## Automated

1. `supabase start` (local), then `supabase db reset --local && supabase test db`: `26_newsletter_shares.test.sql` covers access rules, token reuse, cascade on reject, and the cleaning rules.
2. `pnpm --filter @news-reader/contracts test` and `pnpm gate contracts --check`.
3. `pnpm --filter @news-reader/ui test`, `pnpm --filter @news-reader/client test`.
4. `pnpm --filter @news-reader/client exec playwright test tests/ui/item-menu-sharing.spec.ts` (sample app): menu states, stop following, share copy, feed menu, public page states, axe.

## By hand on dev (after merge and deploy)

1. Open a newsletter. The bar shows ⋯ instead of Mark unread and Share. Open the menu: Mark unread, Stop following, Share.
2. Choose Share. On a phone the share sheet opens with a `/shared/…` web address; on a computer "Link copied." shows.
3. Open the link in a private window (signed out). The newsletter shows with your email address, unsubscribe/manage/view-in-browser links and the footer gone; images hidden until Load images.
4. Back in the app, the menu now shows Share public link and Stop sharing. Choose Stop sharing; reload the private window: "This newsletter is no longer shared."
5. Choose Stop following on a test sender, confirm: back on the feed, its newsletters are gone; Sources › Senders lists it as rejected.
6. Check response headers of the public page: `X-Robots-Tag: noindex, noarchive`, `Referrer-Policy: no-referrer`.
