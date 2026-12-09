"""What one ingest run did, as counts and a short printed summary (spec US3)."""

from __future__ import annotations

from dataclasses import dataclass, field
from urllib.parse import urlsplit

__all__ = ["FeedFailure", "IngestReport", "host_of"]


def host_of(url: str) -> str:
    """Only the host: the report never prints paths, queries or credentials."""
    return (urlsplit(url).hostname or "unknown").lower()


@dataclass(frozen=True)
class FeedFailure:
    feed_id: str
    host: str
    status: str
    message: str


@dataclass
class IngestReport:
    dry_run: bool = False
    feeds_claimed: int = 0
    feeds_ok: int = 0
    feeds_not_modified: int = 0
    feeds_failed: int = 0
    items_seen: int = 0
    items_new: int = 0
    skipped_items: int = 0
    queued_by_hook: int = 0
    queued_by_repair: int = 0
    stopped_by_budget: bool = False
    aborted: str | None = None
    failures: list[FeedFailure] = field(default_factory=list)

    @property
    def queued(self) -> int:
        return self.queued_by_hook + self.queued_by_repair

    def render(self) -> str:
        head = "ingest (dry run, nothing written)" if self.dry_run else "ingest"
        new = "would store up to" if self.dry_run else "new"
        queued = "enrichment would queue up to" if self.dry_run else "enrichment queued"
        claimed = (
            f"{head}: feeds claimed {self.feeds_claimed}, ok {self.feeds_ok}, "
            f"not modified {self.feeds_not_modified}, failed {self.feeds_failed}"
        )
        seen = (
            f"{head}: items seen {self.items_seen}, {new} {self.items_new}, "
            f"skipped {self.skipped_items}"
        )
        queue = (
            f"{head}: {queued} {self.queued} (hook {self.queued_by_hook}, "
            f"repair {self.queued_by_repair})"
        )
        budget = f"{head}: stopped by budget: {'yes' if self.stopped_by_budget else 'no'}"
        lines = [claimed, seen, queue, budget]
        lines += [
            f"failed feed {failure.host}: {failure.status}: {failure.message}"
            for failure in self.failures
        ]
        if self.aborted:
            lines.append(f"ingest aborted: {self.aborted}")
        return "\n".join(lines)
