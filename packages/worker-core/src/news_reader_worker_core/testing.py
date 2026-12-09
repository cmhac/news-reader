"""In-memory fakes so other features can test workers without a database or network (FR-021)."""

from __future__ import annotations

import asyncio
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from news_reader_contracts.generated.item_schema import Item

from .interfaces import (
    FeedRunEntry,
    FetchResult,
    FetchTarget,
    PipelineErrorRecord,
    RunStatus,
    RunSummary,
    Service,
)
from .storage import ClaimedTarget, TargetUpdate, item_key

__all__ = ["FakeClock", "FakeFetcher", "FakeRoutine", "FakeStorage"]

START = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)


class FakeClock:
    def __init__(self, start: datetime = START) -> None:
        self._now = start

    def now(self) -> datetime:
        return self._now

    def advance(self, seconds: float) -> None:
        self._now += timedelta(seconds=seconds)


@dataclass
class _Row:
    id: str
    url: str
    kind: str
    table: str
    source_id: str | None = None
    interval_seconds: int = 300
    active: bool = True
    next_poll_at: datetime | None = None
    etag: str | None = None
    last_modified: str | None = None
    consecutive_failures: int = 0
    last_success_at: datetime | None = None
    last_item_at: datetime | None = None


@dataclass
class _Error:
    record: PipelineErrorRecord
    last_fired_at: datetime | None = None


@dataclass
class _Run:
    service: Service
    instance: str
    started_at: datetime
    status: str = "running"
    finished_at: datetime | None = None
    summary: RunSummary | None = None


