"""Story links (research R4)."""

import re
from pathlib import Path
from typing import Any

import pytest
from bsky_fakes import load
from news_reader_news_bluesky.links import (
    GENERAL_HOSTS,
    SHORTENER_HOSTS,
    canonical,
    host_of,
    is_shortener,
    looks_short,
    on_domain,
    service_of,
    site_of,
    storable,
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


# Spec 123: which unknown addresses may be asked where they lead.

UNKNOWN = load("unknown_services.json")


@pytest.mark.parametrize("service", UNKNOWN, ids=lambda s: s["domain"])
def test_every_missing_service_looks_like_a_short_link(service: dict[str, Any]) -> None:
    link = service["chain"][0][0]
    assert looks_short(link)
    assert not is_shortener(link)
    assert is_shortener(link, {service_of(link) or ""})


def test_no_ordinary_site_in_the_sample_would_be_asked() -> None:
    links = load("other_site_links.json")
    assert len(links) > 30
    domains = {domain for domain, _ in links}
    asked = [
        link
        for _, link in links
        if looks_short(link) and not any(on_domain(link, d) for d in domains)
    ]
    assert asked == []


@pytest.mark.parametrize(
    "link",
    [
        "https://example.org/",
        "https://example.org",
        "https://example.org/a/b",
        "https://example.org/about/",
        "https://example.org/sixteen-letters-",
        "https://example.org/ab?c=1",
        "https://example.org/ab?",
        "https://example.org/ab#c",
        "https://example.org/a b",
        "https://example.org:8080/ab",
        "https://example.org:port/ab",
        "https://user@example.org/ab",
        "https://localhost/ab",
        "https://127.0.0.1/ab",
        "https://2130706433/ab",
        "https://0x7f.0.0.1/ab",
        "https://[::1]/ab",
        "https://[::1/ab",
        "https://under_score.example.org/ab",
        "ftp://example.org/ab",
        "https://" + "a" * 250 + ".org/ab",
        "not a link",
    ],
)
def test_other_addresses_never_look_short(link: str) -> None:
    assert not looks_short(link)


def test_a_shared_parent_is_one_service() -> None:
    assert service_of("https://newyorkermag.visitlink.me/MxDkff") == "visitlink.me"
    assert service_of("https://www.sho.test/a") == "sho.test"
    assert service_of("nothing") is None
    assert site_of("https://www.Sho.test/a") == "sho.test"
    assert site_of("nothing") is None


def test_the_database_accepts_an_address_or_it_is_left_out() -> None:
    assert storable("https://example.org/a")
    assert not storable("https://example.org/a b")
    assert not storable("https://example.org/" + "a" * 2000)


def test_the_starting_set_matches_the_migration() -> None:
    root = Path(__file__).parents[4]
    sql = (root / "supabase/migrations/20261227160000_learn_short_links.sql").read_text()
    seeded = dict(re.findall(r"\('((?:[a-z]+\.)+[a-z]+)', '(own|general)'\)", sql))
    assert set(seeded) == SHORTENER_HOSTS
    assert {h for h, kind in seeded.items() if kind == "general"} == SHORTENER_HOSTS & GENERAL_HOSTS
