"""One model's run: labels, sections, story groups and newsletter matches."""

from datetime import timedelta

import pytest
from news_reader_topics.run import BACKFILL_DAYS, MAX_FAILURES, VECTOR_DAYS, label_model
from news_reader_topics.trends import TrendArticle, TrendWork
from news_reader_worker_core import StorageError
from topics_fakes import (
    ECONOMY,
    ELECTION,
    MARKETS,
    NOW,
    POLITICS,
    SPORT,
    FakeLabeller,
    FakeTopicStore,
    LimitedRest,
    LimitedStore,
    item,
    recent_row,
    unit,
)

LETTER = "".join(
    f"<h2>Story {n}</h2><p>{'word ' * 40} vec:{key}</p>" for n, key in ((1, "a"), (2, "z"))
)


async def run(store: FakeTopicStore, model: FakeLabeller | None = None, limit: int = 100):  # type: ignore[no-untyped-def]
    return await label_model(model or FakeLabeller(), store, limit=limit, now=lambda: NOW)


async def test_news_is_labelled_with_facets_and_vectors() -> None:
    store = FakeTopicStore([item(1, title="Bears win in London")])
    model = FakeLabeller([SPORT], second=[POLITICS, ELECTION])
    report = await run(store, model)
    assert store.asked == [("distilled", "distilled-v1", NOW - timedelta(days=BACKFILL_DAYS), 100)]
    [row] = store.labels
    assert row["status"] == "labelled" and row["owner_id"] is None
    assert row["main_path"] == [SPORT] and row["second_path"] == [POLITICS, ELECTION]
    assert row["facets"] == ["facet:sport-level:pro", "facet:region:europe"]
    assert row["model_version"] == "distilled-v1" and row["labelled_at"] == NOW.isoformat()
    assert [v["section_index"] for v in store.vectors] == [-1]
    assert store.pruned == [NOW - timedelta(days=VECTOR_DAYS)]
    assert report.render() == (
        "topics distilled: 1 labelled, 0 no topic, 0 failed, 0 sections, 0 story items, 0 newsletter matches, 0 trends"
    )


async def test_an_empty_path_is_no_topic_and_nothing_new_skips_grouping() -> None:
    store = FakeTopicStore([item(1)])
    report = await run(store, FakeLabeller([]))
    assert store.labels[0]["status"] == "no_topic" and report.no_topic == 1
    empty = FakeTopicStore()
    await run(empty)
    assert empty.recent_since == [] and empty.labels == []


async def test_a_failing_news_batch_is_counted_and_retried_later() -> None:
    store = FakeTopicStore([item(1, title="boom", failures=MAX_FAILURES)])
    report = await run(store)
    [row] = store.labels
    assert row["status"] == "failed" and row["failures"] == MAX_FAILURES
    assert report.failed == 1 and report.problems == ["news batch: RuntimeError"]


async def test_newsletters_are_split_rolled_up_and_saved_per_section() -> None:
    letter = item(2, "newsletter", owner="o1", title="Weekly")
    store = FakeTopicStore([letter], {"i2": LETTER})
    report = await run(store, FakeLabeller([ECONOMY, MARKETS]))
    [row] = store.labels
    assert row["owner_id"] == "o1" and row["main_path"] == [ECONOMY, MARKETS]
    sections = store.sections[("i2", "distilled")]
    assert [s["section_index"] for s in sections] == [0, 1]
    assert all(s["owner_id"] == "o1" and s["weight"] == 0.5 for s in sections)
    assert [v["section_index"] for v in store.vectors] == [0, 1]
    assert report.sections == 2


async def test_a_newsletter_without_sections_is_labelled_from_its_title() -> None:
    store = FakeTopicStore([item(3, "newsletter", owner="o1", title="Short note")])
    model = FakeLabeller()
    await run(store, model)
    assert model.calls[-1] == (["Short note"], "newsletter")
    assert store.sections[("i3", "distilled")][0]["anchor"] == "Short note"


