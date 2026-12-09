from __future__ import annotations

import logging

import httpx
import pytest
from news_reader_contracts.generated.service_schema import Service
from news_reader_worker_core.errors import MAX_FIRES_PER_HOUR, DbErrorHandler, HttpRoutine
from news_reader_worker_core.interfaces import RunStatus, RunSummary
from news_reader_worker_core.settings import WorkerSettings
from news_reader_worker_core.testing import FakeClock, FakeRoutine, FakeStorage

URL = "https://hook.example/fire/abc"
TOKEN = "tok-secret-123"
BASE = {
    "SUPABASE_URL": "https://x.supabase.co",
    "SUPABASE_SERVICE_ROLE_KEY": "service-secret",
    "WORKER_CONTACT": "https://example.org",
}
ON = {
    **BASE,
    "CLAUDE_ROUTINE_ENABLED": "true",
    "CLAUDE_ROUTINE_URL": URL,
    "CLAUDE_ROUTINE_TOKEN": TOKEN,
}


def failure(n: int = 0, message: str = "boom") -> Exception:
    def one() -> None:
        raise ValueError(message)

    def two() -> None:
        raise ValueError(message)

    fns = [one, two]
    try:
        fns[n % 2]()
    except ValueError as error:
        return error
    raise AssertionError


class Handlers:
    def __init__(self, env: dict[str, str], routine: FakeRoutine | None = None) -> None:
        self.clock = FakeClock()
        self.store = FakeStorage(self.clock)
        self.routine = routine or FakeRoutine()
        self.handler = DbErrorHandler(
            self.store, WorkerSettings.from_env(env), self.routine, self.clock.now
        )


async def test_repeats_share_one_record_and_count() -> None:
    h = Handlers(BASE)
    first = await h.handler.handle(Service.news, failure(0, "value 1"))
    second = await h.handler.handle(Service.news, failure(0, "value 2"))
    other = await h.handler.handle(Service.news, failure(1))
    assert first.fingerprint == second.fingerprint != other.fingerprint
    assert (first.occurrences, second.occurrences, other.occurrences) == (1, 2, 1)
    assert len(h.store.errors) == 2


async def test_disabled_by_default_never_fires() -> None:
    h = Handlers(BASE)
    await h.handler.handle(Service.news, failure())
    assert h.routine.fires == []
    h = Handlers({**ON, "CLAUDE_ROUTINE_ENABLED": "false"})
    await h.handler.handle(Service.news, failure())
    assert h.routine.fires == []


async def test_enabled_without_credentials_never_fires() -> None:
    env = {**BASE, "CLAUDE_ROUTINE_ENABLED": "true"}
    store = FakeStorage()
    handler = DbErrorHandler(store, WorkerSettings.from_env(env))
    record = await handler.handle(Service.news, failure())
    assert record.occurrences == 1


async def test_new_fingerprint_fires_once_with_trimmed_traceback() -> None:
    h = Handlers(ON)
    await h.handler.handle(Service.news, failure())
    assert len(h.routine.fires) == 1
    assert h.routine.fires[0].startswith("news builtins.ValueError")
    assert "ValueError: boom" in h.routine.fires[0]
    assert h.store.errors[next(iter(h.store.errors))].last_fired_at == h.clock.now()


async def test_known_fingerprint_with_healthy_service_does_not_fire() -> None:
    h = Handlers(ON)
    await h.handler.handle(Service.news, failure())
    run = await h.store.create_run(Service.news, "i")
    await h.store.finish_run(
        run, RunStatus.success, RunSummary(items_seen=0, items_written=0, error_summary=None)
    )
    for _ in range(3):
        await h.handler.handle(Service.news, failure())
    assert len(h.routine.fires) == 1


