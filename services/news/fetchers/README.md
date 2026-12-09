# News fetchers

Turns feeds into validated raw news items. One pass over every active feed: `run_batch`.

```python
from news_reader_news_fetchers import FeedToFetch, run_batch

result = await run_batch([FeedToFetch(id=..., url=..., kind="rss", etag=..., last_modified=...)])
for outcome in result.outcomes:  # input order, one per feed
    outcome.status  # success, not_modified, failed, skipped
    outcome.feed_run_status()  # the contract's feed run status, or None when skipped
    outcome.items  # raw news items (contract RawItem)
    outcome.etag, outcome.last_modified  # save for the next pass
result.run_summary(items_written)  # contract RunSummary
```

## What it keeps

Headline, plain-text summary (at most 1000 characters), link, optional image link, publish time. The item id is the normalised link (tracking parameters and fragment removed), so a sitemap and an RSS feed of one outlet give the same id for the same article. It never opens article pages, never reads `content:encoded` or Atom `content`, sends no cookies or credentials, and never tries to get past a paywall.

## Behaviour

- Plain identifiable user agent, `If-None-Match` and `If-Modified-Since` from saved validators, 304 means not modified.
- Retries 429, 502, 503, 504 and connection errors twice, honouring Retry-After up to 30 s (a longer ask fails the feed as rate limited). Timeouts and other 4xx are not retried.
- At most 2 requests in flight per host with 1 s between starts; 20 feeds in flight; 5 MiB body cap; raw `.gz` files are decompressed inside the cap.
- Malformed XML: complete entries are kept and the outcome is marked partial. Safe against XXE and entity expansion.
- The 240 s time budget gates the start of each feed. Feeds not started are `skipped` and write no feed run. A request already running is bounded by its own timeout.
- A failure in one feed never affects another. `run_batch` does not raise for per-feed errors.
- Failure classes: `timeout`, `connection`, `blocked`, `rate_limited`, `server_error`, `not_found`, `not_a_feed`, `parse_error`. Messages hold the host and status only.

## Configuration (names only)

`NEWS_FETCH_USER_AGENT`, `NEWS_FETCH_CONCURRENCY`, `NEWS_FETCH_PER_HOST`, `NEWS_FETCH_BUDGET_SECONDS`, `NEWS_FETCH_TIMEOUT_SECONDS`, `NEWS_FETCH_MAX_BODY_BYTES`, `NEWS_FETCH_PER_HOST_SPACING_SECONDS`, `NEWS_FETCH_CONNECT_TIMEOUT_SECONDS`, `NEWS_FETCH_MAX_RETRIES`, `NEWS_FETCH_RETRY_AFTER_CEILING_SECONDS`, `NEWS_FETCH_MAX_REDIRECTS`. None is a secret.

## For the scheduler

Store per feed: the new `etag` and `last_modified` (when not failed), a feed run from `outcome` (`feed_run_status()`, `http_status`, `len(items)`, `latency_ms`, `message`), the items (storage decides which are new), and update `consecutive_failures`, `last_success_at`. Update the feed address when `final_url` is set after a permanent redirect. This package never touches the database.

## Tests

`uv run pytest services/news/fetchers`. Tests use saved fixtures in `tests/fixtures/` and a fake HTTP transport; no test reaches a live site. To add a case, save a cut-down sample (headlines and short summaries only) and a test that names it.

The user agent is `NEWS_FETCH_USER_AGENT` when set, else `POLLER_USER_AGENT (+POLLER_CONTACT)` from the names every worker shares, else a built-in default. `enrichment_request(item)` says whether a stored item needs an Open Graph backfill; the scheduler inserts the `enrichment_queue` row, since this package never touches the database.