async def test_a_failing_newsletter_is_counted_and_others_go_on() -> None:
    store = FakeTopicStore(
        [
            item(4, "newsletter", owner="o1", title="boom"),
            item(5, "newsletter", owner="o1", title="fine"),
        ]
    )
    report = await run(store)
    assert [r["status"] for r in store.labels] == ["failed", "labelled"]
    assert report.problems == ["newsletter: RuntimeError"]


async def test_news_groups_and_newsletter_sections_match_them() -> None:
    news = [item(6, title="vec:a story", source="o1"), item(7, title="vec:a story", source="o2")]
    letters = [
        item(8, "newsletter", owner="o1", title="L"),
        item(9, "newsletter", owner=None, title="M"),
    ]
    store = FakeTopicStore([*news, *letters], {"i8": LETTER, "i9": LETTER})
    report = await run(store)
    [group] = store.groups
    assert set(group.added) == {"i6", "i7"}
    assert report.groups_items == 2
    assert [(m.item_id, m.section_index) for m in store.matches] == [("i8", 0)]
    assert report.section_matches == 1
    assert len(store.recent_since) == 2


async def test_items_already_stored_as_recent_are_not_compared_with_themselves() -> None:
    store = FakeTopicStore([item(10, title="vec:a story")])
    store.vectors.append({"item_id": "i10", "section_index": -1, "vector": [0.5, 0.5, 0.5, 0.5]})
    await run(store)
    assert store.groups == []


def beyond_the_limit(group: str | None = None) -> LimitedRest:
    """1,200 unlike articles, then the one about story `a`, last in the list's order."""
    other = [-x for x in unit("a").tolist()]
    rows = [recent_row(f"id-{n:05}", other) for n in range(1200)]
    return LimitedRest([*rows, recent_row("id-99999", unit("a").tolist(), group)])


async def test_a_new_article_joins_a_match_past_the_row_limit() -> None:
    store = LimitedStore(beyond_the_limit("g1"), [item(20, title="vec:a story")])
    await run(store)
    [change] = store.groups
    assert change.group_id == "g1" and set(change.added) == {"i20"}


async def test_only_articles_that_could_match_are_read() -> None:
    letter = item(23, "newsletter", owner="o1", title="L", hours=70)
    store = FakeTopicStore([item(21), item(22, hours=100), letter], {"i23": LETTER})
    await run(store)
    assert store.recent_since == [
        NOW - timedelta(hours=100 + 48),  # articles
        NOW - timedelta(hours=70 + 48),  # newsletter sections
    ]


async def test_a_failed_read_leaves_new_articles_for_the_next_run() -> None:
    store = FakeTopicStore([item(24)])
    store.fail_on = {"recent_news"}
    with pytest.raises(StorageError):
        await run(store)
    assert store.labels == [] and store.vectors == [] and store.groups == []


async def test_a_newsletter_section_matches_a_group_past_the_row_limit() -> None:
    letter = item(25, "newsletter", owner="o1", title="L", hours=3)
    store = LimitedStore(beyond_the_limit("g1"), [letter], {"i25": LETTER})
    await run(store)
    assert [(m.group_id, m.item_id, m.owner_id) for m in store.matches] == [("g1", "i25", "o1")]
    assert store.recent_since == [NOW - timedelta(hours=3 + 48)]


def a_trend(is_open: bool) -> TrendWork:
    items = tuple(TrendArticle(f"i{n}", f"s{n}", (POLITICS,), POLITICS) for n in (1, 2))
    return TrendWork("t1", "Vote", NOW, is_open, items)


async def test_trends_are_matched_with_this_runs_vectors() -> None:
    store = FakeTopicStore(
        [item(1, title="vec:same one", source="s1"), item(2, title="vec:same two", source="s2")]
    )
    store.trends = [a_trend(True)]
    report = await run(store)
    [(rows, at)] = store.saved_trends
    assert rows[0]["matching"] == ["i1", "i2"]
    assert (rows[0]["topics"], at) == ([POLITICS], NOW)
    assert "1 trends" in report.render()


async def test_trends_with_nothing_new_are_left_alone_but_the_look_is_noted() -> None:
    store = FakeTopicStore()
    store.trends = [a_trend(False)]
    await run(store)
    assert store.saved_trends == [([], NOW)]
    assert store.recent_since == []
