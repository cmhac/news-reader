from __future__ import annotations

from dataclasses import replace
from datetime import UTC, datetime

import httpx
import pytest
from fetch_helpers import FakeClock, fixture, make_transport
from news_reader_news_fetchers.errors import FailureClass, FetchFailure
from news_reader_news_fetchers.fetchers import FeedFetcher, SitemapFetcher
from news_reader_news_fetchers.http import PoliteClient
from news_reader_news_fetchers.outcome import FeedToFetch, OutcomeStatus
from news_reader_news_fetchers.policy import FetchPolicy
from news_reader_worker_core import Fetcher, FetchTarget

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
URL = "https://news.example.test/feed.xml"


def make(handler, clock: FakeClock, policy: FetchPolicy | None = None) -> PoliteClient:  # type: ignore[no-untyped-def]
    return PoliteClient(
        policy or FetchPolicy(),
        transport=make_transport(handler),
        clock=clock.now,
        sleep=clock.sleep,
        rand=lambda: 0.0,
    )


def serve(name: str, **headers: str):  # type: ignore[no-untyped-def]
    return lambda request: httpx.Response(200, content=fixture(name), headers=headers)


async def test_feed_fetcher_satisfies_the_protocol_and_returns_items(clock: FakeClock) -> None:
    client = make(
        serve("rss_basic.xml", ETag='"v2"', **{"Last-Modified": "Mon, 07 Dec 2026 10:00:00 GMT"}),
        clock,
    )
    async with client:
        fetcher: Fetcher = FeedFetcher(client, now=lambda: NOW)
        result = await fetcher.fetch(FetchTarget(id="f1", url=URL, kind="rss"))
    assert len(result.items) == 3 and not result.not_modified
    assert (result.etag, result.last_modified, result.http_status) == (
        '"v2"',
        "Mon, 07 Dec 2026 10:00:00 GMT",
        200,
    )


async def test_sitemap_fetcher_satisfies_the_protocol(clock: FakeClock) -> None:
    client = make(serve("sitemap_news_basic.xml"), clock)
    async with client:
        fetcher: Fetcher = SitemapFetcher(client, now=lambda: NOW)
        result = await fetcher.fetch(FetchTarget(id="s1", url=URL, kind="sitemap"))
    assert len(result.items) == 20


async def test_not_modified_returns_no_items_and_keeps_validators(clock: FakeClock) -> None:
    client = make(lambda r: httpx.Response(304), clock)
    async with client:
        result = await FeedFetcher(client, now=lambda: NOW).fetch(
            FetchTarget(
                id="f1",
                url=URL,
                kind="rss",
                etag='"v1"',
                last_modified="Sun, 06 Dec 2026 10:00:00 GMT",
            )
        )
    assert result.not_modified and result.items == []
    assert result.etag == '"v1"' and result.http_status == 304


async def test_protocol_fetch_raises_a_safe_failure(clock: FakeClock) -> None:
    client = make(lambda r: httpx.Response(404), clock)
    async with client:
        with pytest.raises(FetchFailure) as info:
            await FeedFetcher(client).fetch(FetchTarget(id="f1", url=URL, kind="rss"))
    assert info.value.failure_class is FailureClass.NOT_FOUND


async def test_detailed_success_outcome_has_everything_for_a_feed_run(clock: FakeClock) -> None:
    client = make(serve("rss_truncated.xml"), clock)
    async with client:
        outcome = await FeedFetcher(client, now=lambda: NOW).fetch_detailed(
            FeedToFetch(id="f1", url=URL, kind="rss")
        )
    assert outcome.status is OutcomeStatus.SUCCESS and outcome.feed_id == "f1"
    assert len(outcome.items) == 2 and outcome.partial and outcome.skipped_entries == 1
    assert outcome.http_status == 200 and outcome.failure_class is None and outcome.message is None


async def test_detailed_body_over_cap_is_partial(clock: FakeClock) -> None:
    client = make(serve("rss_basic.xml"), clock, replace(FetchPolicy(), max_body_bytes=600))
    async with client:
        outcome = await FeedFetcher(client, now=lambda: NOW).fetch_detailed(
            FeedToFetch(id="f1", url=URL, kind="rss")
        )
    assert outcome.status is OutcomeStatus.SUCCESS and outcome.partial


async def test_detailed_redirect_reports_final_url(clock: FakeClock) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/feed.xml":
            return httpx.Response(301, headers={"Location": "https://news.example.test/new.xml"})
        return httpx.Response(200, content=fixture("rss_basic.xml"))

    client = make(handler, clock)
    async with client:
        outcome = await FeedFetcher(client, now=lambda: NOW).fetch_detailed(
            FeedToFetch(id="f1", url=URL, kind="rss")
        )
    assert outcome.final_url == "https://news.example.test/new.xml"


async def test_detailed_not_modified(clock: FakeClock) -> None:
    client = make(lambda r: httpx.Response(304), clock)
    async with client:
        outcome = await FeedFetcher(client).fetch_detailed(
            FeedToFetch(id="f1", url=URL, kind="rss", etag='"a"')
        )
    assert outcome.status is OutcomeStatus.NOT_MODIFIED and outcome.etag == '"a"'


@pytest.mark.parametrize(
    ("name", "status", "cls"),
    [
        ("rss_html_error_page.html", 200, FailureClass.NOT_A_FEED),
        ("rss_bot_check_page.html", 200, FailureClass.BLOCKED),
        ("sitemap_index.xml", 200, FailureClass.NOT_A_FEED),
    ],
)
async def test_detailed_parse_failures_are_classified(
    clock: FakeClock, name: str, status: int, cls: FailureClass
) -> None:
    client = make(serve(name), clock)
    async with client:
        outcome = await SitemapFetcher(client).fetch_detailed(
            FeedToFetch(id="s", url=URL, kind="sitemap")
        )
    assert outcome.status is OutcomeStatus.FAILED and outcome.failure_class is cls
    assert outcome.message and "news.example.test" in outcome.message


async def test_detailed_http_failure(clock: FakeClock) -> None:
    client = make(lambda r: httpx.Response(403), clock)
    async with client:
        outcome = await FeedFetcher(client).fetch_detailed(FeedToFetch(id="f", url=URL, kind="rss"))
    assert outcome.failure_class is FailureClass.BLOCKED and outcome.http_status == 403
    assert outcome.message == "news.example.test blocked (HTTP 403)"
    assert outcome.latency_ms >= 0


async def test_detailed_unexpected_error_is_contained(clock: FakeClock) -> None:
    class Broken(FeedFetcher):
        def _parse(self, body, url, content_type):  # type: ignore[no-untyped-def]
            raise KeyError("secret-token-123")

    client = make(serve("rss_basic.xml"), clock)
    async with client:
        outcome = await Broken(client).fetch_detailed(FeedToFetch(id="f", url=URL, kind="rss"))
    assert (
        outcome.status is OutcomeStatus.FAILED and outcome.failure_class is FailureClass.PARSE_ERROR
    )
    assert "secret-token-123" not in (outcome.message or "") and "KeyError" in (
        outcome.message or ""
    )


async def test_latency_uses_the_client_clock(clock: FakeClock) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        clock.t += 0.25
        return httpx.Response(200, content=fixture("rss_basic.xml"))

    client = make(handler, clock)
    async with client:
        outcome = await FeedFetcher(client, now=lambda: NOW).fetch_detailed(
            FeedToFetch(id="f", url=URL, kind="rss")
        )
    assert outcome.latency_ms == 250
