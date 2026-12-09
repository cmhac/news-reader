"""In-memory queue store used by run tests; mirrors the PostgREST store's rules."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from news_reader_enrichment.store import FAR_FUTURE
from news_reader_enrichment.types import Entry


@dataclass
class Row:
    id: str
    item_id: str
    domain: str
    url: str
    description: str | None = None
    image_url: str | None = None
    status: str = "pending"
    attempts: int = 0
    next_attempt_at: datetime = datetime(2026, 12, 9, tzinfo=UTC)
    last_error: str | None = None


class FakeStore:
    def __init__(self, rows: list[Row]) -> None:
        self.rows = {r.id: r for r in rows}
        self.item_writes: list[tuple[str, str | None, str | None]] = []

    def _open(self) -> list[Row]:
        return [r for r in self.rows.values() if r.status in ("pending", "failed", "processing")]

    async def claim(self, limit: int, lease: timedelta, now: datetime) -> list[Entry]:
        out: list[Entry] = []
        domains: set[str] = set()
        for row in sorted(self._open(), key=lambda r: r.next_attempt_at):
            if len(out) >= limit:
                break
            if row.next_attempt_at > now or row.domain in domains:
                continue
            domains.add(row.domain)
            row.status = "processing"
            row.attempts += 1
            row.next_attempt_at = now + lease
            out.append(
                Entry(
                    row.id,
                    row.item_id,
                    row.domain,
                    row.attempts,
                    row.url,
                    row.description,
                    row.image_url,
                )
            )
        return out

    async def next_due(self) -> datetime | None:
        times = [r.next_attempt_at for r in self._open() if r.next_attempt_at < FAR_FUTURE]
        return min(times) if times else None

    async def delay_siblings(self, domain: str, until: datetime, exclude_id: str) -> None:
        for r in self.rows.values():
            if (
                r.domain == domain
                and r.id != exclude_id
                and r.status in ("pending", "failed")
                and r.next_attempt_at < until
            ):
                r.next_attempt_at = until

    async def mark_done(self, entry: Entry, description: str | None, image_url: str | None) -> None:
        row = self.rows[entry.id]
        if description is not None:
            row.description = description
        if image_url is not None:
            row.image_url = image_url
        if description is not None or image_url is not None:
            self.item_writes.append((entry.item_id, description, image_url))
        row.status, row.last_error = "done", None

    async def mark_retry(self, entry: Entry, until: datetime, error: str) -> None:
        row = self.rows[entry.id]
        row.status, row.next_attempt_at, row.last_error = "failed", until, error

    async def mark_failed(self, entry: Entry, error: str) -> None:
        row = self.rows[entry.id]
        row.status, row.next_attempt_at, row.last_error = "failed", FAR_FUTURE, error

    async def release(self, entry: Entry, now: datetime) -> None:
        row = self.rows[entry.id]
        row.status, row.next_attempt_at, row.attempts = "pending", now, entry.attempts - 1
