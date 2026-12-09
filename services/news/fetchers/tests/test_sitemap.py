from __future__ import annotations

from datetime import UTC, datetime

import pytest
from fetch_helpers import fixture
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_news_fetchers.errors import FailureClass
from news_reader_news_fetchers.sitemap import parse_sitemap_bytes
from news_reader_news_fetchers.xmlsafe import NotAFeed

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
BASE = "https://news.example.test/sitemap-news.xml"


def parse(name: str):  # type: ignore[no-untyped-def]
    return parse_sitemap_bytes(fixture(name), BASE, None, NOW)


def test_twenty_entries_become_twenty_valid_items() -> None:
    result = parse("sitemap_news_basic.xml")
    assert len(result.items) == 20 and result.skipped == 0
    for item in result.items:
        assert RawItem.model_validate(item.model_dump())
    first = result.items[0].root
    assert first.url == "https://news.example.test/2026/12/08/story-1/"
    assert first.external_id == first.url
    assert first.title == "Story 1: Council & mayor agree budget"
    assert first.published_at == "2026-12-08T01:15:00Z"
    assert first.description is None and first.image_url is None
    assert result.items[1].root.image_url == "https://img.example.test/2.jpg"


def test_lastmod_only_when_publication_date_missing() -> None:
    result = parse("sitemap_lastmod_fallback.xml")
    assert [i.root.url for i in result.items] == ["https://news.example.test/a"]
    assert result.items[0].root.published_at == "2026-12-08T09:00:00Z"
    assert result.skipped == 3


def test_sitemap_index_is_not_supported() -> None:
    with pytest.raises(NotAFeed) as info:
        parse("sitemap_index.xml")
    assert info.value.failure_class is FailureClass.NOT_A_FEED
    assert "index" in info.value.detail


def test_rss_is_not_a_sitemap() -> None:
    with pytest.raises(NotAFeed):
        parse("rss_basic.xml")


def test_duplicate_urls_collapse() -> None:
    body = (
        b'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        b'xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">'
        b"<url><loc>https://n.test/a?utm_source=x</loc><news:news><news:title>A</news:title></news:news></url>"
        b"<url><loc>https://n.test/a</loc><news:news><news:title>A2</news:title></news:news></url></urlset>"
    )
    result = parse_sitemap_bytes(body, BASE, None, NOW)
    assert [i.root.title for i in result.items] == ["A"]


def test_truncated_sitemap_drops_the_cut_entry() -> None:
    body = fixture("sitemap_news_basic.xml")[:-400]
    result = parse_sitemap_bytes(body, BASE, None, NOW)
    assert result.partial and 0 < len(result.items) < 20


def test_nbc_outlet_sample() -> None:
    result = parse("outlet_nbc_news_sitemap.xml")
    item = result.items[0].root
    assert item.published_at == "2026-12-08T23:05:00Z"
    assert item.image_url == "https://media-cldnry.nbc.test/h.jpg"
