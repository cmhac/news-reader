"""No fixture's content:encoded text reaches an item, and summaries stay within the limit (constitution VIII)."""

from __future__ import annotations

import pytest
from fetch_helpers import FIXTURES, NOW, fixture
from news_reader_news_fetchers import parse_feed_bytes, parse_sitemap_bytes
from news_reader_news_fetchers.xmlsafe import NotAFeed

NAMES = sorted(p.name for p in FIXTURES.iterdir() if p.suffix in {".xml", ".gz"})


@pytest.mark.parametrize("name", NAMES)
def test_no_item_holds_article_text(name: str) -> None:
    parse = parse_sitemap_bytes if "sitemap" in name else parse_feed_bytes
    try:
        result = parse(fixture(name), "https://news.example.test/feed.xml", None, NOW)
    except NotAFeed:
        return
    for item in result.items:
        dumped = item.root.model_dump_json()
        assert "must never be stored" not in dumped
        assert len(item.root.description or "") <= 1000
