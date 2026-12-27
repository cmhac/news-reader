# Quickstart: Publication registry

## Checks before the pull request

```bash
uv run --package news-reader-news-bluesky pytest services/news/bluesky
pnpm gate ci-run --scope database --base origin/main
pnpm --filter @news-reader/client test
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test admin-registry --trace off
```

A dry run reads the live stream and writes nothing: `python -m news_reader_news_bluesky ingest --dry-run`.

## On dev, after the merge

1. Render's Blueprint sync adds `SHARER_KEY` to `news-ingest-dev`. If the next pass says "no key", add a random value by hand.
2. Every outlet shows its main domain. Stories keep arriving.
3. Add `theathletic.com`. `nytimes.com/athletic` is offered. Add it. Its stories arrive within 10 minutes.
4. Turn on "Keep links to other sites" for Longreads.
5. Start a trial for The New York Times and The Washington Post. After 10 minutes, Runs shows posts read and links matched. No new story has the route `shares`.
6. After a day, compare the counts per minimum with the list.
7. After a week, choose the minimums and turn them on, one outlet at a time.

## Measured in the trial week

- Pass times in `worker_runs`: 99% under 10 minutes (SC-007).
- Seconds in `shared_reads`, and Render's bill (SC-006).
- Official link posts of the three outlets in SC-001, kept against skipped.
- Outlets set up with suggestions only (SC-002), and the delay from third share to story (SC-003), from `shared_stories` and `source_domains`.
- 100 added stories checked by hand (SC-004).
- No row in `story_sharers` older than 7 days (SC-008).
