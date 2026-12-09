from news_reader_contracts.generated.feed_kind_schema import FeedKind
from source_admin.catalogue import MemoryCatalogue
from source_admin.seed import (
    apply_import,
    dump_seed,
    export_seed,
    parse_seed,
    summarize,
)

from tests.test_seed import GOOD


def counts(changes: list) -> dict[str, int]:  # type: ignore[type-arg]
    out: dict[str, int] = {}
    for c in changes:
        out[c.action] = out.get(c.action, 0) + 1
    return out


def test_import_into_empty_then_again_is_noop() -> None:
    cat, seed = MemoryCatalogue(), parse_seed(GOOD)
    first = apply_import(seed, cat)
    assert counts(first) == {"add": 3}
    assert len(cat.list_sources()) == 1
    assert len(cat.list_feeds(cat.list_sources()[0].id or "")) == 2
    second = apply_import(seed, cat)
    assert counts(second) == {"unchanged": 3}
    assert summarize(second).endswith("added 0, updated 0, unchanged 3")


def test_dry_run_writes_nothing() -> None:
    cat = MemoryCatalogue()
    changes = apply_import(parse_seed(GOOD), cat, dry_run=True)
    assert counts(changes) == {"add": 3} and cat.list_sources() == []


def test_dry_run_on_existing_catalogue_reports_updates_only() -> None:
    cat, seed = MemoryCatalogue(), parse_seed(GOOD)
    apply_import(seed, cat)
    renamed = parse_seed(
        GOOD.replace("The New York Times", "NYT Co").replace(
            "poll_interval_seconds: 600", "poll_interval_seconds: 900"
        )
    )
    changes = apply_import(renamed, cat, dry_run=True)
    assert counts(changes) == {"update": 2, "unchanged": 1}
    assert cat.list_sources()[0].name == "The New York Times"
    apply_import(renamed, cat)
    assert cat.list_sources()[0].name == "NYT Co"


def test_poll_state_and_other_rows_untouched() -> None:
    cat, seed = MemoryCatalogue(), parse_seed(GOOD)
    apply_import(seed, cat)
    sid = cat.list_sources()[0].id or ""
    feed = cat.list_feeds(sid)[0]
    cat.set_poll_state(feed.id or "", consecutive_failures=4)
    other = parse_seed(GOOD.replace("slug: nyt", "slug: other"))
    apply_import(other, cat)
    apply_import(seed, cat)
    assert {s.slug for s in cat.list_sources()} == {"nyt", "other"}
    assert cat.list_feeds(sid)[0].consecutive_failures == 4


def test_inactive_entries_imported_inactive() -> None:
    cat = MemoryCatalogue()
    apply_import(parse_seed(GOOD.replace("- kind: rss", "- kind: rss\n        active: false")), cat)
    feeds = cat.list_feeds(cat.list_sources()[0].id or "")
    assert [f.active for f in feeds if f.kind == FeedKind.rss] == [False]


def test_export_round_trip_is_noop_and_keeps_metadata() -> None:
    cat, seed = MemoryCatalogue(), parse_seed(GOOD)
    apply_import(seed, cat)
    exported = export_seed(cat, seed)
    assert exported == seed
    assert dump_seed(exported) == dump_seed(seed)
    assert counts(apply_import(exported, cat)) == {"unchanged": 3}


def test_export_without_existing_file_marks_unverified_and_orders_sitemap_first() -> None:
    cat = MemoryCatalogue()
    apply_import(parse_seed(GOOD), cat)
    b = parse_seed(GOOD.replace("slug: nyt", "slug: aaa"))
    apply_import(b, cat)
    out = export_seed(cat)
    assert [s.slug for s in out.sources] == ["aaa", "nyt"]
    assert [f.kind for f in out.sources[0].feeds] == ["sitemap", "rss"]
    assert all(f.verification.status == "unverified" for f in out.sources[0].feeds)
    assert out.sources[0].feeds[1].poll_interval_seconds == 600
