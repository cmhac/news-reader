# Package API: news_reader_news_fetchers

The only interface this feature exposes is a Python API used by the scheduler feature. It adds no endpoint, table or schema.

```python
class FeedFetcher:      # implements worker_core.Fetcher for kinds rss and atom
class SitemapFetcher:   # implements worker_core.Fetcher for kind sitemap
class PoliteClient:     # shared HTTP behaviour; one per batch

async def run_batch(
    feeds: Sequence[FeedToFetch],
    *,
    policy: FetchPolicy | None = None,
    transport: httpx.AsyncBaseTransport | None = None,   # tests pass a fake
    clock: Callable[[], float] | None = None,
    sleep: Callable[[float], Awaitable[None]] | None = None,
) -> BatchResult: ...
```

Guarantees: `run_batch` never raises for a per-feed failure; returns outcomes in input order; honours cancellation by returning what it has; sends no cookies or credentials; every returned item validates as a contract raw news item.

Environment variables (names only): `NEWS_FETCH_USER_AGENT`, `NEWS_FETCH_CONCURRENCY`, `NEWS_FETCH_PER_HOST`, `NEWS_FETCH_BUDGET_SECONDS`, `NEWS_FETCH_TIMEOUT_SECONDS`, `NEWS_FETCH_MAX_BODY_BYTES`, `NEWS_FETCH_PER_HOST_SPACING_SECONDS`, `NEWS_FETCH_CONNECT_TIMEOUT_SECONDS`, `NEWS_FETCH_MAX_RETRIES`, `NEWS_FETCH_RETRY_AFTER_CEILING_SECONDS`, `NEWS_FETCH_MAX_REDIRECTS`.

The user agent is `NEWS_FETCH_USER_AGENT` when set, else `POLLER_USER_AGENT (+POLLER_CONTACT)`, else a built-in default. `enrichment_request(raw_item) -> EnrichmentRequest | None` (kind open_graph, domain) tells the scheduler when to insert an `enrichment_queue` row after storing an item.
