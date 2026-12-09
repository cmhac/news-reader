# Package API: news_reader_news_fetchers

The interface this feature exposes is a Python API used by the worker entry point. It adds no endpoint, table or schema.

```python
class NewsFetcher:                 # implements worker_core.Fetcher
    def __init__(self, client: PoliteClient, now: Callable[[], datetime] = ...): ...
    async def fetch(self, target: FetchTarget) -> FetchResult: ...   # kinds rss, atom, sitemap

class CookielessTransport(httpx.AsyncBaseTransport):   # strips Cookie and Set-Cookie around any transport

def news_fetcher_factory(settings: WorkerSettings) -> NewsFetcher:  # FetcherFactory for run_worker

def parse_feed_bytes(body, feed_url, content_type=None, now=None) -> ParseResult
def parse_sitemap_bytes(body, feed_url, content_type=None, now=None) -> ParseResult
def enrichment_request(raw_item) -> EnrichmentRequest | None
```

Use: `run_worker(Service.news_poller, news_fetcher_factory)` (or `main`). Configuration is worker-core's worker-core variables (`SUPABASE_*`, `POLLER_*`, `WORKER_*`); none is added here.

Guarantees: failures raise worker-core `FetchFailure` with a message holding host and reason only; a 304 returns `FetchResult(not_modified=True)` with the saved validators; no cookies are sent or kept; every returned item validates as a contract raw news item; unsupported kinds (`api`) fail without a request.
