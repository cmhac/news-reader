# news-reader-worker-core

The shared library every worker (news, Gmail, Bluesky) builds on. A worker supplies a **fetcher** and a
**service name**; this library does the claiming, scheduling, backoff, storing, run logging and error
reporting. Spec: `specs/009-worker-core/`. The data shapes and the interfaces in `interfaces.py` come from
the data contract (spec 007) and are frozen.

## Writing a worker

```python
from news_reader_worker_core import (
    FetchResult,
    FetchTarget,
    PoliteClient,
    Service,
    WorkerSettings,
    main,
)


class MyFetcher:
    def __init__(self, settings: WorkerSettings) -> None:
        self.http = PoliteClient(settings)

    async def fetch(self, target: FetchTarget) -> FetchResult:
        response = await self.http.get(target)  # raises FetchFailure on HTTP problems
        if response.not_modified:
            return FetchResult(not_modified=True, http_status=304)
        return FetchResult(
            items=parse(response.body),
            etag=response.etag,
            last_modified=response.last_modified,
            http_status=response.status,
        )


if __name__ == "__main__":
    main(Service.news, MyFetcher)  # --once (default) or --loop
```

Rules for fetchers: return raw items (never write to the database), use `PoliteClient`, and raise
`FetchFailure` for HTTP-level problems. Any other exception is contained, logged for the feed, reported to
the error handler and backed off. For Bluesky follows, call `run_pass(..., kinds=("bluesky",))`; the
target `url` is the follow's DID.

## Running

- **Cron job** (every 5 to 10 minutes): `python -m my_worker --once`. Exit code 0 means the pass
  completed (even if some feeds failed), 1 means it aborted, 2 means invalid configuration.
- **Always-on**: `python -m my_worker --loop`. Stops cleanly on SIGTERM after the pass in progress.

Both use the same code. Claimed work is leased in the database, so overlapping runs never fetch the same
feed twice and a killed worker's feeds come due again when the lease ends.

## Configuration (environment)

| Variable                                                           | Default             | Notes                                                  |
| ------------------------------------------------------------------ | ------------------- | ------------------------------------------------------ |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY`                              | required            | the key is never logged                                |
| `POLLER_CONTACT`                                                   | required            | goes in the user agent (a URL or address)              |
| `POLLER_USER_AGENT`                                                | `NewsReaderBot/1.0` | product token; the user agent is `<this> (+<contact>)` |
| `WORKER_INSTANCE`                                                  | host name           | stored on each run                                     |
| `WORKER_BATCH_SIZE` / `WORKER_CONCURRENCY`                         | 50 / 8              | claim size / parallel fetches                          |
| `WORKER_LEASE_SECONDS`                                             | 300                 | must outlast one pass                                  |
| `WORKER_LOOP_INTERVAL_SECONDS`                                     | 60                  | loop mode only                                         |
| `WORKER_FETCH_TIMEOUT_SECONDS`, `WORKER_MIN_HOST_INTERVAL_SECONDS` | 20, 1.0             | per request, per host                                  |
| `CLAUDE_ROUTINE_ENABLED`                                           | `false`             | only the exact value `true` allows firing              |
| `CLAUDE_ROUTINE_URL`, `CLAUDE_ROUTINE_TOKEN`                       | unset               | set by hand in the service's settings, never committed |

## Testing a worker

`news_reader_worker_core.testing` has `FakeStorage`, `FakeFetcher`, `FakeRoutine` and `FakeClock`:

```python
store = FakeStorage()
store.add_feed("00000000-0000-4000-8000-000000000001", "https://h.test/rss", source_id=SOURCE_ID)
result = await run_pass(Service.news, fetcher, store, settings, now=store.clock.now)
```

Tests never touch the network or a database. `tests/test_integration.py` runs a pass against the local
Supabase stack and skips when `supabase start` has not been run.
