import datetime as dt
from pathlib import Path

import pytest
from source_admin.catalogue import MemoryCatalogue
from source_admin.seed import (
    SEED_PATH,
    SeedError,
    apply_import,
    dump_seed,
    export_seed,
    load_seed,
    parse_seed,
    summarize,
    verify_seed,
)

from tests.fakes import FAN, TAMPA, WAPO, FakeDirectory

GOOD = f"""
version: 2
sources:
- slug: wapo
  name: The Washington Post
  homepage_url: https://www.washingtonpost.com/
  domain: washingtonpost.com
  paywalled: true
  notes: National.
  accounts:
  - handle: washingtonpost.com
    did: {WAPO}
    evidence: domain_handle
    checked_on: '2026-12-09'
- slug: tampa-bay
  name: Tampa Bay Times
  homepage_url: https://www.tampabay.com/
  domain: tampabay.com
  paywalled: true
  active: false
  accounts:
  - handle: tampabaytimes.bsky.social
    did: {TAMPA}
    evidence: bluesky_verified
    checked_on: '2026-12-09'
    active: false
    notes: No domain handle.
"""
TODAY = dt.date(2026, 12, 10)


def test_the_repo_seed_is_valid_small_and_checked() -> None:
    seed = load_seed(SEED_PATH)
    handles = sorted(a.handle for s in seed.sources for a in s.accounts)
    assert handles == [
        "chicagotribune.com",
        "latimes.com",
        "miamiherald.com",
        "tampabaytimes.bsky.social",
        "washingtonpost.com",
    ]
    for source in seed.sources:
        for account in source.accounts:
            assert account.evidence in ("domain_handle", "bluesky_verified")
            assert account.checked_on >= dt.date(2026, 12, 9)
            assert account.did.startswith("did:plc:")
    assert dump_seed(seed) == SEED_PATH.read_text(encoding="utf-8")  # export changes nothing


def test_every_problem_is_listed_before_anything_is_written() -> None:
    bad = (
        GOOD.replace("slug: tampa-bay", "slug: wapo")
        .replace(TAMPA, WAPO)
        .replace("handle: tampabaytimes.bsky.social", "handle: Washingtonpost.com")
        .replace("homepage_url: https://www.tampabay.com/", "homepage_url: nope")
    )
    with pytest.raises(SeedError) as failure:
        parse_seed(bad)
    text = "\n".join(failure.value.problems)
    assert "source 'wapo': duplicate slug" in text
    assert "homepage_url" in text
    assert "this account (DID) is listed twice" in text
    assert "account 'Washingtonpost.com': handle" in text
    twice = GOOD.replace("handle: tampabaytimes.bsky.social", "handle: washingtonpost.com")
    with pytest.raises(SeedError, match="this handle is listed twice"):
        parse_seed(twice)


@pytest.mark.parametrize(
    ("text", "words"),
    [
        ("version: 2\nsources: [", "not valid YAML"),
        ("version: 1\nsources: []", "version"),
        (GOOD.replace("evidence: domain_handle", "evidence: trust me"), "evidence"),
        (GOOD.replace("    checked_on: '2026-12-09'\n", "", 1), "checked_on"),
        (GOOD + "    feeds: []\n", "feeds"),
    ],
)
def test_invalid_files(text: str, words: str) -> None:
    with pytest.raises(SeedError, match=words):
        parse_seed(text)


def test_a_missing_file_is_a_seed_error(tmp_path: Path) -> None:
    with pytest.raises(SeedError, match="cannot read"):
        load_seed(tmp_path / "none.yaml")


