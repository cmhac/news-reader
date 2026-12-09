import datetime as dt
from pathlib import Path

import pytest
from source_admin.seed import SeedError, dump_seed, load_seed, parse_seed

GOOD = """
version: 1
sources:
  - slug: nyt
    name: The New York Times
    homepage_url: https://www.nytimes.com/
    domain: nytimes.com
    paywalled: true
    feeds:
      - kind: sitemap
        url: https://www.nytimes.com/sitemaps/new/news.xml.gz
        verification: {status: verified, checked_on: 2026-12-07, evidence: third party}
      - kind: rss
        url: https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml
        poll_interval_seconds: 600
        verification: {status: unverified, evidence: not reachable from the cloud}
        notes: fallback
"""


def problems(text: str) -> list[str]:
    with pytest.raises(SeedError) as exc:
        parse_seed(text)
    return exc.value.problems


def test_valid_file_loads_with_defaults() -> None:
    seed = parse_seed(GOOD)
    f = seed.sources[0].feeds
    assert f[0].poll_interval_seconds == 300 and f[0].active is True
    assert f[0].verification.checked_on == dt.date(2026, 12, 7)
    assert f[1].poll_interval_seconds == 600


def test_dump_round_trips() -> None:
    seed = parse_seed(GOOD)
    assert parse_seed(dump_seed(seed)) == seed
    out = dump_seed(seed)
    assert out.startswith("#") and "active:" not in out and "poll_interval_seconds: 600" in out


def test_dump_writes_inactive_flags() -> None:
    text = GOOD.replace(
        "paywalled: true", "paywalled: true\n    active: false\n    notes: dead"
    ).replace("- kind: rss", "- kind: rss\n        active: false")
    out = dump_seed(parse_seed(text))
    assert out.count("active: false") == 2 and "notes: dead" in out


def test_yaml_error_and_wrong_shape() -> None:
    assert "not valid YAML" in problems("a: [")[0]
    assert problems("- 1")[0].startswith("seed")
    assert any("version" in p for p in problems("version: 2\nsources: []"))


def test_unknown_keys_rejected() -> None:
    assert any(
        "extra" in p.lower() or "not permitted" in p.lower()
        for p in problems(GOOD.replace("paywalled: true", "paywalled: true\n    bogus: 1"))
    )


def test_duplicate_slug_and_url() -> None:
    dup_slug = GOOD + GOOD.split("sources:\n")[1]
    assert any("duplicate slug" in p for p in problems(dup_slug))
    dup_url = GOOD.replace(
        "https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml",
        "https://www.nytimes.com/sitemaps/new/news.xml.gz",
    )
    assert any("duplicate feed URL" in p for p in problems(dup_url))


def test_contract_violations_all_reported() -> None:
    bad = (
        GOOD.replace("slug: nyt", "slug: NYT")
        .replace("https://www.nytimes.com/sitemaps/new/news.xml.gz", "ftp://x")
        .replace("poll_interval_seconds: 600", "poll_interval_seconds: 5")
    )
    found = problems(bad)
    assert len(found) >= 3
    assert any("slug" in p for p in found) and any("poll_interval_seconds" in p for p in found)


def test_api_kind_and_unknown_kind_rejected() -> None:
    assert any("not supported" in p for p in problems(GOOD.replace("kind: rss", "kind: api")))
    assert any("not supported" in p for p in problems(GOOD.replace("kind: rss", "kind: json")))


def test_verified_needs_date() -> None:
    assert any("checked_on" in p for p in problems(GOOD.replace(" checked_on: 2026-12-07,", "")))


def test_load_seed_file(tmp_path: Path) -> None:
    p = tmp_path / "s.yaml"
    p.write_text(GOOD)
    assert load_seed(p).sources[0].slug == "nyt"
    with pytest.raises(SeedError) as exc:
        load_seed(tmp_path / "missing.yaml")
    assert "cannot read" in exc.value.problems[0]
