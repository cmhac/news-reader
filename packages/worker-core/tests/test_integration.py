"""Run records and the error log against the local Supabase stack. Skips when it is not running."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from datetime import UTC, datetime

import httpx
import pytest
from news_reader_worker_core import (
    DbRunLogger,
    PostgrestStorage,
    RunStatus,
    RunSummary,
    Service,
    WorkerSettings,
)

pytestmark = pytest.mark.integration


def _local_env() -> dict[str, str] | None:
    if shutil.which("supabase") is None:
        return None
    try:
        out = subprocess.run(
            ["supabase", "status", "-o", "json"],
            capture_output=True,
            text=True,
            check=True,
            timeout=30,
        ).stdout
        status: dict[str, str] = json.loads(out)
    except (subprocess.SubprocessError, json.JSONDecodeError, OSError):
        return None
    return {
        "SUPABASE_URL": status["API_URL"],
        "SUPABASE_SECRET_KEY": status["SECRET_KEY"],
        "POLLER_CONTACT": "https://example.org",
    }


ENV = _local_env()


@pytest.mark.skipif(ENV is None, reason="local Supabase stack is not running (supabase start)")
async def test_run_records_and_the_error_log_against_the_local_stack() -> None:
    assert ENV is not None
    instance = f"it-{os.getpid()}"
    settings = WorkerSettings.from_env({**ENV, "WORKER_INSTANCE": instance})
    storage = PostgrestStorage(settings)
    headers = {"apikey": settings.service_key, "Authorization": f"Bearer {settings.service_key}"}
    fingerprint = f"{os.getpid():064x}"
    async with httpx.AsyncClient(
        base_url=f"{settings.supabase_url}/rest/v1", headers=headers
    ) as http:
        try:
            logger = DbRunLogger(storage)
            run_id = await logger.start_run(Service.news, instance)
            await logger.finish_run(
                run_id,
                RunStatus.success,
                RunSummary(items_seen=3, items_written=2, error_summary=None),
            )
            (row,) = (await http.get("/worker_runs", params={"id": f"eq.{run_id}"})).json()
            assert row["status"] == "success" and row["items_written"] == 2
            assert row["instance"] == instance and row["finished_at"] is not None

            now = datetime.now(UTC)
            for expected in (1, 2):
                record = await storage.record_error(
                    Service.news, fingerprint, "ValueError", "it.py:test", "boom", "trace"
                )
                assert record.occurrences == expected
            before = await storage.fires_in_last_hour(now)
            await storage.mark_fired(fingerprint, now)
            assert await storage.fires_in_last_hour(now) == before + 1
            assert await storage.service_is_stale(Service.news, now) is False
        finally:
            await http.delete("/worker_runs", params={"id": f"eq.{run_id}"})
            await http.delete("/pipeline_errors", params={"fingerprint": f"eq.{fingerprint}"})
            await storage.close()
