# Check it works

1. `pnpm --filter client test` and, with `PW_CHROMIUM_PATH` set, `npx playwright test tests/ui/topics.spec.ts` in `apps/client`.
2. `pnpm dev:web`, open the feed, tap a topic: the same tabs stay, with that one marked, and no back arrow. Tap All: everything returns.
3. Open `/feed?topic=<a narrower code>`: the feed is filtered and its top-level tab is marked; tapping that tab widens the feed.
