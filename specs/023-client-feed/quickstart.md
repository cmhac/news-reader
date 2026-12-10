# Quickstart: Client feed

## Prerequisites

`corepack enable && pnpm install`. For the database tests: Docker and the Supabase CLI (`supabase start`, see the project memory note on cloud threads). In cloud threads export `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` before Playwright, and unset it for commits.

## 1. Contract and database

```sh
pnpm gate contracts --check            # schema, generated types, versions, fixtures agree
supabase db reset --local && supabase test db   # pgTAP incl. 16_client_feed.test.sql
```

Expected: all pass; `feed_items` shows every outlet's news to a reader with no follows.

## 2. Unit tests

```sh
pnpm --filter client test              # model, useFeed, readQueue, newsletterHtml, pages
pnpm --filter @news-reader/ui test     # FeedItem onMenu, ImagePrompt notice
```

## 3. Demo screens (no backend)

```sh
pnpm dev:web
# open http://localhost:5173/feed, /feed/letter/<demo id>, /sources, /settings, /sign-in
# each with ?mode=light, ?mode=dark, ?mode=eink, at 390 and 1280 px
```

Expected: the screens match the approved mockups (`design/png/`), with sample data.

## 4. Gates

```sh
pnpm --filter client e2e               # Playwright UI + e2e + axe against the stubbed Supabase
pnpm gate snug                         # 0 errors on every key route, all modes and widths
pnpm record:ui                         # clips of every key route
```

## 5. Against dev data (manual)

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the dev project in `apps/client/.env.local` (public values), run `pnpm dev:web`, sign in, and check: news from all five outlets and your newsletters appear newest first; opening a news item opens the publisher in a new tab and marks it read; a newsletter opens in the frame with remote images hidden; "Mark all read" and Undo work; the filter and Sources list show the right unread counts. This needs the migration applied to dev, which happens on merge (spec 017).
