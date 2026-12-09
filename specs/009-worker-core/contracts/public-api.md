# Contract: public API of `news_reader_worker_core`

Frozen (spec 007, contract-guarded): everything in `interfaces.py` and `convert.py`. This feature adds the names below and exports them from `__init__.py`. Sibling features (010 news-fetchers, 011 source-admin, 012 enrichment) code against these. A change to any signature here is reported to the coordinator.

```python
# settings.py
class WorkerSettings:                      # frozen dataclass
    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> "WorkerSettings": ...  # raises SettingsError(names)
class SettingsError(ValueError):
    names: list[str]

# storage.py
@dataclass(frozen=True)
class ClaimedTarget:
    target: FetchTarget
    table: Literal["feeds", "bluesky_follows"]
    source_id: str | None
    interval_seconds: int
    consecutive_failures: int

class Storage(Protocol):
    async def claim(self, kind: str, batch_size: int, lease_seconds: int) -> list[ClaimedTarget]: ...
    async def insert_items(self, items: Sequence[Item]) -> int: ...          # returns newly inserted count
    async def update_target(self, claimed: ClaimedTarget, update: TargetUpdate) -> None: ...
    async def create_run(self, service: Service, instance: str) -> UUID: ...
    async def insert_feed_run(self, entry: FeedRunEntry) -> None: ...
    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None: ...
    async def record_error(self, service, fingerprint, error_type, top_frame, message, traceback) -> PipelineErrorRecord: ...
    async def mark_fired(self, fingerprint: str, at: datetime) -> None: ...
    async def fires_in_last_hour(self, now: datetime) -> int: ...
    async def service_is_stale(self, service: Service, now: datetime) -> bool: ...  # True only if the service has history older than 1 h and no success in the last hour
    async def close(self) -> None: ...

class PostgrestStorage(Storage): ...       # PostgrestStorage(settings, transport=None)

# backoff.py
def next_poll_at(now, interval_seconds, failures, retry_after_seconds=None, rng=random) -> datetime: ...

# fingerprint.py
def fingerprint(service: Service, error: BaseException, repo_root: Path | None = None) -> Fingerprint: ...  # (hash, error_type, top_frame)

# runs.py / errors.py
class DbRunLogger(RunLogger): ...          # DbRunLogger(storage)
class DbErrorHandler(ErrorHandler): ...    # DbErrorHandler(storage, settings, client=None); never raises

# http.py
class PoliteClient:
    def __init__(self, settings, transport=None, clock=None, sleep=None): ...
    async def get(self, target: FetchTarget, *, headers: Mapping[str, str] | None = None) -> PoliteResponse: ...
    async def aclose(self) -> None: ...
@dataclass(frozen=True)
class PoliteResponse:
    status: int; body: bytes; etag: str | None; last_modified: str | None
    not_modified: bool; retry_after_seconds: float | None

class FetchFailure(Exception):             # a fetcher raises this to report an HTTP-level failure
    http_status: int | None; retry_after_seconds: float | None; timed_out: bool
    # only FetchFailure is logged for the feed without going to the error handler; any other exception is also reported

# runner.py
async def run_pass(service, fetcher, storage, settings, *, kinds=("feed",), logger=None, handler=None,
                   after_store: Callable[[ClaimedTarget, list[Item]], Awaitable[None]] | None = None,
                   now=datetime.now(UTC) callable, stop: asyncio.Event | None = None) -> PassResult: ...
# after_store receives the converted items of a target that stored at least one new item (some may already have existed)
async def run_loop(service, fetcher, storage, settings, stop, *, kinds, logger, handler, after_store, now) -> int
def run_worker(service, fetcher_factory, argv=None, env=None, storage_factory=PostgrestStorage) -> int
def main(service, fetcher_factory) -> NoReturn   # --once (default) / --loop; exit codes 0 (pass completed), 1 (pass aborted), 2 (invalid configuration)

# testing.py (documented test support)
class FakeStorage(Storage); class FakeRoutine; class FakeFetcher(Fetcher); class FakeClock
```

## Fetcher author rules

1. Return `FetchResult(items=[...], etag=..., last_modified=..., http_status=...)` or `not_modified=True`.
2. Raise `FetchFailure` for HTTP-level problems; any other exception is also contained, logged and fingerprinted.
3. Use `PoliteClient` for network calls.
4. Never write to the database; the pass stores items.
