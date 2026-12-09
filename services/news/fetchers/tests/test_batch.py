from __future__ import annotations

import asyncio
from dataclasses import replace
from datetime import UTC, datetime

import httpx
import pytest
from fetch_helpers import FakeClock, fixture, make_transport
from news_reader_news_fetchers.batch import run_batch
from news_reader_news_fetchers.errors import FailureClass
from news_reader_news_fetchers.outcome import FeedToFetch, OutcomeStatus
from news_reader_news_fetchers.policy import FetchPolicy

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
FAST = replace(FetchPolicy(), per_host_spacing_s=0.0, retry_delays_s=(0.0, 0.0))


async def nosleep(seconds: float) -> None:
    await asyncio.sleep(0)


def feed(i: int, kind: str = "rss", host: str = "news.test", **kw: str | None) -> FeedToFetch:
    return FeedToFetch(id=f"f{i}", url=f"https://{host}/feed{i}.xml", kind=kind, **kw)


def ok(request: httpx.Request) -> httpx.Response:
    return httpx.Response(200, content=fixture("rss_basic.xml"))


async def run(feeds, handler, policy=FAST, **kw):  # type: ignore[no-untyped-def]
    return await run_batch(
        feeds,
        policy=policy,
        transport=make_transport(handler),
        sleep=nosleep,
        now=lambda: NOW,
        **kw,
    )


async def test_results_come_back_in_input_order_with_items() -> None:
    result = await run([feed(i) for i in range(5)], ok)
    assert [o.feed_id for o in result.outcomes] == [f"f{i}" for i in range(5)]
    assert all(o.status is OutcomeStatus.SUCCESS and len(o.items) == 3 for o in result.outcomes)
    assert result.totals.items_seen == 15 and result.elapsed_ms >= 0


async def test_kinds_are_dispatched_and_unsupported_kinds_fail_cleanly() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        name = "sitemap_news_basic.xml" if "sm" in request.url.path else "atom_basic.xml"
        return httpx.Response(200, content=fixture(name))

    feeds = [
        FeedToFetch("a", "https://n.test/atom.xml", "atom"),
        FeedToFetch("s", "https://n.test/sm.xml", "sitemap"),
        FeedToFetch("x", "https://n.test/api", "api"),
    ]
    result = await run(feeds, handler)
    a, s, x = result.outcomes
    assert (len(a.items), len(s.items)) == (2, 20)
    assert x.status is OutcomeStatus.FAILED and x.failure_class is FailureClass.NOT_A_FEED
    assert "api" in (x.message or "")


async def test_a_failure_is_isolated_and_classified() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/feed1.xml":
            return httpx.Response(403)
        if request.url.path == "/feed2.xml":
            raise httpx.ConnectError("down")
        return ok(request)

    result = await run([feed(i) for i in range(4)], handler)
    statuses = [(o.status, o.failure_class) for o in result.outcomes]
    assert statuses[0][0] is OutcomeStatus.SUCCESS and statuses[3][0] is OutcomeStatus.SUCCESS
    assert statuses[1] == (OutcomeStatus.FAILED, FailureClass.BLOCKED)
    assert statuses[2] == (OutcomeStatus.FAILED, FailureClass.CONNECTION)
    assert len(result.outcomes[0].items) == 3


async def test_concurrency_never_exceeds_the_limit() -> None:
    active = 0
    peak = 0

    async def handler(request: httpx.Request) -> httpx.Response:
        nonlocal active, peak
        active += 1
        peak = max(peak, active)
        await asyncio.sleep(0.005)
        active -= 1
        return ok(request)

    feeds = [feed(i, host=f"h{i}.test") for i in range(30)]
    result = await run(feeds, handler, replace(FAST, max_concurrency=4))
    assert peak == 4 and all(o.status is OutcomeStatus.SUCCESS for o in result.outcomes)


async def test_duplicate_addresses_are_fetched_once() -> None:
    calls = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return ok(request)

    twin_a = FeedToFetch("a", "https://n.test/f.xml", "rss")
    twin_b = FeedToFetch("b", "https://n.test/f.xml", "rss")
    result = await run([twin_a, twin_b], handler)
    assert calls == 1
    assert [o.feed_id for o in result.outcomes] == ["a", "b"]
    assert len(result.outcomes[0].items) == len(result.outcomes[1].items) == 3


async def test_budget_reached_skips_feeds_not_yet_started() -> None:
    clock = FakeClock()

    def handler(request: httpx.Request) -> httpx.Response:
        clock.t += 4
        return ok(request)

    policy = replace(FAST, batch_budget_s=10, max_concurrency=1)
    result = await run_batch(
        [feed(i, host=f"h{i}.test") for i in range(6)],
        policy=policy,
        transport=make_transport(handler),
        clock=clock.now,
        sleep=nosleep,
        now=lambda: NOW,
    )
    statuses = [o.status for o in result.outcomes]
    assert statuses[:3] == [OutcomeStatus.SUCCESS] * 3
    assert statuses[3:] == [OutcomeStatus.SKIPPED] * 3
    assert result.outcomes[3].feed_run_status() is None
    assert "budget" in (result.outcomes[3].message or "")
    assert result.totals.skipped == 3
    assert result.run_summary(0).error_summary == "3 skipped"


async def test_cancellation_returns_what_it_has() -> None:
    gate = asyncio.Event()

    async def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/feed0.xml":
            return ok(request)
        await gate.wait()
        return ok(request)

    task = asyncio.create_task(run([feed(i, host=f"h{i}.test") for i in range(4)], handler))
    await asyncio.sleep(0.05)
    task.cancel()
    result = await task
    assert result.outcomes[0].status is OutcomeStatus.SUCCESS
    assert all(o.status is OutcomeStatus.SKIPPED for o in result.outcomes[1:])
    assert "cancelled" in (result.outcomes[1].message or "")


async def test_never_raises_for_an_unexpected_error_in_one_feed() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/feed0.xml":
            raise RuntimeError("boom with secret-token")
        return ok(request)

    result = await run([feed(0), feed(1)], handler)
    bad, good = result.outcomes
    assert bad.status is OutcomeStatus.FAILED and bad.failure_class is FailureClass.PARSE_ERROR
    assert "secret-token" not in (bad.message or "")
    assert good.status is OutcomeStatus.SUCCESS


async def test_empty_input() -> None:
    result = await run([], ok)
    assert result.outcomes == [] and result.totals.items_seen == 0


async def test_default_policy_comes_from_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request.headers["user-agent"])
        return ok(request)

    monkeypatch.setenv("NEWS_FETCH_USER_AGENT", "TestAgent/9 (+https://t.test)")
    await run_batch([feed(1)], transport=make_transport(handler), sleep=nosleep, now=lambda: NOW)
    assert seen == ["TestAgent/9 (+https://t.test)"]
