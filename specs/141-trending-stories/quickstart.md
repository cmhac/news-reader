# Quickstart: Trending stories

## Locally

1. `supabase start`, then `pnpm --filter @news-reader/contracts test:db`: test 48 covers storing, order, health and permissions.
2. `uv run python -m news_reader_news_bluesky trends --dry-run` reads the live list and prints counts. It stores nothing.
3. `pnpm dev:web`, open `/feed?demo=trends`: a trend card ends Latest and another is in a topic section. Open one from its name and from "All articles", then go back.
4. Admin in the sample app: with `?demo=trends`, Requests has "Found in trends", and Outlets and Runs show the notice of a failure.

## After the merge, on dev

1. The cron job `trends-dev` appears in Render from `render.yaml`. It costs about as much as the other small jobs.
2. After 2 passes, Admin › Runs lists passes of "Trending stories".
3. Within 30 minutes, a feed opened anew has a card.
4. Over a day, check 10 or more cards by hand (SC-001) and the outlets marked "Added automatically" in Admin (SC-003).
5. To test the alert: suspend `trends-dev` for 45 minutes. One alert arrives and opens Admin. Resume it, and the notice goes away.

To turn the feature off: suspend `trends-dev`. Cards are gone within an hour. An alert says so once.
