from __future__ import annotations

from datetime import UTC, datetime

import httpx
import pytest
from news_reader_worker_core.http import (
    MAX_BODY_BYTES,
    FetchFailure,
    PoliteClient,
    parse_retry_after,
)
from news_reader_worker_core.interfaces import FetchTarget
from news_reader_worker_core.settings import WorkerSettings

ENV = {
    "SUPABASE_URL": "https://x.supabase.co",
    "SUPABASE_SECRET_KEY": "k",
    "POLLER_CONTACT": "https://example.org/contact",
    "POLLER_USER_AGENT": "NewsReaderBot/1.0",
    "WORKER_MIN_HOST_INTERVAL_SECONDS": "2",
}
WALL = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)


class Time:
    def __init__(self) -> None:
        self.now = 100.0
        self.sleeps: list[float] = []

    def clock(self) -> float:
        return self.now

    async def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)
        self.now += seconds


def client(handler: httpx.MockTransport | None = None, fn=None):  # type: ignore[no-untyped-def]
    time = Time()
    transport = handler or httpx.MockTransport(fn)
    return (
        PoliteClient(WorkerSettings.from_env(ENV), transport, time.clock, time.sleep, lambda: WALL),
        time,
    )


def target(
    url: str = "https://a.test/rss", etag: str | None = None, lm: str | None = None
) -> FetchTarget:
    return FetchTarget("1", url, "rss", etag, lm)


async def test_user_agent_and_plain_response() -> None:
    seen: list[httpx.Request] = []

    def fn(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(
            200, content=b"<rss/>", headers={"ETag": '"e"', "Last-Modified": "lm"}
        )

    polite, _ = client(fn=fn)
    response = await polite.get(target(), headers={"Accept": "application/rss+xml"})
    assert "NewsReaderBot" in seen[0].headers["user-agent"]
    assert "https://example.org/contact" in seen[0].headers["user-agent"]
    assert seen[0].headers["accept"] == "application/rss+xml"
    assert "if-none-match" not in seen[0].headers
    assert (response.status, response.body, response.etag, response.last_modified) == (
        200,
        b"<rss/>",
        '"e"',
        "lm",
    )
    assert not response.not_modified and response.retry_after_seconds is None
    await polite.aclose()


async def test_conditional_request_and_304() -> None:
    seen: list[httpx.Request] = []

    def fn(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(304)

    polite, _ = client(fn=fn)
    response = await polite.get(target(etag='"e"', lm="Wed, 09 Dec 2026 10:00:00 GMT"))
    assert seen[0].headers["if-none-match"] == '"e"'
    assert seen[0].headers["if-modified-since"] == "Wed, 09 Dec 2026 10:00:00 GMT"
    assert response.not_modified and response.body == b"" and response.etag == '"e"'


async def test_same_host_requests_are_spaced_and_hosts_are_independent() -> None:
    polite, time = client(fn=lambda r: httpx.Response(200, content=b"x"))
    await polite.get(target("https://a.test/1"))
    await polite.get(target("https://a.test/2"))
    await polite.get(target("https://a.test/3"))
    assert time.sleeps == [2.0, 2.0]
    await polite.get(target("https://b.test/1"))
    assert time.sleeps == [2.0, 2.0]


@pytest.mark.parametrize("status", [429, 503, 500, 404])
async def test_errors_raise_fetch_failure_with_retry_after(status: int) -> None:
    polite, _ = client(fn=lambda r: httpx.Response(status, headers={"Retry-After": "120"}))
    with pytest.raises(FetchFailure) as caught:
        await polite.get(target())
    assert caught.value.http_status == status and caught.value.retry_after_seconds == 120
    assert not caught.value.timed_out


async def test_retry_after_as_http_date() -> None:
    assert parse_retry_after("Wed, 09 Dec 2026 12:01:00 GMT", WALL) == 60
    assert parse_retry_after("Wed, 09 Dec 2026 11:00:00 GMT", WALL) == 0
    assert parse_retry_after("Wed, 09 Dec 2026 12:01:00", WALL) == 60
    assert parse_retry_after("garbage", WALL) is None
    assert parse_retry_after(None, WALL) is None
    assert parse_retry_after(" 30 ", WALL) == 30


async def test_timeout_and_other_transport_errors() -> None:
    def slow(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow")

    polite, _ = client(fn=slow)
    with pytest.raises(FetchFailure) as caught:
        await polite.get(target())
    assert caught.value.timed_out

    def broken(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route")

    polite, _ = client(fn=broken)
    with pytest.raises(FetchFailure) as caught:
        await polite.get(target())
    assert not caught.value.timed_out and "ConnectError" in str(caught.value)


async def test_oversized_body_is_refused() -> None:
    polite, _ = client(fn=lambda r: httpx.Response(200, content=b"x" * (MAX_BODY_BYTES + 1)))
    with pytest.raises(FetchFailure, match="too large"):
        await polite.get(target())


async def test_redirects_are_followed() -> None:
    def fn(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/old":
            return httpx.Response(301, headers={"Location": "https://a.test/new"})
        return httpx.Response(200, content=b"moved")

    polite, _ = client(fn=fn)
    assert (await polite.get(target("https://a.test/old"))).body == b"moved"


async def test_default_clock_sleep_and_wall() -> None:
    polite = PoliteClient(
        WorkerSettings.from_env({**ENV, "WORKER_MIN_HOST_INTERVAL_SECONDS": "0"}),
        httpx.MockTransport(lambda r: httpx.Response(200, content=b"ok")),
    )
    assert (await polite.get(target())).body == b"ok"