async def test_known_fingerprint_fires_when_service_has_no_success_for_an_hour() -> None:
    h = Handlers(ON)
    await h.store.create_run(Service.news, "i")
    await h.handler.handle(Service.news, failure())
    h.clock.advance(2 * 3600)
    await h.handler.handle(Service.news, failure())
    assert len(h.routine.fires) == 2


async def test_cap_of_five_fires_an_hour_across_distinct_errors() -> None:
    h = Handlers(ON)
    for i in range(100):
        cls: type[Exception] = type(f"E{i}", (Exception,), {})
        try:
            raise cls("x")
        except cls as error:
            await h.handler.handle(Service.news, error)
    assert len(h.routine.fires) == MAX_FIRES_PER_HOUR
    h.clock.advance(3601)
    await h.handler.handle(Service.news, type("Fresh", (Exception,), {})("x"))
    assert len(h.routine.fires) == MAX_FIRES_PER_HOUR + 1


async def test_thousand_repeats_one_record_one_fire() -> None:
    h = Handlers(ON)
    await h.store.create_run(Service.news, "i")  # young history: never stale
    for _ in range(1000):
        await h.handler.handle(Service.news, failure())
    record = next(iter(h.store.errors.values())).record
    assert record.occurrences == 1000 and len(h.routine.fires) == 1


async def test_routine_failure_is_swallowed_and_logged_without_secrets(
    caplog: pytest.LogCaptureFixture,
) -> None:
    class Leaky(FakeRoutine):
        async def __call__(self, text: str) -> None:
            raise ConnectionError(f"cannot reach {URL} with {TOKEN}")

    h = Handlers(ON, Leaky())
    with caplog.at_level(logging.ERROR):
        record = await h.handler.handle(Service.news, failure())
    assert record.occurrences == 1
    assert "could not fire" in caplog.text
    assert URL not in caplog.text and TOKEN not in caplog.text
    assert next(iter(h.store.errors.values())).last_fired_at is None


async def test_storage_failure_returns_a_local_record_and_never_raises(
    caplog: pytest.LogCaptureFixture,
) -> None:
    h = Handlers(ON)
    h.store.fail_on.add("record_error")
    with caplog.at_level(logging.ERROR):
        record = await h.handler.handle(Service.news, failure())
    assert record.occurrences == 1 and "could not record" in caplog.text
    assert h.routine.fires == []


async def test_secrets_are_scrubbed_from_stored_messages_and_traceback() -> None:
    h = Handlers(ON)
    await h.handler.handle(Service.news, failure(0, f"leak {TOKEN} {URL} service-secret"))
    stored = next(iter(h.store.errors.values())).record
    for secret in (TOKEN, URL, "service-secret"):
        assert secret not in stored.message and secret not in stored.traceback
        assert secret not in h.routine.fires[0]


async def test_long_traceback_keeps_the_end() -> None:
    h = Handlers(ON)

    def deep() -> None:
        raise ValueError("x" * 80_000 + "THE-END")

    try:
        deep()
    except ValueError as error:
        record = await h.handler.handle(Service.news, error)
    assert len(record.traceback) == 60_000 and record.traceback.endswith("THE-END\n")
    assert len(record.message) == 2000
    assert len(h.routine.fires[0]) <= 60_000


async def test_http_routine_posts_text_with_bearer() -> None:
    seen: list[httpx.Request] = []

    def fn(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={})

    await HttpRoutine(URL, TOKEN, httpx.MockTransport(fn))("hello")
    assert str(seen[0].url) == URL and seen[0].headers["authorization"] == f"Bearer {TOKEN}"
    assert seen[0].read() == b'{"text":"hello"}'
    with pytest.raises(httpx.HTTPStatusError):
        await HttpRoutine(URL, TOKEN, httpx.MockTransport(lambda r: httpx.Response(429)))("x")


async def test_default_routine_is_built_from_settings() -> None:
    store = FakeStorage()
    handler = DbErrorHandler(store, WorkerSettings.from_env(ON))
    assert handler._routine is not None
