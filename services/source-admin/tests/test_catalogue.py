import pytest
from news_reader_contracts.generated.feed_kind_schema import FeedKind
from news_reader_contracts.generated.feed_schema import Feed
from news_reader_contracts.generated.source_schema import Source
from source_admin.catalogue import CatalogueError, MemoryCatalogue


def src(slug: str = "nyt", name: str = "NYT") -> Source:
    return Source(
        slug=slug, name=name, homepage_url="https://nyt.com/", domain="nyt.com", paywalled=True
    )


def feed(source_id: str, url: str = "https://nyt.com/f.xml", **kw: object) -> Feed:
    return Feed(source_id=source_id, kind=FeedKind.rss, url=url, **kw)  # type: ignore[arg-type]


def test_upsert_source_inserts_then_updates_by_slug() -> None:
    cat = MemoryCatalogue()
    first = cat.upsert_source(src())
    assert first.id and first.created_at
    second = cat.upsert_source(src(name="The Times"))
    assert second.id == first.id and second.name == "The Times"
    assert [s.slug for s in cat.list_sources()] == ["nyt"]
    assert cat.get_source("nyt") == second
    assert cat.get_source("nope") is None


def test_list_sources_sorted_by_slug() -> None:
    cat = MemoryCatalogue()
    cat.upsert_source(src("b"))
    cat.upsert_source(src("a"))
    assert [s.slug for s in cat.list_sources()] == ["a", "b"]


def test_upsert_feed_keeps_poll_state() -> None:
    cat = MemoryCatalogue()
    sid = cat.upsert_source(src()).id or ""
    created = cat.upsert_feed(feed(sid))
    cat.set_poll_state(
        created.id or "", consecutive_failures=3, last_success_at="2026-12-01T00:00:00Z"
    )
    updated = cat.upsert_feed(feed(sid, active=False, poll_interval_seconds=600))
    assert updated.id == created.id
    assert updated.active is False and updated.poll_interval_seconds == 600
    assert updated.consecutive_failures == 3
    assert updated.last_success_at == "2026-12-01T00:00:00Z"
    assert len(cat.list_feeds(sid)) == 1


def test_upsert_feed_requires_known_source() -> None:
    with pytest.raises(CatalogueError):
        MemoryCatalogue().upsert_feed(feed("00000000-0000-0000-0000-000000000000"))


def test_delete_feed_and_unknown() -> None:
    cat = MemoryCatalogue()
    sid = cat.upsert_source(src()).id or ""
    fid = cat.upsert_feed(feed(sid)).id or ""
    cat.delete_feed(fid)
    assert cat.list_feeds(sid) == []
    with pytest.raises(CatalogueError):
        cat.delete_feed(fid)


def test_delete_source_cascades_and_counts_items() -> None:
    cat = MemoryCatalogue()
    sid = cat.upsert_source(src()).id or ""
    cat.upsert_feed(feed(sid))
    cat.items[sid] = 7
    assert cat.count_items(sid) == 7
    cat.delete_source(sid)
    assert cat.list_sources() == [] and cat.list_feeds(sid) == [] and cat.count_items(sid) == 0
    with pytest.raises(CatalogueError):
        cat.delete_source(sid)


def test_set_poll_state_unknown_feed() -> None:
    with pytest.raises(CatalogueError):
        MemoryCatalogue().set_poll_state("x", consecutive_failures=1)
