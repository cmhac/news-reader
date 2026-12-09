from __future__ import annotations

import asyncio
import json
from typing import Any

import httpx
import pytest
from news_reader_enrichment import __main__ as entry
from news_reader_enrichment.config import Settings

ENV = {
    "SUPABASE_URL": "https://x.co",
    "SUPABASE_SERVICE_ROLE_KEY": "KEY",
    "WORKER_CONTACT": "a@b.c",
}
RUN_ID = "11111111-1111-4111-8111-111111111111"
ERROR_ROW = {
    "id": "22222222-2222-4222-8222-222222222222",
    "fingerprint": "a" * 64,
    "service": "news",
    "error_type": "ValueError",
    "top_frame": "x.py:f",
    "message": "m",
    "traceback": "t",
}


class Server:
    def __init__(self, queue_status: int = 200) -> None:
        self.calls: list[tuple[str, str, Any]] = []
        self.queue_status = queue_status

    def __call__(self, request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content) if request.content else None
        self.calls.append((request.method, request.url.path, body))
        path = request.url.path
        if path.endswith("/worker_runs") and request.method == "POST":
            return httpx.Response(200, json=[{"id": RUN_ID}])
        if path.endswith("/enrichment_queue") and self.queue_status != 200:
            return httpx.Response(self.queue_status, json={})
        if path.endswith("record_pipeline_error"):
            return httpx.Response(200, json=ERROR_ROW)
        return httpx.Response(200, json=[])


def settings() -> Settings:
    return Settings.from_env(ENV)


def test_empty_queue_run_logs_success_and_exits_zero() -> None:
    server = Server()
    code = asyncio.run(entry.run_once(settings(), httpx.MockTransport(server)))
    assert code == 0
    started = server.calls[0]
    assert started[0] == "POST" and started[2] == {"service": "news", "instance": "enrichment"}
    finished = [c for c in server.calls if c[0] == "PATCH"][-1][2]
    assert finished["status"] == "success" and finished["items_seen"] == 0


def test_unexpected_error_goes_through_handler_and_exits_one(
    capsys: pytest.CaptureFixture[str],
) -> None:
    server = Server(queue_status=500)
    code = asyncio.run(entry.run_once(settings(), httpx.MockTransport(server)))
    assert code == 1
    assert any(c[1].endswith("record_pipeline_error") for c in server.calls)
    finished = [c for c in server.calls if c[0] == "PATCH"][-1][2]
    assert finished["status"] == "error" and "HTTPStatusError" in finished["error_summary"]
    assert "enrichment failed" in capsys.readouterr().err


def test_failure_before_run_started_is_recorded_without_a_run() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        if request.url.path.endswith("record_pipeline_error"):
            return httpx.Response(200, json=ERROR_ROW)
        return httpx.Response(500, json={})

    assert asyncio.run(entry.run_once(settings(), httpx.MockTransport(handler))) == 1
    assert calls[-1].endswith("record_pipeline_error")


def test_recording_failure_is_reported_and_still_exits_one(
    capsys: pytest.CaptureFixture[str],
) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path.endswith("/worker_runs") and request.method == "POST":
            return httpx.Response(200, json=[{"id": RUN_ID}])
        if path.endswith("record_pipeline_error"):
            return httpx.Response(200, json=ERROR_ROW)
        return httpx.Response(500, json={})  # the queue and the final run update fail

    assert asyncio.run(entry.run_once(settings(), httpx.MockTransport(handler))) == 1
    err = capsys.readouterr().err
    assert "could not record the failure" in err and "enrichment failed" in err


def test_main_reads_env_and_missing_variable_is_an_error(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[Settings] = []

    async def fake(s: Settings, transport: object = None) -> int:
        seen.append(s)
        return 0

    monkeypatch.setattr(entry, "run_once", fake)
    assert entry.main(ENV) == 0 and seen[0].full_user_agent == "NewsReaderBot/1.0 (+a@b.c)"
    monkeypatch.setattr("os.environ", dict(ENV))
    assert entry.main() == 0


def test_invalid_configuration_exits_two_naming_variables_only(
    capsys: pytest.CaptureFixture[str],
) -> None:
    assert entry.main({"SUPABASE_URL": "https://x.co", "ENRICHMENT_MAX_ATTEMPTS": "secret?"}) == 2
    err = capsys.readouterr().err
    assert "WORKER_CONTACT" in err and "ENRICHMENT_MAX_ATTEMPTS" in err and "secret?" not in err
