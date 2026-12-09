from __future__ import annotations

import pytest
from news_reader_news_fetchers.links import normalise_link

BASE = "https://Example.test/feeds/news.xml"


@pytest.mark.parametrize(
    ("href", "expected"),
    [
        ("/story/1", "https://example.test/story/1"),
        ("story/2", "https://example.test/feeds/story/2"),
        ("//cdn.test/a", "https://cdn.test/a"),
        ("HTTPS://News.Test/A?id=3", "https://news.test/A?id=3"),
        ("https://news.test/a?utm_source=x&id=3&utm_medium=y", "https://news.test/a?id=3"),
        ("https://news.test/a?fbclid=1&gclid=2&mc_cid=3&mc_eid=4", "https://news.test/a"),
        ("https://news.test/a?ref=home&cmpid=1&smid=2&ocid=3&ref_src=tw", "https://news.test/a"),
        ("https://news.test/a?b=2&a=1", "https://news.test/a?b=2&a=1"),
        ("https://news.test/a#section", "https://news.test/a"),
        ("https://news.test:443/a", "https://news.test/a"),
        ("http://news.test:80/a", "http://news.test/a"),
        ("http://news.test:8080/a", "http://news.test:8080/a"),
        ("  https://news.test/a b  ", "https://news.test/a%20b"),
        ("https://news.test", "https://news.test/"),
    ],
)
def test_normalises(href: str, expected: str) -> None:
    assert normalise_link(href, BASE) == expected


@pytest.mark.parametrize(
    "href",
    [
        "javascript:alert(1)",
        "mailto:a@b.test",
        "data:text/html,x",
        "",
        "   ",
        "ftp://a.test/x",
        "https:///nohost",
    ],
)
def test_rejects(href: str) -> None:
    assert normalise_link(href, BASE) is None


def test_rejects_overlong() -> None:
    assert normalise_link("https://news.test/" + "a" * 2100, BASE) is None


def test_no_base_requires_absolute() -> None:
    assert normalise_link("/x", None) is None
    assert normalise_link("https://a.test/x", None) == "https://a.test/x"


def test_bad_url_is_rejected() -> None:
    assert normalise_link("http://[bad/x", BASE) is None


def test_ipv6_literal_keeps_brackets() -> None:
    assert normalise_link("http://[::1]:8080/x", BASE) == "http://[::1]:8080/x"
