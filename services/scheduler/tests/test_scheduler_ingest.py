from __future__ import annotations

import asyncio
from datetime import UTC, datetime

import httpx
import pytest
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_scheduler.ingest import run_ingest
from news_reader_scheduler.rest import Rest
from news_reader_scheduler.scoped import Selection, SelectionError
from news_reader_worker_core import FetchFailure, FetchResult
from news_reader_worker_core.testing import FakeFetcher, FakeStorage
from scheduler_helpers import FEED_A, FEED_B, ITEM_1, ITEM_2, SRC_A, SRC_B, Server, settings

PAST = datetime(2026, 1, 1, tzinfo=UTC)


def raw(path: str, *, complete: bool = False) -> RawItem:
    url = f"https://news.example.test/{path}"
    return RawItem.model_validate(
        {
            "platform": "news",
            "external_id": url,
            "url": url,
            "title": f"Title {path}",
            "description": "d" if complete else None,
            "image_url": "https://img.example.test/i.jpg" if complete else None,
            "published_at": "2026-12-09T11:00:00Z",
        }
    )


def world() -> tuple[FakeStorage, FakeFetcher, Server, Rest]:
    storage = FakeStorage()
    storage.add_feed(FEED_A, "https://a.example.test/feed", source_id=SRC_A)
    storage.add_feed(FEED_B, "https://b.example.test/feed", source_id=SRC_B)
    fetcher = FakeFetcher(
        results={
            FEED_A: FetchResult(items=[raw("a1"), raw("a2", complete=True)], http_status=200),
            FEED_B: FetchResult(items=[raw("b1")], http_status=200),
        }
    )
    server = Server()
    server.handlers[("GET", "/items")] = lambda r: httpx.Response(
        200,
        json=[
            {"id": ITEM_1, "external_id": "https://news.example.test/a1"},
            {"id": ITEM_2, "external_id": "https://news.example.test/b1"},
        ]
        if "external_id" in r.url.params  # the lookup; the repair sweep finds nothing
        else [],
    )
    server.reply("POST", "/enrichment_queue", [{"id": "q"}])
    return storage, fetcher, server, Rest(settings(), server.transport())


async def test_a_live_pass_stores_items_queues_enrichment_and_reports() -> None:
    storage, fetcher, _server, rest = world()
    report = await run_ingest(settings(), Selection(), storage=storage, fetcher=fetcher, rest=rest)
    assert (report.feeds_claimed, report.feeds_ok, report.feeds_failed) == (2, 2, 0)
    assert (report.items_seen, report.items_new) == (3, 3)
    assert report.queued_by_hook == 2  # a1 and b1; a2 is complete
    assert len(storage.items) == 3
    assert report.aborted is None and report.stopped_by_budget is False
    assert fetcher.calls.count(FEED_A) == 1


async def test_a_second_run_stores_nothing_and_fetches_nothing_that_is_not_due() -> None:
    storage, fetcher, _server, rest = world()
    await run_ingest(settings(), Selection(), storage=storage, fetcher=fetcher, rest=rest)
    again = await run_ingest(settings(), Selection(), storage=storage, fetcher=fetcher, rest=rest)
    assert again.feeds_claimed == 0 and again.items_new == 0


async def test_one_failing_feed_does_not_stop_the_others_or_the_run() -> None:
    storage, fetcher, _server, rest = world()
    fetcher.results[FEED_A] = FetchFailure("HTTP 500 from a.example.test", http_status=500)
    report = await run_ingest(settings(), Selection(), storage=storage, fetcher=fetcher, rest=rest)
    assert (report.feeds_ok, report.feeds_failed) == (1, 1)
    assert report.aborted is None
    assert [(f.host, f.status) for f in report.failures] == [("a.example.test", "500")]
    assert report.items_new == 1


async def test_a_pass_that_cannot_claim_aborts_and_is_reported() -> None:
    storage, fetcher, server, rest = world()
    storage.fail_on.add("claim")
    report = await run_ingest(settings(), Selection(), storage=storage, fetcher=fetcher, rest=rest)
    assert report.aborted is not None and "claim failed" in report.aborted
    assert server.calls_to("GET", "/items") == []  # no repair after an aborted pass


