"""Worker interfaces (contract: specs/007-data-contract/contracts/package-layout.md).

Only signatures live here. The workers code against these protocols. Every data shape comes
from news_reader_contracts and is never defined again in this package.
"""

from __future__ import annotations

from typing import Protocol
from uuid import UUID

from news_reader_contracts.generated.pipeline_error_schema import (
    PipelineError as PipelineErrorRecord,
)
from news_reader_contracts.generated.run_summary_schema import RunSummary
from news_reader_contracts.generated.service_schema import Service
from news_reader_contracts.generated.worker_run_status_schema import (
    WorkerRunStatus as RunStatus,
)

__all__ = [
    "ErrorHandler",
    "PipelineErrorRecord",
    "RunLogger",
    "RunStatus",
    "RunSummary",
    "Service",
]


class RunLogger(Protocol):
    async def start_run(self, service: Service, instance: str) -> UUID: ...

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None: ...


class ErrorHandler(Protocol):
    async def handle(self, service: Service, error: BaseException) -> PipelineErrorRecord: ...