def test_import_is_idempotent_and_never_touches_reading_health() -> None:
    cat, seed = MemoryCatalogue(), parse_seed(GOOD)
    plan = apply_import(seed, cat, dry_run=True)
    assert cat.list_sources() == []
    assert summarize(plan).splitlines() == [
        "add       source  wapo",
        "add       account wapo washingtonpost.com",
        "add       source  tampa-bay",
        "add       account tampa-bay tampabaytimes.bsky.social",
        "added 4, updated 0, unchanged 0",
    ]
    assert [c.action for c in apply_import(seed, cat)] == ["add"] * 4
    tampa = next(a for a in cat.list_accounts() if a.did == TAMPA)
    assert (tampa.active, tampa.checked_at) == (False, "2026-12-09T00:00:00Z")
    cat.set_reading_state(
        tampa.id or "", read_through="2026-12-09T21:00:00Z", consecutive_failures=3
    )
    assert summarize(apply_import(seed, cat)) == "added 0, updated 0, unchanged 4"

    changed = parse_seed(
        GOOD.replace("name: Tampa Bay Times", "name: The Tampa Bay Times").replace(
            "    active: false\n    notes: No domain handle.", "    notes: No domain handle."
        )
    )
    assert summarize(apply_import(changed, cat, dry_run=True)).splitlines()[:2] == [
        "update    source  tampa-bay",
        "update    account tampa-bay tampabaytimes.bsky.social",
    ]
    assert next(a for a in cat.list_accounts() if a.did == TAMPA).active is False  # dry run
    apply_import(changed, cat)
    tampa = next(a for a in cat.list_accounts() if a.did == TAMPA)
    assert (tampa.active, tampa.read_through, tampa.consecutive_failures) == (
        True,
        "2026-12-09T21:00:00Z",
        3,
    )
    source = cat.get_source("tampa-bay")
    assert source is not None
    assert source.name == "The Tampa Bay Times"


def test_import_never_deletes_and_follows_an_account_to_its_new_source() -> None:
    cat = MemoryCatalogue()
    apply_import(parse_seed(GOOD), cat)
    only_wapo = GOOD.split("- slug: tampa-bay")[0]
    apply_import(parse_seed(only_wapo), cat)
    assert len(cat.list_sources()) == 2
    assert len(cat.list_accounts()) == 2
    moved = only_wapo.replace("slug: wapo", "slug: wapo-main")
    plan = apply_import(parse_seed(moved), cat, dry_run=True)
    assert [(c.action, c.what) for c in plan] == [("add", "source"), ("update", "account")]
    apply_import(parse_seed(moved), cat)
    new = cat.get_source("wapo-main")
    assert new is not None
    assert next(a for a in cat.list_accounts() if a.did == WAPO).source_id == new.id


def test_export_then_import_changes_nothing_and_keeps_notes_and_order() -> None:
    cat, seed = MemoryCatalogue(), parse_seed(GOOD)
    apply_import(seed, cat)
    exported = export_seed(cat, seed)
    assert exported == seed
    assert dump_seed(exported) == dump_seed(seed)
    assert summarize(apply_import(exported, cat)) == "added 0, updated 0, unchanged 4"
    assert parse_seed(dump_seed(exported)) == seed

    from source_admin import ops

    from tests.fakes import FakeDirectory as Directory

    ops.account_add(cat, Directory(), "wapofans.bsky.social", "wapo", confirm=lambda _: True)
    cat.upsert_source(cat.list_sources()[0].model_copy(update={"slug": "empty", "id": None}))
    fresh = export_seed(cat)  # no earlier file: alphabetical, no notes, empty sources left out
    assert [s.slug for s in fresh.sources] == ["tampa-bay", "wapo"]
    assert fresh.sources[0].notes is None
    again = export_seed(cat, seed)
    assert [a.did for a in again.sources[0].accounts] == [WAPO, FAN]  # known first, then new
    assert again.sources[0].accounts[1].notes is None
    text = dump_seed(again)
    assert text.startswith("# Reviewed starting list")
    assert "active: false" in text
    assert "notes: No domain handle." in text


def test_verify_updates_what_passes_and_reports_what_does_not() -> None:
    seed, directory = parse_seed(GOOD), FakeDirectory()
    updated, results = verify_seed(seed, directory, TODAY)
    assert [(r.handle, r.ok, r.detail) for r in results] == [
        ("washingtonpost.com", True, "domain_handle"),
        ("tampabaytimes.bsky.social", True, "bluesky_verified"),
    ]
    assert all(a.checked_on == TODAY for s in updated.sources for a in s.accounts)
    assert seed.sources[0].accounts[0].checked_on == dt.date(2026, 12, 9)  # the input is kept

    directory.handles["washingtonpost.com"] = FAN
    del directory.handles["tampabaytimes.bsky.social"]
    updated, results = verify_seed(seed, directory, TODAY)
    assert [r.ok for r in results] == [False, False]
    assert "different account" in results[0].detail
    assert "does not resolve" in results[1].detail
    assert updated == seed
    directory.down = True
    assert verify_seed(seed, directory, TODAY)[1][0].detail == "could not ask Bluesky: timed out"
