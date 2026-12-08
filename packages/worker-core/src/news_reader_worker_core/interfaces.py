"""Worker interfaces (contract: specs/007-data-contract/contracts/package-layout.md).

Only signatures live here. The worker-core feature fills in the behaviour; the three workers
(news, Gmail, Bluesky) code against these protocols. Every data shape comes from
news_reader_contracts and is never defined again in this package.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol
from uuid import UUID

from news_reader_contracts.generated.feed_run_schema import FeedRun as FeedRunEntry
from news_reader_contracts.generated.pipeline_error_schema import (
    PipelineError as PipelineErrorRecord,
)
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_contracts.generated.run_summary_schema import RunSummary
from news_reader_contracts.generated.service_schema import Service
from news_reader_contracts.generated.worker_run_status_schema import (
    WorkerRunStatus as RunStatus,
)

__all__ = [
    "ErrorHandler",
    "FeedRunEntry",
    "FetchResult",
    "FetchTarget",
    "Fetcher",
    "PipelineErrorRecord",
    "RunLogger",
    "RunStatus",
    "RunSummary",
    "Service",
]


@dataclass(frozen=True)
class FetchTarget:
    """What to fetch: a feed or a Bluesky follow, with the conditional-request state to send."""

    id: str
    url: str
    kind: str
    etag: str | None = None
    last_modified: str | None = None


@dataclass(frozen=True)
class FetchResult:
    """What came back: raw items, or not_modified with nothing to store."""

    items: list[RawItem] = field(default_factory=list)
    not_modified: bool = False
    etag: str | None = None
    last_modified: str | None = None
    http_status: int | None = None


class Fetcher(Protocol):
    async def fetch(self, target: FetchTarget) -> FetchResult: ...


class RunLogger(Protocol):
    async def start_run(self, service: Service, instance: str) -> UUID: ...

    async def log_feed_run(self, run_id: UUID, entry: FeedRunEntry) -> None: ...

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None: ...


class ErrorHandler(Protocol):
    async def handle(self, service: Service, error: BaseException) -> PipelineErrorRecord: ...
