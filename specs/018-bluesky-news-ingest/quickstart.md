# Quickstart: check the Bluesky ingest

## Local, nothing live

1. `corepack enable && pnpm install`
2. `uv run pytest services/news/bluesky services/source-admin packages/worker-core`: the unit tests, with recorded posts and fake hosts.
3. With Docker running: `supabase start`, then `pnpm gate ci-run --scope database --base origin/main` for the database tests, and `uv run pytest -m integration services/news/bluesky` for one whole pass against the local database and a fake Bluesky. Expected: items and posts stored once, a second pass stores nothing new, no request to a host outside the allowed list.

## On dev, by hand (Chris, after merge)

Prerequisites: the pull request is merged, so dev has the migration and the seed's five accounts. Export `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `POLLER_CONTACT` in your shell (never commit them).

1. See the accounts: `uv run source-admin account list` (this one needs `SUPABASE_SERVICE_ROLE_KEY`).
2. Dry run for two sources: `uv run python -m news_reader_news_bluesky ingest --sources wapo,la-times --dry-run`. Expect the report in [contracts/cli.md](contracts/cli.md) and no change in the database.
3. Real run: the same without `--dry-run`. In Supabase, `items` has rows with a headline, most with a description and an image address on `cdn.bsky.app`; `item_posts` has the posts with counts; `account_runs` and `worker_runs` list the pass.
4. Run it again: items new 0.
5. Add and remove an account: `uv run source-admin account add theatlantic.com --source atlantic --name "The Atlantic" --domain theatlantic.com --paywalled`, run a pass, then `uv run source-admin account remove theatlantic.com`.
6. Check the schedule: in Render, `news-ingest-dev` runs every 10 minutes and its log ends with the report. Delete `news-enrich-dev` and `news-enrich-prod` in the Render dashboard if they are still listed (Render keeps a service whose block left the blueprint; see `docs/setup/manual-setup.md`).

Success criteria to read off dev after a day: see spec SC-001 to SC-006 and SC-009.
