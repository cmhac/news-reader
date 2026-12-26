# Quickstart: feed heading shows the topic

1. `pnpm --filter @news-reader/client test -- FeedTopics` (unit).
2. `cd apps/client && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test tests/ui/topics.spec.ts --trace off`.
3. By hand: `pnpm dev:web`, open `/feed?demo=...` sample feed, tap Politics: heading reads "Politics", small line reads "N items in your feed · newest first"; tap All: "Feed". Check phone, computer and `?ereader=1`.
