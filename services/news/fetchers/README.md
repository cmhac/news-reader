# News fetchers

Turns RSS, Atom and Google News sitemap feeds into validated raw news items, as a worker-core `Fetcher`.

```python
from news_reader_news_fetchers import news_fetcher_factory
from news_reader_worker_core import run_worker

run_worker(
    service, news_fetcher_factory
)  # worker-core claims feeds, paces requests, stores items, logs runs
```

`NewsFetcher.fetch(target)` handles the feed kinds `rss`, `atom` and `sitemap`. A 304 returns `FetchResult(not_modified=True)` with the saved validators. A body that is not a feed (HTML error page, bot-check page, sitemap index, unparseable XML) raises worker-core's `FetchFailure` with a message that holds the host and reason only.

## What it keeps

Headline, plain-text summary (at most 1000 characters), link, optional image link, publish time. The item id is the normalised link (tracking parameters and fragment removed), so a sitemap and an RSS feed of one outlet give the same id for the same article. It never opens article pages, never reads `content:encoded` or Atom `content`, sends and keeps no cookies or credentials, and never tries to get past a paywall.

## What worker-core does for it

User agent with `POLLER_CONTACT` and the optional `POLLER_USER_AGENT`, conditional requests, per-host spacing, timeouts, the 5 MiB cap, Retry-After, backoff between passes, concurrency, run logging and storage. This package adds no configuration; see `packages/worker-core` for the worker-core variables (`SUPABASE_*`, `POLLER_*`, `WORKER_*`).

## What this package adds

- Parsing: malformed XML keeps its complete entries (`ParseResult.partial`), safe against XXE and entity expansion; encodings are detected; times are parsed to UTC and implausible ones dropped.
- Raw `.gz` bodies (a `sitemap.xml.gz`) are decompressed inside the size cap.
- `CookielessTransport` strips `Cookie` and `Set-Cookie` around the transport, because worker-core's HTTP client keeps a cookie jar.
- `enrichment_request(item)` says whether a stored item needs an Open Graph backfill; the worker inserts the `enrichment_queue` row (this package never touches the database).

## Tests

`uv run pytest services/news/fetchers`. Tests use saved fixtures in `tests/fixtures/` and a fake HTTP transport; no test reaches a live site. To add a case, save a cut-down sample (headlines and short summaries only) and a test that names it.
