from __future__ import annotations

import asyncio
import json
from typing import Any

import httpx
import pytest
from news_reader_enrichment import __main__ as entry
from news_reader_enrichment.config import ConfigError, Settings
from news_reader_enrichment.runlog import PostgrestErrorHandler, PostgrestRunLogger
from news_reader_worker_core import Service

ENV = {
    "SUPABASE_URL": "https://x.co",
    "SUPABASE_SECRET_KEY": "KEY",
    "POLLER_USER_AGENT": "Bot/1",
    "POLLER_CONTACT": "a@b.c",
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
    def broken(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={})

    assert asyncio.run(entry.run_once(settings(), httpx.MockTransport(broken))) == 1
    assert "could not record the failure" in capsys.readouterr().err


def test_main_reads_env_and_missing_variable_is_an_error(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[Settings] = []

    async def fake(s: Settings, transport: object = None) -> int:
        seen.append(s)
        return 0

    monkeypatch.setattr(entry, "run_once", fake)
    assert entry.main(ENV) == 0 and seen[0].user_agent == "Bot/1"
    monkeypatch.setattr("os.environ", dict(ENV))
    assert entry.main() == 0
    with pytest.raises(ConfigError):
        entry.main({})


def test_error_handler_fingerprint_is_stable_and_uses_top_frame() -> None:
    server = Server()
    handler = PostgrestErrorHandler(
        httpx.AsyncClient(transport=httpx.MockTransport(server)), "https://x.co", "KEY"
    )

    def boom() -> None:
        raise ValueError("bad")

    sent = []
    for _ in range(2):
        try:
            boom()
        except ValueError as error:
            asyncio.run(handler.handle(Service.news, error))
            sent.append(server.calls[-1][2])
    assert (
        sent[0]["p_fingerprint"] == sent[1]["p_fingerprint"] and len(sent[0]["p_fingerprint"]) == 64
    )
    assert sent[0]["p_top_frame"].endswith(":boom") and sent[0]["p_error_type"] == "ValueError"
    # an error that never raised has no traceback
    asyncio.run(handler.handle(Service.news, RuntimeError("x")))
    assert server.calls[-1][2]["p_top_frame"] == "unknown"


def test_log_feed_run_is_a_no_op() -> None:
    logger = PostgrestRunLogger(
        httpx.AsyncClient(transport=httpx.MockTransport(Server())), "https://x.co", "KEY"
    )
    assert asyncio.run(logger.log_feed_run(RUN_ID, None)) is None  # type: ignore[arg-type]
