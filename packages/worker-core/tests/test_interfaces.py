"""The protocols accept conforming implementations; mypy strict checks the types of this file."""

from __future__ import annotations

import asyncio
import json
from uuid import UUID

from news_reader_contracts.generated.pipeline_error_schema import PipelineError
from news_reader_contracts.generated.run_summary_schema import RunSummary
from news_reader_contracts.generated.service_schema import Service
from news_reader_contracts.generated.worker_run_status_schema import WorkerRunStatus
from news_reader_worker_core import ErrorHandler, PipelineErrorRecord, RunLogger, RunStatus

RUN_ID = UUID("11111111-1111-4111-8111-111111111111")


class MemoryLogger:
    def __init__(self) -> None:
        self.calls: list[str] = []

    async def start_run(self, service: Service, instance: str) -> UUID:
        self.calls.append(f"start {service.value} {instance}")
        return RUN_ID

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


def test_a_logger_and_handler_satisfy_the_protocols() -> None:
    logger: RunLogger = MemoryLogger()
    handler: ErrorHandler = CountingHandler()

    async def scenario() -> tuple[UUID, PipelineErrorRecord]:
        run = await logger.start_run(Service.news, "render-1")
        await logger.finish_run(
            run,
            WorkerRunStatus.success,
            RunSummary(items_seen=0, items_written=0, error_summary=None),
        )
        record = await handler.handle(Service.news, ValueError("boom"))
        return run, record

    run, record = asyncio.run(scenario())
    assert run == RUN_ID
    assert isinstance(logger, MemoryLogger)
    assert logger.calls == ["start news render-1", "finish success 0"]
    assert record.error_type == "ValueError"


def test_a_class_with_the_wrong_signature_is_not_a_logger() -> None:
    class Wrong:
        async def start_run(self, service: str) -> UUID:
            return RUN_ID

    wrong: RunLogger = Wrong()  # type: ignore[assignment]
    assert wrong is not None
