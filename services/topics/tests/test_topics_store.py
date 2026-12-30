"""Every database call the topics worker makes, against a recording PostgREST transport."""

import json
from datetime import timedelta
from typing import Any

import httpx
import numpy as np
import pytest
from news_reader_topics.store import PostgrestTopicStore, WorkItem
from news_reader_topics.stories import GroupChange, SectionMatch
from news_reader_topics.trends import TrendArticle, TrendWork
from news_reader_worker_core import WorkerSettings
from topics_fakes import ENV, NOW, LimitedRest, recent_row


class Rest:
    def __init__(self, *answers: Any) -> None:
        self.answers = list(answers)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        answer = self.answers.pop(0) if self.answers else None
        return httpx.Response(200, json=answer) if answer is not None else httpx.Response(204)

    def seen(self, index: int = -1) -> tuple[str, str, Any]:
        request = self.requests[index]
        body = json.loads(request.content) if request.content else None
        return request.method, request.url.path, body

    def query(self, index: int = -1) -> dict[str, str]:
        return dict(self.requests[index].url.params)

    def prefer(self, index: int = -1) -> str | None:
        value: str | None = self.requests[index].headers.get("prefer")
        return value


def many(count: int) -> list[dict[str, Any]]:
    return [recent_row(f"id-{n:05}") for n in reversed(range(count))]


def ids(rows: list[dict[str, Any]]) -> list[str]:
    return sorted(r["item_id"] for r in rows)


def store(rest: Rest | LimitedRest) -> PostgrestTopicStore:
    return PostgrestTopicStore(WorkerSettings.from_env(ENV), httpx.MockTransport(rest))


async def test_the_queue_asks_for_the_model_and_reads_work_items() -> None:
    rest = Rest(
        [
            {
                "id": "i1",
                "platform": "news",
                "source_id": "s1",
                "feed_time": "2026-12-22T12:00:00Z",
                "title": "T",
                "description": "D",
            },
            {
                "id": "i2",
                "platform": "newsletter",
                "owner_id": "o1",
                "feed_time": "2026-12-22T11:00:00+00:00",
                "title": "L",
                "failures": 2,
            },
        ]
    )
    items = await store(rest).queue("heavy", "heavy-v1", NOW, 50)
    assert items == [
        WorkItem("i1", "news", None, "s1", NOW, "T", "D", 0),
        WorkItem("i2", "newsletter", "o1", None, NOW - timedelta(hours=1), "L", None, 2),
    ]
    assert items[0].text == "T. D" and items[1].text == "L"
    assert rest.seen() == (
        "POST",
        "/rest/v1/rpc/topic_work_queue",
        {"p_model": "heavy", "p_version": "heavy-v1", "p_since": NOW.isoformat(), "p_limit": 50},
    )
    assert await store(Rest()).queue("heavy", "v", NOW, 1) == []


async def test_bodies_are_read_only_when_asked_for() -> None:
    rest = Rest([{"item_id": "i1", "html": "<p>x</p>"}, {"item_id": "i2", "html": None}])
    assert await store(rest).bodies(["i1", "i2"]) == {"i1": "<p>x</p>", "i2": ""}
    assert rest.query()["item_id"] == "in.(i1,i2)"
    empty = Rest()
    assert await store(empty).bodies([]) == {} and empty.requests == []
    assert await store(Rest()).bodies(["i9"]) == {}


async def test_labels_sections_and_vectors_are_upserted() -> None:
    rest = Rest()
    s = store(rest)
    await s.save_labels([{"item_id": "i1"}])
    assert rest.seen()[:2] == ("POST", "/rest/v1/item_topics")
    assert rest.query() == {"on_conflict": "item_id,model"}
    assert rest.prefer() == "resolution=merge-duplicates,return=minimal"
    await s.save_vectors([{"item_id": "i1"}])
    assert rest.seen()[1] == "/rest/v1/topic_vectors"
    await s.save_sections("i1", "heavy", [{"section_index": 0}])
    assert rest.seen(-2)[:2] == ("DELETE", "/rest/v1/item_section_topics")
    assert rest.query(-2) == {"item_id": "eq.i1", "model": "eq.heavy"}
    assert rest.seen() == ("POST", "/rest/v1/item_section_topics", [{"section_index": 0}])
    count = len(rest.requests)
    await s.save_labels([])
    await s.save_vectors([])
    await s.save_sections("i2", "heavy", [])
    await s.save_section_matches([])
    assert len(rest.requests) == count + 1  # only the section delete


async def test_recent_news_reads_vectors_groups_and_first_times() -> None:
    rest = Rest(
        [
            {
                "item_id": "a",
                "source_id": "s1",
                "feed_time": "2026-12-22T12:00:00Z",
                "vector": [1, 0],
                "group_id": "g1",
                "group_first_time": "2026-12-22T10:00:00Z",
            },
            {
                "item_id": "b",
                "source_id": None,
                "feed_time": "2026-12-22T12:00:00Z",
                "vector": [0, 1],
                "group_id": None,
            },
        ]
    )
    items, first = await store(rest).recent_news("distilled", NOW)
    assert [(i.item_id, i.outlet, i.group_id) for i in items] == [
        ("a", "s1", "g1"),
        ("b", None, None),
    ]
    assert np.allclose(items[0].vector, [1, 0])
    assert first == {"g1": NOW - timedelta(hours=2)}
    assert rest.seen(0) == (
        "POST",
        "/rest/v1/rpc/topic_recent_news",
        {"p_model": "distilled", "p_since": NOW.isoformat()},
    )
    assert await store(Rest()).recent_news("distilled", NOW) == ([], {})


