from __future__ import annotations

from news_reader_worker_core.interfaces import RunStatus, RunSummary, Service
from news_reader_worker_core.runs import DbRunLogger
from news_reader_worker_core.testing import FakeStorage


async def test_run_lifecycle_is_written_to_storage() -> None:
    store = FakeStorage()
    logger = DbRunLogger(store)
    run_id = await logger.start_run(Service.news, "inst")
    assert store.runs[run_id].status == "running" and store.runs[run_id].instance == "inst"
    await logger.finish_run(
        run_id, RunStatus.success, RunSummary(items_seen=2, items_written=1, error_summary=None)
    )
    assert store.runs[run_id].status == "success"
    summary = store.runs[run_id].summary
    assert summary is not None and summary.items_written == 1
