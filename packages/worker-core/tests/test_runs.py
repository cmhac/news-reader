from __future__ import annotations

from news_reader_contracts.generated.feed_run_schema import FeedRun
from news_reader_contracts.generated.feed_run_status_schema import FeedRunStatus
from news_reader_worker_core.interfaces import RunStatus, RunSummary, Service
from news_reader_worker_core.runs import DbRunLogger
from news_reader_worker_core.testing import FakeStorage

FEED = "22222222-2222-4222-8222-222222222222"


async def test_run_lifecycle_is_written_to_storage() -> None:
    store = FakeStorage()
    logger = DbRunLogger(store)
    run_id = await logger.start_run(Service.news, "inst")
    assert store.runs[run_id].status == "running" and store.runs[run_id].instance == "inst"
    entry = FeedRun(
        feed_id=FEED,
        started_at="2026-12-09T12:00:00Z",
        finished_at="2026-12-09T12:00:01Z",
        status=FeedRunStatus.success,
        item_count=2,
        new_item_count=1,
        latency_ms=10,
    )
    await logger.log_feed_run(run_id, entry)
    assert store.feed_runs[0].worker_run_id == str(run_id) and entry.worker_run_id is None
    await logger.finish_run(
        run_id, RunStatus.success, RunSummary(items_seen=2, items_written=1, error_summary=None)
    )
    assert store.runs[run_id].status == "success"
