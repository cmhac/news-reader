"""Per-feed outcomes and the batch result, shaped for feed run and run summary logging."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field
from enum import Enum

from news_reader_contracts.generated.feed_run_status_schema import FeedRunStatus
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_contracts.generated.run_summary_schema import RunSummary
from news_reader_worker_core import FetchTarget

from .errors import FailureClass


class OutcomeStatus(str, Enum):
    SUCCESS = "success"
    NOT_MODIFIED = "not_modified"
    FAILED = "failed"
    SKIPPED = "skipped"


@dataclass(frozen=True)
class FeedToFetch:
    id: str
    url: str
    kind: str
    etag: str | None = None
    last_modified: str | None = None

    def to_target(self) -> FetchTarget:
        return FetchTarget(
            id=self.id,
            url=self.url,
            kind=self.kind,
            etag=self.etag,
            last_modified=self.last_modified,
        )

    @classmethod
    def from_target(cls, target: FetchTarget) -> FeedToFetch:
        return cls(target.id, target.url, target.kind, target.etag, target.last_modified)


@dataclass(frozen=True)
class FeedOutcome:
    feed_id: str
    status: OutcomeStatus
    items: list[RawItem] = field(default_factory=list)
    etag: str | None = None
    last_modified: str | None = None
    http_status: int | None = None
    latency_ms: int = 0
    final_url: str | None = None
    failure_class: FailureClass | None = None
    message: str | None = None
    partial: bool = False
    skipped_entries: int = 0

    def feed_run_status(self) -> FeedRunStatus | None:
        """The contract's feed run status, or None when no feed run is written (skipped)."""
        if self.status is OutcomeStatus.SUCCESS:
            return FeedRunStatus.success
        if self.status is OutcomeStatus.NOT_MODIFIED:
            return FeedRunStatus.not_modified
        if self.status is OutcomeStatus.SKIPPED:
            return None
        return (
            FeedRunStatus.timeout
            if self.failure_class is FailureClass.TIMEOUT
            else FeedRunStatus.error
        )


@dataclass(frozen=True)
class Totals:
    fetched: int
    not_modified: int
    failed: int
    skipped: int
    items_seen: int


@dataclass(frozen=True)
class BatchResult:
    outcomes: list[FeedOutcome]
    elapsed_ms: int

    @property
    def totals(self) -> Totals:
        count = Counter(o.status for o in self.outcomes)
        return Totals(
            fetched=count[OutcomeStatus.SUCCESS],
            not_modified=count[OutcomeStatus.NOT_MODIFIED],
            failed=count[OutcomeStatus.FAILED],
            skipped=count[OutcomeStatus.SKIPPED],
            items_seen=sum(len(o.items) for o in self.outcomes),
        )

    def run_summary(self, items_written: int) -> RunSummary:
        t = self.totals
        parts: list[str] = []
        if t.failed:
            classes = Counter(
                o.failure_class.value
                for o in self.outcomes
                if o.status is OutcomeStatus.FAILED and o.failure_class is not None
            )
            detail = ", ".join(f"{name} {n}" for name, n in classes.most_common())
            parts.append(f"{t.failed} of {len(self.outcomes)} feeds failed ({detail})")
        if t.skipped:
            parts.append(f"{t.skipped} skipped")
        return RunSummary(
            items_seen=t.items_seen,
            items_written=items_written,
            error_summary="; ".join(parts) or None,
        )
