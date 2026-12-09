from __future__ import annotations

import asyncio
import itertools
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from email.utils import format_datetime

import httpx
import pytest
from fetch_helpers import FakeClock, make_transport
from news_reader_news_fetchers.errors import FailureClass, FetchFailure
from news_reader_news_fetchers.http import PoliteClient
from news_reader_news_fetchers.policy import FetchPolicy

URL = "https://news.test/feed.xml"


def client(handler, clock: FakeClock, policy: FetchPolicy | None = None) -> PoliteClient:  # type: ignore[no-untyped-def]
    return PoliteClient(
        policy or FetchPolicy(),
        transport=make_transport(handler),
        clock=clock.now,
        sleep=clock.sleep,
        rand=lambda: 0.0,
    )


async def get(c: PoliteClient, url: str = URL, **kw: str | None):  # type: ignore[no-untyped-def]
    async with c:
        return await c.get(url, **kw)


async def failure(c: PoliteClient, url: str = URL) -> FetchFailure:
    with pytest.raises(FetchFailure) as info:
        await get(c, url)
    return info.value


async def test_sends_plain_identifiable_headers_and_no_credentials(clock: FakeClock) -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, content=b"<rss/>", headers={"Set-Cookie": "a=b; Path=/"})

    c = client(handler, clock)
    async with c:
        await c.get(URL)
        await c.get(URL)
    assert len(seen) == 2
    for request in seen:
        assert request.headers["user-agent"] == FetchPolicy().user_agent
        for banned in ("cookie", "authorization", "referer"):
            assert banned not in request.headers


async def test_sends_saved_validators_and_returns_new_ones(clock: FakeClock) -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(
            200,
            content=b"x",
            headers={"ETag": '"new"', "Last-Modified": "Mon, 07 Dec 2026 10:00:00 GMT"},
        )

    result = await get(
        client(handler, clock), etag='"old"', last_modified="Sun, 06 Dec 2026 10:00:00 GMT"
    )
    assert seen[0].headers["if-none-match"] == '"old"'
    assert seen[0].headers["if-modified-since"] == "Sun, 06 Dec 2026 10:00:00 GMT"
    assert (result.etag, result.last_modified) == ('"new"', "Mon, 07 Dec 2026 10:00:00 GMT")
    assert result.status == 200 and result.body == b"x" and not result.not_modified


async def test_304_is_not_modified_and_keeps_validators(clock: FakeClock) -> None:
    result = await get(
        client(lambda r: httpx.Response(304), clock),
        etag='"old"',
        last_modified="Sun, 06 Dec 2026 10:00:00 GMT",
    )
    assert result.not_modified and result.body == b"" and result.status == 304
    assert (result.etag, result.last_modified) == ('"old"', "Sun, 06 Dec 2026 10:00:00 GMT")


async def test_no_validators_no_conditional_headers(clock: FakeClock) -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, content=b"x")

    await get(client(handler, clock))
    assert "if-none-match" not in seen[0].headers and "if-modified-since" not in seen[0].headers


@pytest.mark.parametrize("status", [429, 503])
async def test_retry_after_seconds_is_honoured(clock: FakeClock, status: int) -> None:
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(clock.now())
        if len(calls) == 1:
            return httpx.Response(status, headers={"Retry-After": "7"})
        return httpx.Response(200, content=b"ok")

    result = await get(client(handler, clock))
    assert result.body == b"ok"
    assert calls[1] - calls[0] >= 7


async def test_retry_after_http_date_is_honoured(clock: FakeClock) -> None:
    calls = []
    when = format_datetime(datetime.now(UTC) + timedelta(seconds=20), usegmt=True)

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(clock.now())
        if len(calls) == 1:
            return httpx.Response(429, headers={"Retry-After": when})
        return httpx.Response(200, content=b"ok")

    await get(client(handler, clock))
    assert 15 <= calls[1] - calls[0] <= 21


async def test_retry_after_over_ceiling_fails_without_waiting(clock: FakeClock) -> None:
    n = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal n
        n += 1
        return httpx.Response(429, headers={"Retry-After": "600"})

    err = await failure(client(handler, clock))
    assert err.failure_class is FailureClass.RATE_LIMITED and err.http_status == 429
    assert n == 1 and clock.t == 0


