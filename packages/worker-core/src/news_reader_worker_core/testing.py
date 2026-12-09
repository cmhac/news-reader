"""In-memory fakes so other features can test workers without a database or network (FR-021)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from news_reader_contracts.generated.item_schema import Item

from .interfaces import PipelineErrorRecord, RunStatus, RunSummary, Service
from .storage import StorageError, item_key

__all__ = ["FakeClock", "FakeRoutine", "FakeStorage"]

START = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)


class FakeClock:
    def __init__(self, start: datetime = START) -> None:
        self._now = start

    def now(self) -> datetime:
        return self._now

    def advance(self, seconds: float) -> None:
        self._now += timedelta(seconds=seconds)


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
        self.items: dict[tuple[str, ...], Item] = {}
        self.runs: dict[UUID, _Run] = {}
        self.errors: dict[str, _Error] = {}
        self.fail_on: set[str] = set()
        self.closed = False

    def _maybe_fail(self, operation: str) -> None:
        if operation in self.fail_on:
            raise StorageError(f"{operation} failed")

    # -- Storage --------------------------------------------------------
    async def insert_items(self, items: Sequence[Item]) -> int:
        self._maybe_fail("insert_items")
        added = 0
        for item in items:
            key = item_key(item)
            if key not in self.items:
                self.items[key] = item
                added += 1
        return added

    async def create_run(self, service: Service, instance: str) -> UUID:
        self._maybe_fail("create_run")
        run_id = uuid4()
        self.runs[run_id] = _Run(service, instance, self.clock.now())
        return run_id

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
