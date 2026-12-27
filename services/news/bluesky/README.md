# news-reader-news-bluesky

The news ingest pass. It reads the official Bluesky accounts of the outlets in the catalogue and stores one news item per story, with the headline, subhead and image address taken from each post's link card. Spec: `specs/018-bluesky-news-ingest/`. It replaced the RSS and sitemap poller and the Open Graph enricher (specs 010, 012 and 014) in Dec 2026.

## What a pass does

For every active account in `source_accounts` that is due:

1. Once a day, checks that the handle still points at the stored account (DID). If the handle now belongs to a different account, the account is not read until someone looks (`source-admin account check`).
2. Reads the account's posts since the saved read point (the past 7 days on a first read).
3. Keeps posts that carry a link card. Reposts of other accounts, posts with no link and posts whose link is only in the text or a photo are skipped and counted.
4. Resolves short links (bit.ly, the outlets' own shorteners and services learned since) by asking only the shortener and stopping at the first address that is not a shortener. A link that will not resolve is retried on later passes for 24 hours.
5. Keeps links on the outlet's own domain, canonicalises them, and stores the item and the post. A story shared again updates the item's headline, subhead and image to the newest card and adds a post record; it never makes a second item.
6. Records the read in `account_runs` and moves the account's read point.

Posts it skips because their link is not on the outlet's site are noted in `skipped_links` for 7 days (the post's address and link, never its words). Admin warns when most of an account's links are skipped.

### Learning a short-link service (spec 123)

An outlet's own post can carry a short link to a service nobody listed. When the link looks short (`looks_short` in `links.py`: one path part of at most 15 characters, no query) and is on no outlet's site, the pass asks that address once where it redirects:

- It leads to the outlet's own site: the service is saved in `short_link_services`, the story is stored, and the account's past 7 days are read again so earlier stories come back at their original times.
- It is a page: the address is set aside for that outlet and never asked again.
- It leads elsewhere or fails: another skipped link is tried on a later pass, three at most, with at least 6 hours before the last.

The limits on that request: only links in an outlet's own posts, at most 10 unknown addresses a pass, public internet addresses only (`safe_http.py` checks the address and connects to the one it checked), ports 80 and 443, 10 seconds for the whole request, the page is never read, and no key or cookie is sent.

Then it refreshes the like, repost, reply and quote counts of posts from the last 48 hours, and records the pass in `worker_runs`. Counts are stored only; nothing ranks by them.

Images are not copied: `items.image_url` holds the address on Bluesky's image CDN. A post deleted on Bluesky does not remove its item.

## Command

```sh
uv run python -m news_reader_news_bluesky ingest [--sources a,b] [--force] [--dry-run]
    [--budget SECONDS] [--backfill-hours N] [--refresh-hours N]
```

- `--sources`: source slugs; only their accounts are read. An unknown slug ends the run before anything is read.
- `--force`: read the chosen accounts even while they are backing off. Needs `--sources`.
- `--dry-run`: read Bluesky and the shorteners, write nothing.
- `--budget`: stop taking new work after this many seconds (default 420).
- `--backfill-hours`: how far back a read goes after an outage (default 24; an account's first read covers 7 days).
- `--refresh-hours`: how long a post's counts are refreshed (default 48; 0 turns it off).

On Render it runs as the cron job `news-ingest-<env>` every 10 minutes (`render.yaml`). The report it prints is described in `specs/018-bluesky-news-ingest/contracts/cli.md`.

## Environment (names only)

`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT`; optional `POLLER_USER_AGENT`, `WORKER_INSTANCE`, `WORKER_FETCH_TIMEOUT_SECONDS` and the `CLAUDE_ROUTINE_*` variables (see `packages/worker-core/README.md`). No Bluesky login or key: the pass uses Bluesky's public, keyless API.

## Exit codes

- 0: the pass completed. Accounts that failed are in the report and back off on their own.
- 1: the pass aborted or crashed (also written to the pipeline error log).
- 2: invalid configuration, options or selection. The message names variables or slugs, never values.

## Hosts it contacts

Only these, checked by `tests/test_bsky_allowed_hosts.py`:

- the database (`SUPABASE_URL`);
- `public.api.bsky.app` (Bluesky's public API);
- the short-link services in `short_link_services`, which start as the list in `src/news_reader_news_bluesky/links.py`;
- an unknown address that looks like a short link in an outlet's own post, within the limits above.

It never asks for a story's page. An unknown address that turns out to be a page is asked once, and the page is not read.

## Accounts

The accounts it reads are rows of the `source_accounts` table. Add, pause or remove them with `uv run source-admin account ...` (`services/source-admin/README.md`) or by editing the table. A change takes effect on the next pass.

## Tests

`uv run pytest services/news/bluesky`. The fixtures in `tests/fixtures/` were recorded from real posts on Dec 9, 2026 (`tests/fixtures/README.md`); no test contacts a live service. `uv run pytest -m integration services/news/bluesky` runs one whole pass against the local Supabase stack and a fake Bluesky, and skips when the stack is not running.