async def test_garbage_retry_after_uses_backoff(clock: FakeClock) -> None:
    n = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal n
        n += 1
        return (
            httpx.Response(503, headers={"Retry-After": "soon"})
            if n < 3
            else httpx.Response(200, content=b"x")
        )

    await get(client(handler, clock))
    assert clock.sleeps[-2:] == [1.0, 2.0]


async def test_server_errors_retry_with_growing_delay_then_fail(clock: FakeClock) -> None:
    n = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal n
        n += 1
        return httpx.Response(502)

    err = await failure(client(handler, clock))
    assert n == 3
    assert err.failure_class is FailureClass.SERVER_ERROR and err.http_status == 502
    assert [s for s in clock.sleeps if s >= 1][:2] == [1.0, 2.0]
    assert err.message == "news.test server error (HTTP 502)"


async def test_connection_error_retries_then_fails(clock: FakeClock) -> None:
    n = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal n
        n += 1
        raise httpx.ConnectError("boom https://u:p@x.test/?t=1")

    err = await failure(client(handler, clock))
    assert n == 3 and err.failure_class is FailureClass.CONNECTION
    assert "u:p" not in err.message and "t=1" not in err.message


async def test_connection_error_then_success(clock: FakeClock) -> None:
    n = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal n
        n += 1
        if n == 1:
            raise httpx.ReadError("reset")
        return httpx.Response(200, content=b"ok")

    assert (await get(client(handler, clock))).body == b"ok"


@pytest.mark.parametrize(
    ("status", "cls"),
    [
        (403, FailureClass.BLOCKED),
        (401, FailureClass.BLOCKED),
        (451, FailureClass.BLOCKED),
        (400, FailureClass.BLOCKED),
        (404, FailureClass.NOT_FOUND),
        (410, FailureClass.NOT_FOUND),
    ],
)
async def test_client_errors_do_not_retry(clock: FakeClock, status: int, cls: FailureClass) -> None:
    n = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal n
        n += 1
        return httpx.Response(status)

    err = await failure(client(handler, clock))
    assert n == 1 and err.failure_class is cls and err.http_status == status


async def test_timeout_is_classified(clock: FakeClock) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow")

    err = await failure(client(handler, clock, replace(FetchPolicy(), max_retries=0)))
    assert err.failure_class is FailureClass.TIMEOUT and err.http_status is None


