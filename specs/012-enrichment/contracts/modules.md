# Module contracts

Public signatures each task implements and tests (names are stable; bodies are the implementation).

- `extract.extract_preview(html: str, page_url: str) -> Preview`
- `extract.clean_description(text: str, limit: int = 300) -> str | None`
- `backoff.next_delay(attempts: int, retry_after: float | None) -> timedelta | None` (None = give up)
- `backoff.parse_retry_after(value: str | None, now: datetime) -> float | None`
- `robots.RobotsCache.allowed(domain: str, url: str) -> bool` (raises `TemporaryFetchError` on 5xx or timeout)
- `throttle.DomainThrottle.wait(domain: str)`, with injectable clock and sleep
- `fetch.PageFetcher.get(url: str) -> FetchedPage` raising `TemporaryFetchError` or `PermanentFetchError`
- `store.QueueStore` protocol: `claim(limit, lease, now) -> list[Entry]`, `delay_domain_siblings(domain, until, exclude_ids)`, `mark_done(entry, description, image_url)`, `mark_retry(entry, until, error)`, `mark_failed(entry, error)`
- `process.process_entry(entry, deps) -> Outcome`
- `run.drain(settings, deps) -> RunReport` (budget and batch limits, round-robin by domain)

Environment variable names (values set by hand in Render, never in the repo): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WORKER_CONTACT`, optional `ENRICHMENT_MIN_DOMAIN_INTERVAL_SECONDS` (5), `WORKER_BATCH_SIZE` (50), `ENRICHMENT_TIME_BUDGET_SECONDS` (180), `ENRICHMENT_MAX_ATTEMPTS` (5). Settings come from worker-core's `WorkerSettings` plus these.
