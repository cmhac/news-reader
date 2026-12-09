from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import pytest
from fetch_helpers import fixture
from news_reader_news_fetchers.errors import FailureClass
from news_reader_news_fetchers.feed import parse_feed_bytes
from news_reader_news_fetchers.parsed import ParseResult
from news_reader_news_fetchers.xmlsafe import NotAFeed

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
BASE = "https://news.example.test/feed.xml"


def parse(name: str, base: str = BASE):  # type: ignore[no-untyped-def]
    return parse_feed_bytes(fixture(name), base, None, NOW)


def fields(result: ParseResult) -> list[dict[str, Any]]:
    return [item.root.model_dump() for item in result.items]


def test_rss_basic() -> None:
    result = parse("rss_basic.xml")
    items = fields(result)
    assert [i["title"] for i in items] == ["Budget passes", "Storm warning", "No date here"]
    first = items[0]
    assert first["url"] == "https://news.example.test/budget?id=7"
    assert first["external_id"] == first["url"]
    assert first["description"] == "The council passed the budget & adjourned."
    assert first["published_at"] == "2026-12-08T10:30:00Z"
    assert first["platform"] == "news" and first["image_url"] is None
    storm = items[1]
    assert storm["url"] == "https://news.example.test/storm"
    assert storm["description"] == "Heavy rain expected."
    assert storm["published_at"] == "2026-12-08T14:00:00Z"
    assert storm["image_url"] == "https://img.example.test/storm.jpg"
    assert items[2]["published_at"] is None
    assert (result.skipped, result.partial) == (0, False)


def test_atom_basic() -> None:
    items = fields(parse("atom_basic.xml"))
    assert len(items) == 2
    one, two = items
    assert one["url"] == "https://news.example.test/atom/one"
    assert one["title"] == "Atom <b>story</b> one"
    assert one["description"] == "An Atom summary."
    assert one["published_at"] == "2026-12-08T08:00:00Z"
    assert one["image_url"] == "https://img.example.test/a1.jpg"
    assert two["published_at"] == "2026-12-07T07:00:00Z"
    assert two["description"] is None


def test_rdf_and_old_rss() -> None:
    rdf = fields(parse("rss_rdf_10.xml"))
    assert rdf[0]["url"] == "https://news.example.test/rdf1"
    assert rdf[0]["published_at"] == "2026-12-08T06:00:00Z"
    old = fields(parse("rss_091.xml"))
    assert old[0]["title"] == "Old style" and old[0]["description"] == "Old summary"


def test_media_variants_and_link_fallbacks() -> None:
    items = {i["title"]: i for i in fields(parse("rss_media_variants.xml"))}
    assert items["Media content"]["url"] == "https://news.example.test/orig/1"
    assert items["Media content"]["image_url"] == "https://img.example.test/m1.jpg"
    assert items["Enclosure"]["image_url"] == "https://img.example.test/e.jpg"
    assert items["Audio enclosure"]["image_url"] is None
    assert items["Guid link"]["url"] == "https://news.example.test/guid-only"
    assert "Bad guid" not in items


def test_never_uses_article_body_fields() -> None:
    for name in ("rss_with_content_encoded.xml", "atom_basic.xml", "rss_huge_summary.xml"):
        for item in fields(parse(name)):
            text = item["description"] or ""
            assert "full article text" not in text
            assert len(text) <= 1000
    long = fields(parse("rss_with_content_encoded.xml"))
    assert long[0]["description"] == "Short teaser sentence."
    assert long[1]["description"].endswith("…")


def test_identity_is_stable_between_reads() -> None:
    first = [i["external_id"] for i in fields(parse("rss_basic.xml"))]
    second = [i["external_id"] for i in fields(parse("rss_basic.xml"))]
    assert first == second and len(set(first)) == len(first)


def test_duplicates_collapse() -> None:
    items = fields(parse("rss_duplicates.xml"))
    assert [i["url"] for i in items] == [
        "https://news.example.test/dup?id=1",
        "https://news.example.test/dup?id=2",
    ]
    assert items[0]["title"] == "Same article"


