import gzip
from datetime import UTC, datetime
from pathlib import Path

import pytest
from source_admin.parse import FeedParseError, gunzip, parse_feed, parse_time

FIX = Path(__file__).parent / "fixtures"


def load(name: str) -> bytes:
    return (FIX / name).read_bytes()


def test_rss_entries_and_time_zones() -> None:
    r = parse_feed(load("rss.xml"))
    assert r.kind == "rss" and r.total == 2
    assert [e.link for e in r.entries] == ["https://example.com/a", "https://example.com/b"]
    assert r.entries[1].published == datetime(2026, 12, 7, 13, 30, tzinfo=UTC)
    assert all(e.has_time for e in r.entries)


def test_rss_dc_date_and_bodies_discarded() -> None:
    r = parse_feed(load("rss-with-bodies.xml"))
    assert r.entries[0].published == datetime(2026, 12, 8, 10, 0, tzinfo=UTC)
    assert "ARTICLE" not in repr(r) and "article text" not in repr(r)


def test_rss_incomplete_entries_dropped() -> None:
    r = parse_feed(load("rss-missing-fields.xml"))
    assert r.total == 5 and len(r.entries) == 1


def test_atom_prefers_alternate_link_and_published() -> None:
    r = parse_feed(load("atom.xml"))
    assert r.kind == "atom" and r.total == 3 and len(r.entries) == 2
    assert r.entries[0].link == "https://example.com/atom1"
    assert r.entries[0].published == datetime(2026, 12, 8, 14, 0, tzinfo=UTC)
    assert r.entries[1].link == "https://example.com/atom2"


def test_news_sitemap_uses_publication_date_then_lastmod() -> None:
    r = parse_feed(load("news-sitemap.xml"))
    assert r.kind == "sitemap" and r.total == 3 and len(r.entries) == 2
    assert r.entries[1].published == datetime(2026, 12, 7, 10, 0, tzinfo=UTC)


def test_sitemap_date_only_has_no_time() -> None:
    r = parse_feed(load("sitemap-date-only.xml"))
    assert r.entries[0].has_time is False


def test_gzip_sitemap() -> None:
    r = parse_feed(gzip.compress(load("news-sitemap.xml")))
    assert r.kind == "sitemap"


def test_gunzip_errors() -> None:
    assert gunzip(b"plain", 10) == b"plain"
    with pytest.raises(FeedParseError, match="bad gzip"):
        gunzip(b"\x1f\x8bnot gzip", 100)
    with pytest.raises(FeedParseError, match="size limit"):
        gunzip(gzip.compress(b"x" * 1000), 10)


@pytest.mark.parametrize(
    ("name", "message"),
    [
        ("xml-bomb.xml", "unsafe XML"),
        ("not-a-feed.txt", "not valid XML"),
        ("other-xml.xml", "not an RSS"),
    ],
)
def test_unparseable(name: str, message: str) -> None:
    with pytest.raises(FeedParseError, match=message):
        parse_feed(load(name))


def test_parse_time_variants() -> None:
    assert parse_time(None) is None and parse_time("  ") is None and parse_time("soon") is None
    assert parse_time("2026-12-08T10:00:00") == (datetime(2026, 12, 8, 10, tzinfo=UTC), True)
    assert parse_time("2026-12-08") == (datetime(2026, 12, 8, tzinfo=UTC), False)
