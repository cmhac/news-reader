from __future__ import annotations

import os
import signal
import time
from typing import Any

import pytest
from news_reader_worker_core import runner
from news_reader_worker_core.interfaces import FetchResult, FetchTarget, Service
from news_reader_worker_core.settings import WorkerSettings
from news_reader_worker_core.testing import FakeFetcher, FakeStorage

ENV = {
    "SUPABASE_URL": "https://x.supabase.co",
    "SUPABASE_SERVICE_ROLE_KEY": "service-secret",
    "WORKER_CONTACT": "https://example.org",
    "WORKER_LOOP_INTERVAL_SECONDS": "1",
}
FEED = "00000000-0000-4000-8000-000000000001"


def storage_with_one_feed() -> FakeStorage:
    store = FakeStorage()
    store.add_feed(FEED, "https://h.test/rss", source_id="11111111-1111-4111-8111-111111111111")
    return store


def test_once_runs_a_single_pass_and_exits_zero() -> None:
    store = storage_with_one_feed()
    fetcher = FakeFetcher()
    code = runner.run_worker(Service.news, lambda s: fetcher, ["--once"], ENV, lambda s: store)
    assert code == 0 and fetcher.calls == [FEED] and store.closed
    assert len(store.runs) == 1


def test_default_mode_is_once_and_empty_queue_is_fast() -> None:
    store = FakeStorage()
    started = time.monotonic()
    code = runner.run_worker(Service.news, lambda s: FakeFetcher(), [], ENV, lambda s: store)
    assert code == 0 and time.monotonic() - started < 5


def test_failed_pass_exits_one() -> None:
    store = storage_with_one_feed()
    store.fail_on.add("claim")
    code = runner.run_worker(
        Service.news, lambda s: FakeFetcher(), ["--once"], ENV, lambda s: store
    )
    assert code == 1


def test_invalid_configuration_exits_two_naming_variables_only(
    capsys: pytest.CaptureFixture[str],
) -> None:
    code = runner.run_worker(
        Service.news,
        lambda s: FakeFetcher(),
        ["--once"],
        {"SUPABASE_SERVICE_ROLE_KEY": "service-secret"},
    )
    err = capsys.readouterr().err
    assert code == 2 and "SUPABASE_URL" in err and "WORKER_CONTACT" in err
    assert "service-secret" not in err


def test_loop_stops_gracefully_on_sigterm_after_finishing_the_pass() -> None:
    store = storage_with_one_feed()

    class Terminating(FakeFetcher):
        async def fetch(self, target: FetchTarget) -> FetchResult:
            os.kill(os.getpid(), signal.SIGTERM)
            return await super().fetch(target)

    fetcher = Terminating()
    code = runner.run_worker(Service.news, lambda s: fetcher, ["--loop"], ENV, lambda s: store)
    assert code == 0 and fetcher.calls == [FEED] and store.closed
    run = next(iter(store.runs.values()))
    assert run.status == "success" and run.finished_at is not None


def test_loop_and_once_are_mutually_exclusive() -> None:
    with pytest.raises(SystemExit) as caught:
        runner.run_worker(Service.news, lambda s: FakeFetcher(), ["--once", "--loop"], ENV)
    assert caught.value.code == 2


def test_main_exits_with_the_workers_code(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[Any] = []

    def fake(service: Service, factory: Any) -> int:
        seen.append(service)
        return 7

    monkeypatch.setattr(runner, "run_worker", fake)
    with pytest.raises(SystemExit) as caught:
        runner.main(Service.bluesky, lambda s: FakeFetcher())
    assert caught.value.code == 7 and seen == [Service.bluesky]


def test_logging_filter_is_installed_with_the_secrets(caplog: pytest.LogCaptureFixture) -> None:
    import logging

    store = FakeStorage()
    runner.run_worker(
        Service.news,
        lambda s: FakeFetcher(),
        ["--once"],
        {**ENV, "CLAUDE_ROUTINE_TOKEN": "tok-secret-9"},
        lambda s: store,
    )
    logging.getLogger("t").error("token tok-secret-9 leaked")
    assert "tok-secret-9" not in caplog.text
    assert WorkerSettings.from_env({**ENV, "CLAUDE_ROUTINE_TOKEN": "tok-secret-9"}).secrets()