async def test_total_timeout_cuts_a_hanging_request(clock: FakeClock) -> None:
    async def handler(request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(5)
        return httpx.Response(200)

    policy = replace(FetchPolicy(), total_timeout_s=0.05, max_retries=0)
    err = await failure(client(handler, clock, policy))
    assert err.failure_class is FailureClass.TIMEOUT


async def test_body_over_cap_is_truncated_and_partial(clock: FakeClock) -> None:
    policy = replace(FetchPolicy(), max_body_bytes=2048)
    result = await get(client(lambda r: httpx.Response(200, content=b"a" * 10000), clock, policy))
    assert result.truncated and len(result.body) <= 2048 + 65536


async def test_gzip_is_decoded(clock: FakeClock) -> None:
    import gzip

    body = gzip.compress(b"<rss>hello</rss>")
    result = await get(
        client(
            lambda r: httpx.Response(200, content=body, headers={"Content-Encoding": "gzip"}), clock
        )
    )
    assert result.body == b"<rss>hello</rss>"


async def test_gzip_bomb_is_capped(clock: FakeClock) -> None:
    import gzip

    body = gzip.compress(b"a" * 50_000_000)
    policy = replace(FetchPolicy(), max_body_bytes=2048)
    result = await get(
        client(
            lambda r: httpx.Response(200, content=body, headers={"Content-Encoding": "gzip"}),
            clock,
            policy,
        )
    )
    assert result.truncated and len(result.body) < 1_000_000


async def test_redirects_are_followed_and_final_url_reported(clock: FakeClock) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/feed.xml":
            return httpx.Response(301, headers={"Location": "https://other.test/new.xml"})
        return httpx.Response(200, content=b"ok")

    result = await get(client(handler, clock))
    assert result.final_url == "https://other.test/new.xml" and result.redirected


async def test_relative_redirect(clock: FakeClock) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/feed.xml":
            return httpx.Response(302, headers={"Location": "/moved.xml"})
        return httpx.Response(200, content=b"ok")

    assert (await get(client(handler, clock))).final_url == "https://news.test/moved.xml"


async def test_too_many_redirects_fail(clock: FakeClock) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(302, headers={"Location": "/again"})

    err = await failure(client(handler, clock))
    assert err.failure_class is FailureClass.CONNECTION and "redirect" in err.message


async def test_redirect_without_location_fails(clock: FakeClock) -> None:
    err = await failure(client(lambda r: httpx.Response(302), clock))
    assert err.failure_class is FailureClass.CONNECTION


async def test_redirect_to_non_http_fails(clock: FakeClock) -> None:
    err = await failure(
        client(lambda r: httpx.Response(302, headers={"Location": "ftp://x.test/f"}), clock)
    )
    assert err.failure_class is FailureClass.CONNECTION


async def test_unusual_success_status_without_body_is_ok(clock: FakeClock) -> None:
    result = await get(client(lambda r: httpx.Response(204), clock))
    assert result.body == b""


async def test_requests_to_one_host_are_spaced(clock: FakeClock) -> None:
    starts: list[float] = []

    def handler(request: httpx.Request) -> httpx.Response:
        starts.append(clock.now())
        return httpx.Response(200, content=b"x")

    c = client(handler, clock, replace(FetchPolicy(), per_host_limit=1))
    async with c:
        await asyncio.gather(*(c.get(f"https://news.test/{i}") for i in range(5)))
    starts.sort()
    assert starts == [0.0, 1.0, 2.0, 3.0, 4.0]
    assert all(b - a >= 1.0 for a, b in itertools.pairwise(starts))


async def test_other_hosts_are_not_delayed(clock: FakeClock) -> None:
    starts: dict[str, float] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        starts[request.url.host] = clock.now()
        return httpx.Response(200, content=b"x")

    c = client(handler, clock)
    async with c:
        await asyncio.gather(*(c.get(f"https://h{i}.test/f") for i in range(4)))
    assert set(starts.values()) == {0.0}


async def test_in_flight_per_host_is_capped(clock: FakeClock) -> None:
    active = 0
    peak = 0

    async def handler(request: httpx.Request) -> httpx.Response:
        nonlocal active, peak
        active += 1
        peak = max(peak, active)
        await asyncio.sleep(0.01)
        active -= 1
        return httpx.Response(200, content=b"x")

    policy = replace(FetchPolicy(), per_host_spacing_s=0.0)
    c = client(handler, clock, policy)
    async with c:
        await asyncio.gather(*(c.get(f"https://news.test/{i}") for i in range(8)))
    assert peak == 2


async def test_retry_after_pushes_back_the_whole_host(clock: FakeClock) -> None:
    starts: list[float] = []

    def handler(request: httpx.Request) -> httpx.Response:
        starts.append(clock.now())
        if len(starts) == 1:
            return httpx.Response(429, headers={"Retry-After": "10"})
        return httpx.Response(200, content=b"x")

    c = client(handler, clock, replace(FetchPolicy(), per_host_limit=1))
    async with c:
        await asyncio.gather(c.get("https://news.test/a"), c.get("https://news.test/b"))
    first = starts[0]
    assert all(s - first >= 10 for s in starts[1:])


async def test_client_must_be_opened(clock: FakeClock) -> None:
    c = client(lambda r: httpx.Response(200), clock)
    with pytest.raises(RuntimeError):
        await c.get(URL)


async def test_timeouts_are_not_retried(clock: FakeClock) -> None:
    n = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal n
        n += 1
        raise httpx.ConnectTimeout("slow")

    err = await failure(client(handler, clock))
    assert n == 1 and err.failure_class is FailureClass.TIMEOUT


@pytest.mark.parametrize(
    "value", ["Mon, 01 Jan 2001 00:00:00 -0000", "Mon, 01 Jan 2001 00:00:00 GMT"]
)
async def test_past_or_naive_retry_after_dates_mean_no_extra_wait(
    clock: FakeClock, value: str
) -> None:
    n = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal n
        n += 1
        if n == 1:
            return httpx.Response(429, headers={"Retry-After": value})
        return httpx.Response(200, content=b"ok")

    assert (await get(client(handler, clock))).body == b"ok"
    assert clock.sleeps[-1] == 1.0


async def test_429_without_retry_after_retries_then_fails_rate_limited(clock: FakeClock) -> None:
    n = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal n
        n += 1
        return httpx.Response(429)

    err = await failure(client(handler, clock))
    assert n == 3 and err.failure_class is FailureClass.RATE_LIMITED and err.http_status == 429