class FakeStorage:
    """Behaves like the contract's database for everything the library uses."""

    def __init__(self, clock: FakeClock | None = None) -> None:
        self.clock = clock or FakeClock()
        self.rows: dict[str, _Row] = {}
        self.items: dict[tuple[str, ...], Item] = {}
        self.runs: dict[UUID, _Run] = {}
        self.feed_runs: list[FeedRunEntry] = []
        self.errors: dict[str, _Error] = {}
        self.fail_on: set[str] = set()
        self.closed = False

    # -- test helpers ---------------------------------------------------
    def add_feed(
        self,
        feed_id: str,
        url: str,
        *,
        source_id: str | None = None,
        interval_seconds: int = 300,
        active: bool = True,
        next_poll_at: datetime | None = None,
        etag: str | None = None,
        last_modified: str | None = None,
        consecutive_failures: int = 0,
    ) -> None:
        self.rows[feed_id] = _Row(
            feed_id,
            url,
            "rss",
            "feeds",
            source_id,
            interval_seconds,
            active,
            next_poll_at,
            etag,
            last_modified,
            consecutive_failures,
        )

    def add_follow(self, follow_id: str, did: str, *, next_poll_at: datetime | None = None) -> None:
        self.rows[follow_id] = _Row(
            follow_id, did, "bluesky", "bluesky_follows", None, 600, True, next_poll_at
        )

    def _maybe_fail(self, operation: str) -> None:
        if operation in self.fail_on:
            from .storage import StorageError

            raise StorageError(f"{operation} failed")

    # -- Storage --------------------------------------------------------
    async def claim(self, kind: str, batch_size: int, lease_seconds: int) -> list[ClaimedTarget]:
        self._maybe_fail("claim")
        table = "bluesky_follows" if kind == "bluesky" else "feeds"
        now = self.clock.now()
        due = [
            row
            for row in self.rows.values()
            if row.table == table
            and row.active
            and (row.next_poll_at or datetime.min.replace(tzinfo=UTC)) <= now
        ]
        due.sort(key=lambda row: row.next_poll_at or datetime.min.replace(tzinfo=UTC))
        claimed: list[ClaimedTarget] = []
        for row in due[:batch_size]:
            row.next_poll_at = now + timedelta(seconds=lease_seconds)
            claimed.append(
                ClaimedTarget(
                    target=FetchTarget(row.id, row.url, row.kind, row.etag, row.last_modified),
                    table="bluesky_follows" if table == "bluesky_follows" else "feeds",
                    source_id=row.source_id,
                    interval_seconds=row.interval_seconds,
                    consecutive_failures=row.consecutive_failures,
                )
            )
        return claimed

    async def insert_items(self, items: Sequence[Item]) -> int:
        self._maybe_fail("insert_items")
        added = 0
        for item in items:
            key = item_key(item)
            if key not in self.items:
                self.items[key] = item
                added += 1
        return added

    async def update_target(self, claimed: ClaimedTarget, update: TargetUpdate) -> None:
        self._maybe_fail("update_target")
        row = self.rows[claimed.target.id]
        row.next_poll_at = update.next_poll_at
        row.consecutive_failures = update.consecutive_failures
        if update.save_validators:
            row.etag, row.last_modified = update.etag, update.last_modified
        if update.last_success_at:
            row.last_success_at = update.last_success_at
        if update.last_item_at:
            row.last_item_at = update.last_item_at

    async def create_run(self, service: Service, instance: str) -> UUID:
        self._maybe_fail("create_run")
        run_id = uuid4()
        self.runs[run_id] = _Run(service, instance, self.clock.now())
        return run_id

    async def insert_feed_run(self, entry: FeedRunEntry) -> None:
        self._maybe_fail("insert_feed_run")
        self.feed_runs.append(entry)

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None:
        self._maybe_fail("finish_run")
        run = self.runs[run_id]
        run.status, run.summary, run.finished_at = status.value, summary, self.clock.now()

    async def record_error(
        self,
        service: Service,
        fingerprint: str,
        error_type: str,
        top_frame: str,
        message: str,
        traceback: str,
    ) -> PipelineErrorRecord:
        self._maybe_fail("record_error")
        existing = self.errors.get(fingerprint)
        occurrences = (
            existing.record.occurrences + 1 if existing and existing.record.occurrences else 1
        )
        record = PipelineErrorRecord(
            fingerprint=fingerprint,
            service=service,
            error_type=error_type,
            top_frame=top_frame,
            message=message[:2000],
            traceback=traceback[:60000],
            occurrences=occurrences,
        )
        self.errors[fingerprint] = _Error(record, existing.last_fired_at if existing else None)
        return record

    async def mark_fired(self, fingerprint: str, at: datetime) -> None:
        self._maybe_fail("mark_fired")
        self.errors[fingerprint].last_fired_at = at

    async def fires_in_last_hour(self, now: datetime) -> int:
        self._maybe_fail("fires_in_last_hour")
        cutoff = now - timedelta(hours=1)
        return sum(1 for e in self.errors.values() if e.last_fired_at and e.last_fired_at > cutoff)

    async def service_is_stale(self, service: Service, now: datetime) -> bool:
        self._maybe_fail("service_is_stale")
        cutoff = now - timedelta(hours=1)
        runs = [r for r in self.runs.values() if r.service == service]
        if not runs or min(r.started_at for r in runs) > cutoff:
            return False
        return not any(
            r.status == "success" and r.finished_at and r.finished_at > cutoff for r in runs
        )

    async def close(self) -> None:
        self.closed = True


class FakeRoutine:
    """Stands in for the Claude Code routine endpoint; records what would be fired."""

    def __init__(self, fail: bool = False) -> None:
        self.fires: list[str] = []
        self.fail = fail

    async def __call__(self, text: str) -> None:
        if self.fail:
            raise ConnectionError("routine unreachable")
        self.fires.append(text)


@dataclass
class FakeFetcher:
    """Returns a prepared result (or raises a prepared exception) per target id."""

    results: dict[str, FetchResult | BaseException] = field(default_factory=dict)
    default: FetchResult = field(default_factory=FetchResult)
    delay: float = 0.0
    calls: list[str] = field(default_factory=list)
    in_flight: int = 0
    max_in_flight: int = 0

    async def fetch(self, target: FetchTarget) -> FetchResult:
        self.calls.append(target.id)
        self.in_flight += 1
        self.max_in_flight = max(self.max_in_flight, self.in_flight)
        try:
            if self.delay:
                await asyncio.sleep(self.delay)
            outcome = self.results.get(target.id, self.default)
            if isinstance(outcome, BaseException):
                raise outcome
            return outcome
        finally:
            self.in_flight -= 1
