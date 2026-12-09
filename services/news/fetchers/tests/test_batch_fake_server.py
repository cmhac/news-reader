"""150 fake feeds on 15 hosts, ten of them failing in ten ways covering all eight classes."""

from __future__ import annotations

import asyncio
from collections import Counter, defaultdict
from dataclasses import replace
from datetime import UTC, datetime

import httpx
from fetch_helpers import fixture, make_transport
from news_reader_news_fetchers import (
    FailureClass,
    FeedToFetch,
    FetchPolicy,
    OutcomeStatus,
    run_batch,
)

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
HOSTS = 15
FAIL_PATHS = {
    "/feed0.xml": "timeout",
    "/feed1.xml": "connection",
    "/feed2.xml": "403",
    "/feed3.xml": "404",
    "/feed4.xml": "429-long",
    "/feed5.xml": "500",
    "/feed6.xml": "html",
    "/feed7.xml": "garbage",
    "/feed8.xml": "index",
    "/feed9.xml": "bot",
}
FAILING = {f"https://h0.test{path}" for path in FAIL_PATHS}


def build_feeds() -> list[FeedToFetch]:
    feeds = []
    for i in range(150):
        host = f"h{i % HOSTS}.test"
        path = f"/feed{i // HOSTS}.xml"
        feeds.append(
            FeedToFetch(
                id=f"f{i}",
                url=f"https://{host}{path}",
                kind="sitemap" if i // HOSTS == 9 else "rss",
            )
        )
    return feeds


def failing_feed_ids(feeds: list[FeedToFetch]) -> dict[str, str]:
    return {f.id: FAIL_PATHS[f.url.split(".test")[1]] for f in feeds if f.url in FAILING}


def make_handler(starts: defaultdict[str, list[float]], bodies: Counter[str]):  # type: ignore[no-untyped-def]
    async def handler(request: httpx.Request) -> httpx.Response:
        host = request.url.host
        starts[host].append(asyncio.get_running_loop().time())
        url = str(request.url)
        etag = '"v1"'
        if request.headers.get("if-none-match") == etag:
            return httpx.Response(304)
        await asyncio.sleep(0.001)
        if url in FAILING:
            kind = FAIL_PATHS[request.url.path]
            if kind == "timeout":
                raise httpx.ReadTimeout("slow")
            if kind == "connection":
                raise httpx.ConnectError("reset")
            if kind in ("403", "404"):
                return httpx.Response(int(kind))
            if kind == "429-long":
                return httpx.Response(429, headers={"Retry-After": "3600"})
            if kind == "500":
                return httpx.Response(500)
            name = {
                "html": "rss_html_error_page.html",
                "index": "sitemap_index.xml",
                "bot": "rss_bot_check_page.html",
            }.get(kind)
            if name:
                return httpx.Response(200, content=fixture(name))
            return httpx.Response(200, content=b"<<<<>>>>")  # garbage
        bodies[url] += 1
        name = "sitemap_news_basic.xml" if request.url.path == "/feed9.xml" else "rss_basic.xml"
        return httpx.Response(200, content=fixture(name), headers={"ETag": etag})

    return handler


async def pass_once(feeds, handler, policy):  # type: ignore[no-untyped-def]
    return await run_batch(feeds, policy=policy, transport=make_transport(handler), now=lambda: NOW)


POLICY = replace(
    FetchPolicy(), per_host_spacing_s=0.004, retry_delays_s=(0.001, 0.001), max_concurrency=20
)


async def test_150_feeds_ten_failures_in_ten_ways() -> None:
    feeds = build_feeds()
    starts: defaultdict[str, list[float]] = defaultdict(list)
    result = await pass_once(feeds, make_handler(starts, Counter()), POLICY)
    assert len(result.outcomes) == 150
    failing = failing_feed_ids(feeds)
    assert len(failing) == 10
    healthy = [o for o in result.outcomes if o.feed_id not in failing]
    assert len(healthy) == 140 and all(
        o.status is OutcomeStatus.SUCCESS and o.items for o in healthy
    )
    classes = {o.feed_id: o.failure_class for o in result.outcomes if o.feed_id in failing}
    assert all(o.status is OutcomeStatus.FAILED for o in result.outcomes if o.feed_id in failing)
    by_kind = {failing[i]: c for i, c in classes.items()}
    assert by_kind == {
        "timeout": FailureClass.TIMEOUT,
        "connection": FailureClass.CONNECTION,
        "403": FailureClass.BLOCKED,
        "404": FailureClass.NOT_FOUND,
        "429-long": FailureClass.RATE_LIMITED,
        "500": FailureClass.SERVER_ERROR,
        "html": FailureClass.NOT_A_FEED,
        "garbage": FailureClass.PARSE_ERROR,
        "index": FailureClass.NOT_A_FEED,
        "bot": FailureClass.BLOCKED,
    }
    assert set(classes.values()) == set(FailureClass)
    assert result.elapsed_ms < 60_000


async def test_requests_to_a_host_are_spaced_and_three_passes_cost_one_body() -> None:
    feeds = [f for f in build_feeds() if f.url not in FAILING]
    starts: defaultdict[str, list[float]] = defaultdict(list)
    bodies: Counter[str] = Counter()
    handler = make_handler(starts, bodies)
    first = await pass_once(feeds, handler, POLICY)
    for host, times in starts.items():
        # Slots are spaced; wake-up jitter can bunch two neighbours, so check the whole span.
        ordered = sorted(times)
        assert ordered[-1] - ordered[0] >= (len(ordered) - 1) * POLICY.per_host_spacing_s * 0.9, (
            host
        )
    with_validators = [replace(feeds[i], etag=o.etag) for i, o in enumerate(first.outcomes)]
    second = await pass_once(with_validators, handler, POLICY)
    third = await pass_once(with_validators, handler, POLICY)
    assert all(o.status is OutcomeStatus.NOT_MODIFIED and not o.items for o in second.outcomes)
    assert all(o.status is OutcomeStatus.NOT_MODIFIED for o in third.outcomes)
    assert set(bodies.values()) == {1}
    ids = [i.root.external_id for o in first.outcomes for i in o.items]
    assert len(ids) > 0
