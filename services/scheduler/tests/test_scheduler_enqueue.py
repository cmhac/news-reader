from __future__ import annotations

import httpx
import pytest
from news_reader_contracts.generated.item_schema import Item
from news_reader_scheduler.enqueue import Enqueuer, needs_enrichment
from news_reader_scheduler.rest import Rest, RestError
from news_reader_worker_core import ClaimedTarget, FetchTarget
from scheduler_helpers import FEED_A, ITEM_1, ITEM_2, SRC_A, Server, settings

CLAIMED = ClaimedTarget(FetchTarget(FEED_A, "https://x.test/feed", "rss"), "feeds", SRC_A, 300, 0)


def item(path: str, *, description: str | None = None, image: str | None = None) -> Item:
    url = f"https://News.Example.test/{path}"
    return Item.model_validate(
        {
            "platform": "news",
            "external_id": url,
            "url": url,
            "title": "T",
            "description": description,
            "image_url": image,
            "first_seen_at": "2026-12-09T12:00:00Z",
            "feed_time": "2026-12-09T12:00:00Z",
            "source_id": SRC_A,
        }
    )


def make(dry_run: bool = False) -> tuple[Enqueuer, Server]:
    server = Server()
    return Enqueuer(Rest(settings(), server.transport()), dry_run=dry_run), server


def test_needs_enrichment_follows_the_fetchers_rule() -> None:
    complete = item("a", description="d", image="https://img.test/i.jpg")
    assert needs_enrichment(complete) is None
    request = needs_enrichment(item("a", description="d"))
    assert request is not None and request.domain == "news.example.test"
    assert needs_enrichment(item("a", image="https://img.test/i.jpg")) is not None


async def test_hook_queues_one_row_per_incomplete_item_and_skips_complete_ones() -> None:
    enqueuer, server = make()
    a, b = item("a"), item("b")
    complete = item("c", description="d", image="https://img.test/i.jpg")
    server.reply(
        "GET",
        "/items",
        [
            {"id": ITEM_1, "external_id": a.root.external_id},
            {"id": ITEM_2, "external_id": b.root.external_id},
        ],
    )
    server.reply("POST", "/enrichment_queue", [{"id": "q1"}, {"id": "q2"}])
    await enqueuer.after_store(CLAIMED, [a, b, complete])
    params, _ = server.calls_to("GET", "/items")[0]
    assert params["source_id"] == f"eq.{SRC_A}"
    assert params["external_id"].startswith('in.("https://News.Example.test/a"')
    post_params, rows = server.calls_to("POST", "/enrichment_queue")[0]
    assert post_params == {"on_conflict": "item_id,kind"}
    assert rows == [
        {"item_id": ITEM_1, "kind": "open_graph", "domain": "news.example.test"},
        {"item_id": ITEM_2, "kind": "open_graph", "domain": "news.example.test"},
    ]
    assert enqueuer.queued_by_hook == 2


async def test_rows_ignored_as_duplicates_are_not_counted() -> None:
    enqueuer, server = make()
    a = item("a")
    server.reply("GET", "/items", [{"id": ITEM_1, "external_id": a.root.external_id}])
    server.reply("POST", "/enrichment_queue", [])
    await enqueuer.after_store(CLAIMED, [a])
    assert enqueuer.queued_by_hook == 0


async def test_nothing_to_queue_makes_no_calls() -> None:
    enqueuer, server = make()
    await enqueuer.after_store(CLAIMED, [item("c", description="d", image="https://i.test/x.jpg")])
    assert server.calls == []


async def test_items_not_found_in_the_database_are_left_for_the_repair_sweep() -> None:
    enqueuer, server = make()
    server.reply("GET", "/items", [])
    await enqueuer.after_store(CLAIMED, [item("a")])
    assert server.calls_to("POST", "/enrichment_queue") == []


async def test_long_lookups_are_split_into_chunks_and_quote_special_characters() -> None:
    enqueuer, server = make()
    items = [item(f"{'x' * 300}{i}") for i in range(30)] + [item('q"u\\ote')]
    await enqueuer.after_store(CLAIMED, items)
    lookups = server.calls_to("GET", "/items")
    assert len(lookups) > 1
    assert any('\\"' in p["external_id"] and "\\\\" in p["external_id"] for p, _ in lookups)


async def test_a_failed_post_reaches_the_caller() -> None:
    enqueuer, server = make()
    a = item("a")
    server.reply("GET", "/items", [{"id": ITEM_1, "external_id": a.root.external_id}])
    server.reply("POST", "/enrichment_queue", {"message": "boom"}, status=500)
    with pytest.raises(RestError):
        await enqueuer.after_store(CLAIMED, [a])


async def test_dry_run_counts_without_any_call() -> None:
    enqueuer, server = make(dry_run=True)
    await enqueuer.after_store(CLAIMED, [item("a"), item("b")])
    assert enqueuer.queued_by_hook == 2
    assert server.calls == []


REPAIR_ROWS = [
    {"id": ITEM_1, "url": "https://One.test/a", "description": None, "image_url": None},
    {
        "id": ITEM_2,
        "url": "https://two.test/b",
        "description": "",
        "image_url": "https://i.test/x.jpg",
    },
    {
        "id": ITEM_2,
        "url": "https://two.test/c",
        "description": "d",
        "image_url": "https://i.test/y.jpg",
    },
]


async def test_repair_queues_items_that_have_no_row_yet() -> None:
    enqueuer, server = make()
    server.reply("GET", "/items", REPAIR_ROWS)
    server.reply("POST", "/enrichment_queue", [{"id": "q1"}, {"id": "q2"}])
    assert await enqueuer.repair(limit=200) == 2
    params, _ = server.calls_to("GET", "/items")[0]
    assert params["platform"] == "eq.news"
    assert params["enrichment_queue"] == "is.null"
    assert params["or"] == "(description.is.null,image_url.is.null,description.eq.)"
    assert params["limit"] == "200"
    _, rows = server.calls_to("POST", "/enrichment_queue")[0]
    assert [r["domain"] for r in rows] == ["one.test", "two.test"]
    assert enqueuer.queued_by_repair == 2


async def test_repair_with_nothing_missing_posts_nothing() -> None:
    enqueuer, server = make()
    server.reply("GET", "/items", [])
    assert await enqueuer.repair() == 0
    assert server.calls_to("POST", "/enrichment_queue") == []


async def test_repair_in_dry_run_only_reads() -> None:
    enqueuer, server = make(dry_run=True)
    server.reply("GET", "/items", REPAIR_ROWS)
    assert await enqueuer.repair() == 2
    assert server.calls_to("POST", "/enrichment_queue") == []
    assert enqueuer.queued_by_repair == 2


async def test_repair_survives_a_malformed_row_by_skipping_it() -> None:
    enqueuer, server = make()
    server.handlers[("GET", "/items")] = lambda _r: httpx.Response(
        200, json=[{"id": ITEM_1, "url": "ftp://bad", "description": None, "image_url": None}]
    )
    assert await enqueuer.repair() == 0