@pytest.mark.parametrize(("count", "max_rows"), [(2500, 1000), (1000, 1000), (700, 300)])
async def test_recent_news_reads_past_the_row_limit(count: int, max_rows: int) -> None:
    rest = LimitedRest(many(count), max_rows)
    items, _ = await store(rest).recent_news("distilled", NOW)
    assert [i.item_id for i in items] == ids(many(count))


async def test_an_article_added_during_the_read_moves_no_other() -> None:
    rest = LimitedRest(many(1500))
    rest.arrives = recent_row("id-00000-new")  # sorts into the page already read
    items, _ = await store(rest).recent_news("distilled", NOW)
    assert [i.item_id for i in items] == ids(many(1500))


async def test_a_failed_page_returns_nothing() -> None:
    rest = LimitedRest(many(1500))
    rest.fail_on = 2
    with pytest.raises(Exception, match="400"):
        await store(rest).recent_news("distilled", NOW)
    assert len(rest.requests) == 2


async def test_groups_are_created_or_moved_and_items_added() -> None:
    rest = Rest([{"id": "g-new"}])
    changes = [
        GroupChange("new:1", NOW, {"a": 0.95, "b": 0.93456}),
        GroupChange("g-old", NOW - timedelta(hours=1), {"c": 0.91}),
    ]
    assert await store(rest).save_groups("distilled", "distilled-v1", changes) == 3
    assert rest.seen(0) == (
        "POST",
        "/rest/v1/story_groups",
        {"model": "distilled", "model_version": "distilled-v1", "first_time": NOW.isoformat()},
    )
    assert rest.seen(1) == (
        "POST",
        "/rest/v1/story_group_items",
        [
            {"group_id": "g-new", "item_id": "a", "model": "distilled", "similarity": 0.95},
            {"group_id": "g-new", "item_id": "b", "model": "distilled", "similarity": 0.9346},
        ],
    )
    assert rest.prefer(1) == "resolution=ignore-duplicates,return=minimal"
    assert rest.seen(2) == (
        "PATCH",
        "/rest/v1/story_groups",
        {"first_time": (NOW - timedelta(hours=1)).isoformat()},
    )
    assert rest.query(2) == {"id": "eq.g-old"}
    assert rest.seen(3)[2] == [
        {"group_id": "g-old", "item_id": "c", "model": "distilled", "similarity": 0.91}
    ]


async def test_section_matches_and_pruning() -> None:
    rest = Rest()
    s = store(rest)
    await s.save_section_matches([SectionMatch("g1", "l1", 2, "o1", 0.912345)])
    assert rest.seen() == (
        "POST",
        "/rest/v1/story_group_sections",
        [
            {
                "group_id": "g1",
                "item_id": "l1",
                "section_index": 2,
                "owner_id": "o1",
                "similarity": 0.9123,
            }
        ],
    )
    await s.prune_vectors(NOW)
    assert rest.seen()[:2] == ("DELETE", "/rest/v1/topic_vectors")
    assert rest.query() == {"created_at": f"lt.{NOW.isoformat()}"}


async def test_corrections_are_read_without_readers_oldest_first_news_only() -> None:
    rest = Rest([{"item_id": "i1", "picked_code": None, "items": {"platform": "news"}}])
    rows = await store(rest).corrections(NOW)
    assert rows == [{"item_id": "i1", "picked_code": None}]
    assert rest.seen()[:2] == ("GET", "/rest/v1/topic_corrections")
    query = rest.query()
    assert "owner_id" not in query["select"]
    assert query["created_at"] == f"gte.{NOW.isoformat()}"
    assert query["order"] == "created_at.asc"
    # Newsletter fixes never feed shared training (Gmail user data policy).
    assert query["items.platform"] == "eq.news" and "items!inner(platform)" in query["select"]
    assert await store(Rest()).corrections(NOW) == []


async def test_trends_are_read_and_saved() -> None:
    item = {"item_id": "i1", "source_id": "s1", "codes": ["04000000"], "main": None}
    row = {"trend_id": "t1", "name": "Storm", "named_at": NOW.isoformat(), "open": True}
    rest = Rest([{**row, "items": [item]}])
    assert await store(rest).trend_work("distilled") == [
        TrendWork("t1", "Storm", NOW, True, (TrendArticle("i1", "s1", ("04000000",), None),))
    ]
    assert rest.seen() == ("POST", "/rest/v1/rpc/trend_match_work", {"p_model": "distilled"})
    rest = Rest()
    await store(rest).save_trends([{"trend_id": "t1"}], NOW)
    assert rest.seen() == (
        "POST",
        "/rest/v1/rpc/save_trend_matches",
        {"p_rows": [{"trend_id": "t1"}], "p_at": NOW.isoformat()},
    )


async def test_the_vectors_of_articles_are_read_in_parts() -> None:
    rest = Rest([{"item_id": "i0", "vector": [1, 0]}], None)
    found = await store(rest).news_vectors("distilled", [f"i{n}" for n in range(101)])
    assert found["i0"].tolist() == [1, 0]
    assert rest.query(0)["item_id"].startswith("in.(i0,i1,")
    assert rest.query(1) == {
        "select": "item_id,vector",
        "model": "eq.distilled",
        "section_index": "eq.-1",
        "item_id": "in.(i100)",
    }
