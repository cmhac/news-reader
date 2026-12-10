"""Story links (research R4)."""

import pytest
from news_reader_news_bluesky.links import (
    SHORTENER_HOSTS,
    canonical,
    host_of,
    is_shortener,
    on_domain,
)


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        ("https://www.Example.com/Story/One/?utm_source=bsky#top", "https://example.com/Story/One"),
        ("http://example.com/a", "https://example.com/a"),
        ("https://example.com:443/a/", "https://example.com/a"),
        ("https://user:pw@example.com/a", "https://example.com/a"),
        ("https://example.com", "https://example.com/"),
        ("https://example.com/?x=1", "https://example.com/"),
        ("  https://sub.example.com./a//  ", "https://sub.example.com/a"),
    ],
)
def test_canonical_form(url: str, expected: str) -> None:
    assert canonical(url) == expected


@pytest.mark.parametrize(
    "url", ["mailto:a@example.com", "ftp://example.com/a", "example.com/a", "", "https:///a"]
)
def test_not_a_web_address(url: str) -> None:
    assert canonical(url) is None
    assert host_of(url) is None
    assert not is_shortener(url)
    assert not on_domain(url, "example.com")


def test_host_of_survives_a_broken_address() -> None:
    assert host_of("https://[broken/a") is None


@pytest.mark.parametrize(
    ("url", "domain", "expected"),
    [
        ("https://www.latimes.com/a", "latimes.com", True),
        ("https://high-school.latimes.com/a", "latimes.com", True),
        ("https://latimes.com/a", "www.LATimes.com.", True),
        ("https://notlatimes.com/a", "latimes.com", False),
        ("https://latimes.com.evil.test/a", "latimes.com", False),
        ("https://latimes.com/a", "", False),
    ],
)
def test_own_domain(url: str, domain: str, expected: bool) -> None:
    assert on_domain(url, domain) is expected


def test_shortener_list_is_the_reviewed_one() -> None:
    assert SHORTENER_HOSTS == {
        "bit.ly",
        "nyti.ms",
        "on.wsj.com",
        "bloom.bg",
        "wapo.st",
        "trib.al",
        "buff.ly",
        "theatln.tc",
        "visitlink.me",
        "mrf.lu",
        "chicagotrib.net",
    }


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        ("https://bit.ly/abc", True),
        ("https://BIT.LY:443/abc", True),
        ("https://newyorkermag.visitlink.me/abc", True),
        ("https://visitlink.me/abc", True),
        ("https://notvisitlink.me/abc", False),
        ("https://sub.bit.ly/abc", False),
        ("https://t.co/abc", False),
        ("https://www.wsj.com/abc", False),
    ],
)
def test_is_shortener(url: str, expected: bool) -> None:
    assert is_shortener(url) is expected