def test_relative_links_resolve_against_feed_address() -> None:
    urls = [i["url"] for i in fields(parse("rss_relative_links.xml"))]
    assert urls == [
        "https://news.example.test/a/1",
        "https://news.example.test/b/2",
        "https://cdn.example.test/c/3",
    ]


def test_missing_dates_are_none_and_far_future_dropped() -> None:
    by_title = {i["title"]: i for i in fields(parse("rss_missing_dates.xml"))}
    assert by_title["No date"]["published_at"] is None
    assert by_title["Bad date"]["published_at"] is None
    assert by_title["Far future"]["published_at"] is None
    assert by_title["Clock skew"]["published_at"] == "2026-12-09T12:30:00Z"


def test_bad_entries_are_skipped_and_counted() -> None:
    result = parse("rss_non_http_links.xml")
    assert [i["url"] for i in fields(result)] == ["https://news.example.test/good"]
    assert result.skipped == 5


def test_truncated_document_returns_complete_entries_only() -> None:
    result = parse("rss_truncated.xml")
    assert [i["title"] for i in fields(result)] == ["One", "Two"]
    assert result.partial and result.skipped == 1


def test_wrong_encoding_is_decoded() -> None:
    item = fields(parse("rss_wrong_encoding.xml"))[0]
    assert item["title"] == "Café “quoted” — dash"
    assert item["description"] == "Naïve résumé"


def test_xxe_is_not_expanded() -> None:
    result = parse("rss_xxe.xml")
    text = repr(fields(result))
    assert "root:" not in text and "/bin/" not in text


def test_empty_feed_is_success_with_zero_items() -> None:
    result = parse("rss_empty.xml")
    assert result.items == [] and not result.partial


def test_not_feed_documents() -> None:
    with pytest.raises(NotAFeed) as html:
        parse("rss_html_error_page.html")
    assert html.value.failure_class is FailureClass.NOT_A_FEED
    with pytest.raises(NotAFeed) as bot:
        parse("rss_bot_check_page.html")
    assert bot.value.failure_class is FailureClass.BLOCKED
    with pytest.raises(NotAFeed) as other:
        parse("sitemap_news_basic.xml")
    assert other.value.failure_class is FailureClass.NOT_A_FEED


def test_outlet_samples() -> None:
    wapo = fields(
        parse("outlet_washington_post_rss.xml", "https://feeds.washingtonpost.com/rss/politics")
    )
    assert len(wapo) == 2 and wapo[0]["published_at"] == "2026-12-08T22:10:00Z"
    nyt = fields(parse("outlet_nyt_rss.xml"))[0]
    assert nyt["url"] == "https://www.nytimes.com/2026/12/08/business/markets-slide.html"
    assert nyt["image_url"] == "https://static01.nyt.test/images/markets.jpg"
    wsj = fields(parse("outlet_wsj_rss.xml"))[0]
    assert wsj["published_at"] == "2026-12-08T18:30:00Z"
    atlantic = fields(parse("outlet_atlantic_rss.xml"))[0]
    assert atlantic["description"] == "Local democracy is having a moment."
    assert atlantic["published_at"] == "2026-12-08T19:00:00Z"
    npr = fields(parse("outlet_npr_rss.xml"))[0]
    assert (
        npr["url"]
        == [
            "https://www.npr.org/2026/12/08/nx-s1-0001/winter-storm",
            "utm_medium=RSS&utm_campaign=news",
        ][0]
    )
    assert "ARTICLE BODY" not in repr(npr)


def test_atom_entry_with_only_a_self_link_is_skipped() -> None:
    body = (
        b'<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>T</title>'
        b'<link rel="self" href="https://news.example.test/api/1"/></entry></feed>'
    )
    result = parse_feed_bytes(body, BASE, None, NOW)
    assert result.items == [] and result.skipped == 1
