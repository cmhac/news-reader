"""The protocols accept conforming implementations; mypy strict checks the types of this file."""

from __future__ import annotations

import asyncio
import json
from uuid import UUID

from news_reader_contracts.generated.feed_run_schema import FeedRun
from news_reader_contracts.generated.pipeline_error_schema import PipelineError
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_contracts.generated.run_summary_schema import RunSummary
from news_reader_contracts.generated.service_schema import Service
from news_reader_contracts.generated.worker_run_status_schema import WorkerRunStatus
from news_reader_worker_core import (
    ErrorHandler,
    FeedRunEntry,
    Fetcher,
    FetchResult,
    FetchTarget,
    PipelineErrorRecord,
    RunLogger,
    RunStatus,
)

RUN_ID = UUID("11111111-1111-4111-8111-111111111111")


class StaticFetcher:
    def __init__(self, items: list[RawItem]) -> None:
        self.items = items

    async def fetch(self, target: FetchTarget) -> FetchResult:
        return FetchResult(items=self.items, etag=target.etag, http_status=200)


class MemoryLogger:
    def __init__(self) -> None:
        self.calls: list[str] = []

    async def start_run(self, service: Service, instance: str) -> UUID:
        self.calls.append(f"start {service.value} {instance}")
        return RUN_ID

    async def log_feed_run(self, run_id: UUID, entry: FeedRunEntry) -> None:
        self.calls.append(f"feed {entry.status.value}")

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None:
        self.calls.append(f"finish {status.value} {summary.items_written}")


class CountingHandler:
    async def handle(self, service: Service, error: BaseException) -> PipelineErrorRecord:
        return PipelineError.model_validate_json(
            json.dumps(
                {
                    "fingerprint": "a" * 64,
                    "service": service.value,
                    "error_type": type(error).__name__,
                    "top_frame": "tests/test_interfaces.py:handle",
                    "message": str(error),
                    "traceback": "",
                }
            ),
            strict=True,
        )


def test_a_fetcher_logger_and_handler_satisfy_the_protocols() -> None:
    fetcher: Fetcher = StaticFetcher([])
    logger: RunLogger = MemoryLogger()
    handler: ErrorHandler = CountingHandler()
    target = FetchTarget(id="f1", url="https://news.example.test/feed.xml", kind="rss", etag='"x"')

    async def scenario() -> tuple[FetchResult, UUID, PipelineErrorRecord]:
        result = await fetcher.fetch(target)
        run = await logger.start_run(Service.news, "render-1")
        entry = FeedRun.model_validate_json(
            json.dumps(
                {
                    "feed_id": "22222222-2222-4222-8222-222222222222",
                    "started_at": "2026-12-08T14:00:00Z",
                    "finished_at": "2026-12-08T14:00:01Z",
                    "status": "success",
                    "item_count": 0,
                    "new_item_count": 0,
                    "latency_ms": 10,
                }
            ),
            strict=True,
        )
        await logger.log_feed_run(run, entry)
        await logger.finish_run(
            run,
            WorkerRunStatus.success,
            RunSummary(items_seen=0, items_written=0, error_summary=None),
        )
        record = await handler.handle(Service.news, ValueError("boom"))
        return result, run, record

    result, run, record = asyncio.run(scenario())
    assert result.etag == '"x"' and result.http_status == 200 and not result.not_modified
    assert run == RUN_ID
    assert isinstance(logger, MemoryLogger)
    assert logger.calls == ["start news render-1", "feed success", "finish success 0"]
    assert record.error_type == "ValueError"


def test_fetch_result_defaults_to_nothing_fetched() -> None:
    empty = FetchResult()
    assert empty.items == [] and empty.etag is None and empty.last_modified is None


def test_a_class_with_the_wrong_signature_is_not_a_fetcher() -> None:
    class Wrong:
        async def fetch(self, target: str) -> FetchResult:
            return FetchResult()

    wrong: Fetcher = Wrong()  # type: ignore[assignment]
    assert wrong is not None
