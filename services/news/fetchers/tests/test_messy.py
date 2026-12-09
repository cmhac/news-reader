"""Messy real-world cases through the real adapters and the polite client."""

from __future__ import annotations

import gzip
from dataclasses import replace
from datetime import UTC, datetime

import httpx
from fetch_helpers import FakeClock, fixture, make_transport
from news_reader_news_fetchers.errors import FailureClass
from news_reader_news_fetchers.fetchers import FeedFetcher, SitemapFetcher
from news_reader_news_fetchers.http import PoliteClient
from news_reader_news_fetchers.outcome import FeedToFetch, OutcomeStatus
from news_reader_news_fetchers.policy import FetchPolicy

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
FEED = FeedToFetch(id="f", url="https://news.example.test/feed.xml", kind="rss")


async def fetch(handler, clock: FakeClock, policy: FetchPolicy | None = None, adapter=FeedFetcher):  # type: ignore[no-untyped-def]
    client = PoliteClient(
        policy or FetchPolicy(),
        transport=make_transport(handler),
        clock=clock.now,
        sleep=clock.sleep,
        rand=lambda: 0.0,
    )
    async with client:
        return await adapter(client, now=lambda: NOW).fetch_detailed(FEED)


def body_of(name: str, **headers: str):  # type: ignore[no-untyped-def]
    return lambda request: httpx.Response(200, content=fixture(name), headers=headers)


async def test_raw_gzip_file_is_decompressed(clock: FakeClock) -> None:
    outcome = await fetch(body_of("rss_gzip.xml.gz", **{"Content-Type": "application/gzip"}), clock)
    assert outcome.status is OutcomeStatus.SUCCESS and len(outcome.items) == 3


async def test_gzip_bomb_file_is_capped_and_partial(clock: FakeClock) -> None:
    bomb = gzip.compress(b"<rss><channel>" + b"<!-- x -->" * 5_000_000)
    policy = replace(FetchPolicy(), max_body_bytes=4096)
    outcome = await fetch(lambda r: httpx.Response(200, content=bomb), clock, policy)
    assert outcome.status is OutcomeStatus.SUCCESS and outcome.partial and outcome.items == []


async def test_corrupt_gzip_is_a_parse_failure(clock: FakeClock) -> None:
    outcome = await fetch(lambda r: httpx.Response(200, content=b"\x1f\x8b\x08garbage"), clock)
    assert (
        outcome.status is OutcomeStatus.FAILED and outcome.failure_class is FailureClass.NOT_A_FEED
    )


async def test_empty_feed_is_success_not_failure(clock: FakeClock) -> None:
    outcome = await fetch(body_of("rss_empty.xml"), clock)
    assert outcome.status is OutcomeStatus.SUCCESS and outcome.items == []


async def test_bot_check_page_with_200_is_blocked(clock: FakeClock) -> None:
    outcome = await fetch(body_of("rss_bot_check_page.html"), clock)
    assert outcome.failure_class is FailureClass.BLOCKED and outcome.http_status == 200


async def test_html_error_page_is_not_a_feed(clock: FakeClock) -> None:
    outcome = await fetch(body_of("rss_html_error_page.html"), clock)
    assert outcome.failure_class is FailureClass.NOT_A_FEED and outcome.items == []


async def test_sitemap_index_fails_with_a_clear_message(clock: FakeClock) -> None:
    outcome = await fetch(body_of("sitemap_index.xml"), clock, adapter=SitemapFetcher)
    assert outcome.failure_class is FailureClass.NOT_A_FEED and "index" in (outcome.message or "")


async def test_large_feed_is_cut_at_the_cap_and_marked_partial(clock: FakeClock) -> None:
    policy = replace(FetchPolicy(), max_body_bytes=1500)
    outcome = await fetch(body_of("sitemap_news_basic.xml"), clock, policy, SitemapFetcher)
    assert outcome.status is OutcomeStatus.SUCCESS and outcome.partial
    assert 0 < len(outcome.items) < 20


async def test_redirect_reports_final_address_and_items_use_it_as_base(clock: FakeClock) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "news.example.test":
            return httpx.Response(
                301, headers={"Location": "https://moved.example.test/section/feed.xml"}
            )
        return httpx.Response(200, content=fixture("rss_relative_links.xml"))

    outcome = await fetch(handler, clock)
    assert outcome.final_url == "https://moved.example.test/section/feed.xml"
    assert outcome.items[0].root.url == "https://moved.example.test/a/1"
