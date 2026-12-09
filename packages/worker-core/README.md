# news-reader-worker-core

The shared library the workers (news from Bluesky, Gmail newsletters) build on: settings from the
environment, storage over Supabase's REST API with the service role, run records, the pipeline error log,
backoff timing, conversion of a raw item to a stored item, and redaction of secrets. Spec:
`specs/009-worker-core/`. The data shapes come from the data contract (spec 007).

Spec 018 (Bluesky news ingest, Dec 2026) removed the fetch-and-poll machinery that publisher feeds used:
the `Fetcher` interface, the claim and target-update storage calls, the batch runner (`run_pass`, `main`)
and the polite HTTP client. Each worker now owns its own pass.

## What a worker uses

```python
from news_reader_worker_core import (
    DbErrorHandler,
    DbRunLogger,
    PostgrestStorage,
    RunStatus,
    RunSummary,
    Service,
    WorkerSettings,
)

settings = WorkerSettings.from_env()  # raises SettingsError naming the variables, never the values
storage = PostgrestStorage(settings)  # subclass it to add the worker's own tables
runs = DbRunLogger(storage)
errors = DbErrorHandler(storage, settings)

run_id = await runs.start_run(Service.news, settings.instance)
try:
    ...  # the worker's own pass
    await runs.finish_run(
        run_id, RunStatus.success, RunSummary(items_seen=3, items_written=2, error_summary=None)
    )
except Exception as error:
    await errors.handle(Service.news, error)  # one record per distinct error, counted on repeats
```

- `RunStorage` is the protocol for run records and the error log. `Storage` adds `insert_items`, for
  workers that convert raw items with `to_item` (the Gmail worker).
- `next_poll_at` gives the next attempt time: one interval after a success, doubling with each failure in
  a row up to a cap, never sooner than a server's Retry-After.
- `redact` and `RedactingFilter` keep secret values out of messages and logs.

## Configuration (environment)

| Variable                                     | Default             | Notes                                                  |
| -------------------------------------------- | ------------------- | ------------------------------------------------------ |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY`        | required            | the key is never logged                                |
| `POLLER_CONTACT`                             | required            | goes in the user agent (a URL or address)              |
| `POLLER_USER_AGENT`                          | `NewsReaderBot/1.0` | product token; the user agent is `<this> (+<contact>)` |
| `WORKER_INSTANCE`                            | host name           | stored on each run                                     |
| `WORKER_FETCH_TIMEOUT_SECONDS`               | 20                  | per request, 1 to 300                                  |
| `CLAUDE_ROUTINE_ENABLED`                     | `false`             | only the exact value `true` allows firing              |
| `CLAUDE_ROUTINE_URL`, `CLAUDE_ROUTINE_TOKEN` | unset               | set by hand in the service's settings, never committed |

## Testing a worker

`news_reader_worker_core.testing` has `FakeStorage`, `FakeRoutine` and `FakeClock`:

```python
store = FakeStorage()
run_id = await store.create_run(Service.news, "test")
store.fail_on.add("finish_run")  # the next finish_run raises StorageError
```

Tests never touch the network or a database. `tests/test_integration.py` writes a run record and an error
record to the local Supabase stack and skips when `supabase start` has not been run.
