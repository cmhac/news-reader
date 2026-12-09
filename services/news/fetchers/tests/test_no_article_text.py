"""SC-005: no fixture ever yields article text, and no request carries cookies or browser headers."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import httpx
import pytest
from fetch_helpers import FIXTURES, FakeClock, fixture, make_transport
from news_reader_news_fetchers.feed import parse_feed_bytes
from news_reader_news_fetchers.fetchers import FeedFetcher
from news_reader_news_fetchers.http import PoliteClient
from news_reader_news_fetchers.outcome import FeedToFetch
from news_reader_news_fetchers.policy import FetchPolicy
from news_reader_news_fetchers.sitemap import parse_sitemap_bytes
from news_reader_news_fetchers.xmlsafe import NotAFeed

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
XML_FIXTURES = sorted(p.name for p in FIXTURES.glob("*.xml"))


@pytest.mark.parametrize("name", XML_FIXTURES)
def test_no_item_carries_article_text(name: str) -> None:
    body = fixture(name)
    for parse in (parse_feed_bytes, parse_sitemap_bytes):
        try:
            result = parse(body, "https://news.example.test/f.xml", None, NOW)
        except NotAFeed:
            continue
        for item in result.items:
            data = item.root.model_dump()
            assert len(data["description"] or "") <= 1000
            assert "full article text" not in repr(data)
            assert "full story text" not in repr(data)
            # A short teaser may mention the marker only when the fixture put it in the summary field.
            if data["description"]:
                assert data["description"].count("ARTICLE BODY") <= 1 or name in {
                    "rss_huge_summary.xml",
                    "rss_with_content_encoded.xml",
                }


def test_long_summary_never_exceeds_the_limit_even_when_a_feed_stuffs_the_article_in() -> None:
    result = parse_feed_bytes(
        fixture("rss_huge_summary.xml"), "https://news.example.test/f.xml", None, NOW
    )
    description = result.items[0].root.description
    assert description is not None and len(description) <= 1000 and description.endswith("…")


async def test_requests_carry_no_cookies_and_no_browser_headers(clock: FakeClock) -> None:
    seen: list[httpx.Headers] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request.headers)
        return httpx.Response(
            200, content=fixture("rss_basic.xml"), headers={"Set-Cookie": "session=abc; Path=/"}
        )

    client = PoliteClient(
        FetchPolicy(), transport=make_transport(handler), clock=clock.now, sleep=clock.sleep
    )
    async with client:
        fetcher = FeedFetcher(client, now=lambda: NOW)
        for i in range(3):
            await fetcher.fetch_detailed(
                FeedToFetch(id=str(i), url=f"https://news.example.test/f{i}.xml", kind="rss")
            )
    assert len(seen) == 3
    for headers in seen:
        assert "mozilla" not in headers["user-agent"].lower()
        for name in ("cookie", "authorization", "referer", "origin"):
            assert name not in headers


def test_fixture_folder_is_documented() -> None:
    assert Path(FIXTURES / "README.md").read_text().startswith("# Fixtures")
