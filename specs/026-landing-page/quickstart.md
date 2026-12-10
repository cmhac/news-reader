# Quickstart: Landing page and sign-in

## Local checks

1. `pnpm install`, then `pnpm dev:web` (demo backend when no Supabase env is set).
2. Open `http://localhost:5173/` at 390 and 1280 wide, with `?mode=light`, `?mode=dark`, `?mode=eink`: header, headline, sign-in block, example feed labelled "Example", How it works, footer with Privacy policy. At 1280 × 800 the block and example feed are above the fold.
3. Open `/sign-in` and `/privacy` the same way; the privacy disconnect section names Settings.
4. Open `/__ui/sign-in?mode=…`: every sign-in state.
5. `pnpm --filter client e2e -- --grep "public"` (Playwright with stubbed Supabase): link sent, sent again, invalid address, send failure with reason, old-link return, Google busy, signed-in redirect from `/` and `/sign-in`, no landing flash, overflow and axe in three modes.
6. `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm gate snug`.

## Dev check after merge (needs a person)

1. Signed out, open https://news-reader-dev.vercel.app/ : landing shows; Privacy policy link works.
2. Ask for an email link to your own address; the confirmation names it; the email arrives from no-reply@news-reader.chrishacker.io; the link signs you in and lands on the feed.
3. Signed in, open `/`: you land on `/feed` without seeing the landing page.
