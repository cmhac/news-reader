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
2. Every outlet shows its main domain, and Longreads has "Keep links to other sites" on. Within about 30 minutes, the stories skipped in the past 7 days are added at the times they were posted (about 6, all Longreads). Nothing appears twice.
3. Add `thebaltimorebanner.com`. `thebanner.com` starts ticked. Its own stories of the past 7 days arrive at the times they were posted. Add `theathletic.com`. `nytimes.com/athletic` is offered unticked, because it is another outlet's site. Tick it. Its stories arrive within 10 minutes.
4. After 10 minutes, Runs shows posts read, links matched and stories added. Shared links are on for every active outlet, so nothing has to be turned on. The first reading starts 24 hours back and takes two or three passes to catch up.
5. After a day, open Shared links for The New York Times and The Washington Post. Compare the stories a day at each number of people with the list.
6. Raise an outlet's number where three people bring too many stories.

## Measured in the first week

- Pass times in `worker_runs`: 99% under 10 minutes (SC-007).
- Seconds in `shared_reads`, and Render's bill (SC-006).
- Official link posts of the three outlets in SC-001, kept against skipped.
- Outlets whose domains are right with nothing typed, and every domain marked "Added automatically" (SC-002), and the delay from third share to story (SC-003), from `shared_stories` and `source_domains`.
- 100 added stories checked by hand (SC-004).
- No row in `story_sharers` older than 7 days (SC-008).
