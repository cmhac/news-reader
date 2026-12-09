from __future__ import annotations

from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any

import pytest
from news_reader_contracts.generated.feed_run_schema import FeedRun
from news_reader_contracts.generated.item_schema import Item
from news_reader_scheduler.rest import Rest
from news_reader_scheduler.scoped import ScopedStorage, Selection, SelectionError
from news_reader_worker_core import (
    ClaimedTarget,
    FetchTarget,
    RunStatus,
    RunSummary,
    Service,
    StorageError,
    TargetUpdate,
)
from news_reader_worker_core.testing import FakeStorage
from scheduler_helpers import FEED_A, FEED_B, SRC_A, SRC_B, Server, settings

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
FEED_ROW: dict[str, Any] = {
    "id": FEED_A,
    "source_id": SRC_A,
    "kind": "rss",
    "url": "https://news.example.test/feed.xml?key=1",
    "etag": 'W/"1"',
    "last_modified": None,
    "poll_interval_seconds": 600,
    "consecutive_failures": 2,
    "next_poll_at": None,
}


def make(
    selection: Selection, server: Server | None = None
) -> tuple[ScopedStorage, Server, FakeStorage]:
    server = server or Server()
    inner = FakeStorage()
    rest = Rest(settings(), server.transport())
    return ScopedStorage(inner, rest, selection, now=lambda: NOW), server, inner


def item(external_id: str = "https://news.example.test/a", feed_id: str | None = None) -> Item:
    return Item.model_validate(
        {
            **({"feed_id": feed_id} if feed_id else {}),
            "platform": "news",
            "external_id": external_id,
            "url": external_id,
            "title": "T",
            "first_seen_at": "2026-12-09T12:00:00Z",
            "feed_time": "2026-12-09T12:00:00Z",
            "source_id": SRC_A,
        }
    )


def entry(status: str, http: int | None = None, message: str | None = None) -> FeedRun:
    return FeedRun.model_validate(
        {
            "feed_id": FEED_A,
            "started_at": "2026-12-09T12:00:00Z",
            "finished_at": "2026-12-09T12:00:01Z",
            "status": status,
            "http_status": http,
            "item_count": 0,
            "new_item_count": 0,
            "latency_ms": 5,
            "error_message": message,
        }
    )


def test_force_needs_a_selection() -> None:
    with pytest.raises(ValueError, match="--force"):
        Selection(force=True)
    assert Selection(names=("a",), force=True).scoped
    assert not Selection().scoped


async def test_resolve_accepts_slugs_and_ids() -> None:
    server = Server()
    server.reply("GET", "/sources", [{"id": SRC_A, "slug": "alpha", "active": True}])
    scoped, _, _ = make(Selection(names=("alpha", SRC_A)), server)
    await scoped.resolve()
    calls = server.calls_to("GET", "/sources")
    assert calls[0][0]["slug"] == "in.(alpha)"
    assert calls[1][0]["id"] == f"in.({SRC_A})"


async def test_resolve_names_every_unknown_inactive_or_malformed_value() -> None:
    server = Server()
    server.handlers[("GET", "/sources")] = lambda r: __import__("httpx").Response(
        200,
        json=[
            {"id": SRC_A, "slug": "alpha", "active": True},
            {"id": SRC_B, "slug": "old", "active": False},
        ]
        if "slug" in str(r.url)
        else [],
    )
    scoped, _, _ = make(Selection(names=("alpha", "old", "nope", "Bad Name", SRC_B)), server)
    with pytest.raises(SelectionError) as caught:
        await scoped.resolve()
    assert sorted(caught.value.names) == sorted(["old", "nope", "Bad Name", SRC_B])
    assert "unknown or inactive source" in str(caught.value)


async def test_resolve_without_a_selection_does_nothing() -> None:
    scoped, server, _ = make(Selection())
    await scoped.resolve()
    assert server.calls == []


async def test_scoped_claim_selects_due_feeds_of_the_chosen_sources_and_leases_them() -> None:
    server = Server()
    server.reply("GET", "/sources", [{"id": SRC_A, "slug": "alpha", "active": True}])
    server.reply("GET", "/feeds", [FEED_ROW])
    scoped, _, _ = make(Selection(names=("alpha",)), server)
    await scoped.resolve()
    claimed = await scoped.claim("feed", 50, 300)
    params, _ = server.calls_to("GET", "/feeds")[0]
    assert params["source_id"] == f"in.({SRC_A})"
    assert params["kind"] == "in.(rss,atom,sitemap)"
    assert params["active"] == "eq.true"
    assert params["limit"] == "50"
    assert params["or"] == "(next_poll_at.is.null,next_poll_at.lte.2026-12-09T12:00:00+00:00)"
    patch_params, patch_body = server.calls_to("PATCH", "/feeds")[0]
    assert patch_params == {"id": f"in.({FEED_A})"}
    assert patch_body == {"next_poll_at": "2026-12-09T12:05:00+00:00"}
    assert claimed == [
        ClaimedTarget(
            FetchTarget(FEED_A, FEED_ROW["url"], "rss", 'W/"1"', None), "feeds", SRC_A, 600, 2
        )
    ]


async def test_force_ignores_the_due_time_and_a_second_claim_skips_claimed_feeds() -> None:
    server = Server()
    server.reply("GET", "/sources", [{"id": SRC_A, "slug": "alpha", "active": True}])
    server.reply("GET", "/feeds", [FEED_ROW])
    scoped, _, _ = make(Selection(names=("alpha",), force=True), server)
    await scoped.resolve()
    await scoped.claim("feed", 50, 300)
    server.reply("GET", "/feeds", [])
    assert await scoped.claim("feed", 50, 300) == []
    first, second = (p for p, _ in server.calls_to("GET", "/feeds"))
    assert "or" not in first
    assert "id" not in first
    assert second["id"] == f"not.in.({FEED_A})"
    assert len(server.calls_to("PATCH", "/feeds")) == 1