async def test_a_crash_outside_the_pass_is_recorded_and_secrets_are_redacted() -> None:
    storage, fetcher, server, rest = world()
    server.reply("GET", "/items", {"message": "SECRETKEY"}, status=500)
    report = await run_ingest(settings(), Selection(), storage=storage, fetcher=fetcher, rest=rest)
    assert report.aborted is not None and "RestError" in report.aborted
    assert "SECRETKEY" not in report.aborted
    assert storage.errors  # the shared error handler recorded it


async def test_unknown_sources_stop_the_run_before_any_fetch() -> None:
    storage, fetcher, _server, rest = world()
    with pytest.raises(SelectionError):
        await run_ingest(
            settings(), Selection(names=("nope",)), storage=storage, fetcher=fetcher, rest=rest
        )
    assert fetcher.calls == []


async def test_dry_run_fetches_and_reports_but_writes_nothing() -> None:
    storage, fetcher, server, rest = world()
    server.reply(
        "GET",
        "/feeds",
        [
            {
                "id": FEED_A,
                "source_id": SRC_A,
                "kind": "rss",
                "url": "https://a.example.test/feed",
                "etag": None,
                "last_modified": None,
                "poll_interval_seconds": 300,
                "consecutive_failures": 0,
                "next_poll_at": None,
            }
        ],
    )
    server.reply("GET", "/items", [])
    report = await run_ingest(
        settings(CLAUDE_ROUTINE_ENABLED="true"),
        Selection(dry_run=True),
        storage=storage,
        fetcher=fetcher,
        rest=rest,
    )
    assert report.dry_run and report.feeds_claimed == 1
    assert report.items_new == 2 and report.queued_by_hook == 1
    assert storage.items == {} and storage.runs == {} and storage.feed_runs == []
    assert server.calls_to("PATCH", "/feeds") == []
    assert server.calls_to("POST", "/enrichment_queue") == []


async def test_budget_stops_further_passes_and_is_reported() -> None:
    storage, fetcher, _server, rest = world()
    fetcher.delay = 0.05
    report = await run_ingest(
        settings(WORKER_BATCH_SIZE="1", WORKER_CONCURRENCY="1"),
        Selection(),
        storage=storage,
        fetcher=fetcher,
        rest=rest,
        budget=0.01,
    )
    assert report.stopped_by_budget is True
    assert report.feeds_claimed == 1  # the second batch was never claimed


async def test_full_batches_trigger_another_pass_until_nothing_is_due() -> None:
    storage, fetcher, _server, rest = world()
    report = await run_ingest(
        settings(WORKER_BATCH_SIZE="1"), Selection(), storage=storage, fetcher=fetcher, rest=rest
    )
    assert report.feeds_claimed == 2 and report.stopped_by_budget is False


async def test_two_overlapping_runs_never_fetch_a_feed_twice() -> None:
    storage, fetcher, _server, rest = world()
    first, second = await asyncio.gather(
        run_ingest(settings(), Selection(), storage=storage, fetcher=fetcher, rest=rest),
        run_ingest(settings(), Selection(), storage=storage, fetcher=fetcher, rest=rest),
    )
    assert sorted(fetcher.calls) == sorted([FEED_A, FEED_B])
    assert first.feeds_claimed + second.feeds_claimed == 2
    assert len(storage.items) == 3


async def test_the_summary_never_holds_a_secret_a_url_path_or_the_contact() -> None:
    storage, fetcher, _server, rest = world()
    storage.rows[FEED_A].url = "https://a.example.test/private/path?token=abc123"
    fetcher.results[FEED_A] = FetchFailure(
        "HTTP 500 from a.example.test with SECRETKEY", http_status=500
    )
    report = await run_ingest(settings(), Selection(), storage=storage, fetcher=fetcher, rest=rest)
    text = report.render()
    assert "failed feed a.example.test: 500:" in text
    for forbidden in ("SECRETKEY", "/private/path", "abc123", "ops@example.test"):
        assert forbidden not in text