async def test_unscoped_live_claim_goes_to_the_inner_storage() -> None:
    scoped, server, inner = make(Selection())
    inner.add_feed(FEED_B, "https://x.test/feed", source_id=SRC_B)
    claimed = await scoped.claim("feed", 10, 300)
    assert [c.target.id for c in claimed] == [FEED_B]
    assert server.calls == []


async def test_dry_run_claim_only_reads_and_covers_every_source_when_unscoped() -> None:
    server = Server()
    server.reply("GET", "/feeds", [FEED_ROW])
    scoped, _, _ = make(Selection(dry_run=True), server)
    assert len(await scoped.claim("feed", 5, 300)) == 1
    params, _ = server.calls_to("GET", "/feeds")[0]
    assert "source_id" not in params
    assert server.calls_to("PATCH", "/feeds") == []


async def test_dry_run_writes_nothing_and_counts_distinct_items() -> None:
    scoped, server, inner = make(Selection(names=("x",), dry_run=True))
    claimed = ClaimedTarget(FetchTarget(FEED_A, "https://x.test/f", "rss"), "feeds", SRC_A, 300, 0)
    assert await scoped.insert_items([item(), item(), item("https://news.example.test/b")]) == 2
    await scoped.update_target(claimed, __import__("news_reader_worker_core").TargetUpdate(NOW, 0))
    run_id = await scoped.create_run(Service.news, "i")
    await scoped.finish_run(
        run_id, RunStatus.success, RunSummary(items_seen=1, items_written=1, error_summary=None)
    )
    await scoped.insert_feed_run(entry("success"))
    record = await scoped.record_error(Service.news, "f" * 64, "ValueError", "x.py:f", "m", "t")
    await scoped.mark_fired("f" * 64, NOW)
    assert record.occurrences == 1
    assert await scoped.fires_in_last_hour(NOW) == 0
    assert await scoped.service_is_stale(Service.news, NOW) is False
    assert inner.items == {} and inner.runs == {} and inner.feed_runs == [] and inner.errors == {}
    assert server.calls == []


async def test_live_writes_pass_through_and_failures_are_recorded_with_a_safe_host() -> None:
    scoped, _, inner = make(Selection())
    scoped._urls[FEED_A] = "https://News.Example.test/feed.xml?key=secret"
    await scoped.insert_items([item()])
    run_id = await scoped.create_run(Service.news, "i")
    await scoped.insert_feed_run(entry("success"))
    await scoped.insert_feed_run(entry("not_modified"))
    await scoped.insert_feed_run(entry("error", 500, "HTTP 500"))
    await scoped.insert_feed_run(entry("timeout", None, None))
    await scoped.finish_run(
        run_id, RunStatus.success, RunSummary(items_seen=1, items_written=1, error_summary=None)
    )
    await scoped.record_error(Service.news, "f" * 64, "ValueError", "x.py:f", "m", "t")
    await scoped.mark_fired("f" * 64, NOW)
    assert await scoped.fires_in_last_hour(NOW) == 1
    assert await scoped.service_is_stale(Service.news, NOW) is False
    assert len(inner.items) == 1 and len(inner.feed_runs) == 4
    assert [(f.host, f.status, f.message) for f in scoped.failures] == [
        ("news.example.test", "500", "HTTP 500"),
        ("news.example.test", "timeout", "timeout"),
    ]
    await scoped.close()
    assert inner.closed


async def test_live_inserts_group_rows_that_share_the_same_keys() -> None:
    calls: list[list[str]] = []
    scoped, _, inner = make(Selection())
    real = inner.insert_items

    async def spy(batch: Sequence[Item]) -> int:
        calls.append([i.root.external_id for i in batch])
        return await real(batch)

    inner.insert_items = spy  # type: ignore[method-assign,assignment]
    plain = item("https://news.example.test/plain")
    described = item("https://news.example.test/described")
    described.root.description = "has a summary"
    assert await scoped.insert_items([plain, described, item("https://news.example.test/p2")]) == 3
    assert sorted(calls, key=len) == [
        ["https://news.example.test/described"],
        ["https://news.example.test/plain", "https://news.example.test/p2"],
    ]


async def test_a_failed_insert_keeps_the_feeds_old_validators() -> None:
    scoped, _, inner = make(Selection())
    inner.fail_on.add("insert_items")
    claimed = ClaimedTarget(FetchTarget(FEED_A, "https://x.test/f", "rss"), "feeds", SRC_A, 300, 0)
    stored = item(feed_id=FEED_A)
    with pytest.raises(StorageError):
        await scoped.insert_items([stored])
    update = TargetUpdate(NOW, 0, etag="new", save_validators=True)
    other = ClaimedTarget(FetchTarget(FEED_B, "https://x.test/g", "rss"), "feeds", SRC_B, 300, 0)
    inner.add_feed(FEED_A, "https://x.test/f")
    inner.add_feed(FEED_B, "https://x.test/g")
    await scoped.update_target(claimed, update)
    await scoped.update_target(other, update)
    assert inner.rows[FEED_A].etag is None
    assert inner.rows[FEED_B].etag == "new"
    with pytest.raises(StorageError):
        await scoped.insert_items([item("https://news.example.test/nofeed")])
