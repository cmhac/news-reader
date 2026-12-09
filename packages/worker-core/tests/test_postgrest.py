from __future__ import annotations

import json
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import httpx
import pytest
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_worker_core import ItemContext, to_item
from news_reader_worker_core.interfaces import (
    FeedRunEntry,
    FetchTarget,
    RunStatus,
    RunSummary,
    Service,
)
from news_reader_worker_core.postgrest import PostgrestStorage
from news_reader_worker_core.settings import WorkerSettings
from news_reader_worker_core.storage import ClaimedTarget, StorageError, TargetUpdate

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
KEY = "service-secret-key"
SOURCE = "11111111-1111-4111-8111-111111111111"
FEED = "22222222-2222-4222-8222-222222222222"
RUN = "33333333-3333-4333-8333-333333333333"
ENV = {
    "SUPABASE_URL": "https://x.supabase.co",
    "SUPABASE_SECRET_KEY": KEY,
    "POLLER_CONTACT": "https://example.org",
}
Handler = Callable[[httpx.Request], httpx.Response]


def make(handler: Handler) -> tuple[PostgrestStorage, list[httpx.Request]]:
    seen: list[httpx.Request] = []

    def record(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return handler(request)

    store = PostgrestStorage(
        WorkerSettings.from_env(ENV), httpx.MockTransport(record), clock=lambda: NOW
    )
    return store, seen


def body(request: httpx.Request) -> Any:
    return json.loads(request.content)


def item(external_id: str = "g1", description: str | None = None) -> Any:
    raw = RawItem.model_validate_json(
        json.dumps(
            {
                "platform": "news",
                "external_id": external_id,
                "url": "https://news.example.test/a",
                "title": "T",
                **({"description": description} if description else {}),
            }
        ),
        strict=True,
    )
    return to_item(raw, ItemContext(now=NOW, source_id=SOURCE, feed_id=FEED))


FEED_ROW = {
    "id": FEED,
    "source_id": SOURCE,
    "url": "https://news.example.test/rss",
    "kind": "rss",
    "etag": "e1",
    "last_modified": "lm",
    "poll_interval_seconds": 300,
    "consecutive_failures": 2,
}


async def test_claim_feeds_sends_rpc_and_maps_rows() -> None:
    store, seen = make(lambda r: httpx.Response(200, json=[FEED_ROW]))
    claimed = await store.claim("feed", 25, 300)
    request = seen[0]
    assert request.url.path == "/rest/v1/rpc/claim_due_feeds"
    assert body(request) == {"batch_size": 25, "lease": "300 seconds"}
    assert request.headers["apikey"] == KEY
    assert request.headers["authorization"] == f"Bearer {KEY}"
    assert claimed == [
        ClaimedTarget(
            FetchTarget(FEED, "https://news.example.test/rss", "rss", "e1", "lm"),
            "feeds",
            SOURCE,
            300,
            2,
        )
    ]


async def test_claim_follows_maps_did_to_url() -> None:
    row = {"id": FEED, "did": "did:plc:abcdefghijklmnop", "consecutive_failures": 0}
    store, seen = make(lambda r: httpx.Response(200, json=[row]))
    claimed = await store.claim("bluesky", 5, 120)
    assert seen[0].url.path.endswith("/rpc/claim_due_bluesky_follows")
    assert claimed[0].target == FetchTarget(FEED, "did:plc:abcdefghijklmnop", "bluesky")
    assert claimed[0].table == "bluesky_follows" and claimed[0].interval_seconds == 600


def rpc_handler(stored: int):  # type: ignore[no-untyped-def]
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=[{"id": str(i)} for i in range(stored)])

    return handler


async def test_a_batch_is_stored_with_one_insert_ignore_call() -> None:
    store, seen = make(rpc_handler(2))
    assert await store.insert_items([item("1"), item("2")]) == 2
    (request,) = seen
    assert request.method == "POST" and request.url.path == "/rest/v1/rpc/insert_items_ignore"
    rows = body(request)["rows"]
    assert [r["external_id"] for r in rows] == ["1", "2"]
    assert "id" not in rows[0]


async def test_rows_with_different_keys_go_in_one_request() -> None:
    """Regression: a bulk POST to the table needs uniform keys (PGRST102 otherwise); the function
    takes the rows as one JSON value, so items with and without optional fields are fine together."""
    store, seen = make(rpc_handler(2))
    plain, described = item("1"), item("2", description="has one")
    assert await store.insert_items([plain, described]) == 2
    assert len(seen) == 1
    first, second = body(seen[0])["rows"]
    assert "description" not in first and second["description"] == "has one"


async def test_the_count_is_the_rows_the_database_says_were_new() -> None:
    store, seen = make(rpc_handler(1))
    assert await store.insert_items([item("1"), item("2")]) == 1
    store, seen = make(rpc_handler(0))
    assert await store.insert_items([item("1")]) == 0
    assert len(seen) == 1, "no lookup request before the insert"


async def test_nothing_to_insert() -> None:
    store, seen = make(lambda r: httpx.Response(500))
    assert await store.insert_items([]) == 0 and seen == []


async def test_a_rejected_batch_raises_a_storage_error() -> None:
    store, _ = make(lambda r: httpx.Response(400, json={"code": "23502"}))
    with pytest.raises(StorageError, match="insert_items_ignore returned 400"):
        await store.insert_items([item("1")])


async def test_update_feed_target_writes_validators_and_times() -> None:
    store, seen = make(lambda r: httpx.Response(204))
    claimed = ClaimedTarget(FetchTarget(FEED, "u", "rss"), "feeds", SOURCE, 300, 0)
    await store.update_target(
        claimed,
        TargetUpdate(NOW, 0, "e2", "lm2", True, last_success_at=NOW, last_item_at=NOW),
    )
    request = seen[0]
    assert request.method == "PATCH" and request.url.path == "/rest/v1/feeds"
    assert request.url.params["id"] == f"eq.{FEED}"
    assert body(request) == {
        "next_poll_at": NOW.isoformat(),
        "consecutive_failures": 0,
        "etag": "e2",
        "last_modified": "lm2",
        "last_success_at": NOW.isoformat(),
        "last_item_at": NOW.isoformat(),
    }


async def test_update_feed_target_failure_has_no_validators_or_times() -> None:
    store, seen = make(lambda r: httpx.Response(204))
    claimed = ClaimedTarget(FetchTarget(FEED, "u", "rss"), "feeds", SOURCE, 300, 1)
    await store.update_target(claimed, TargetUpdate(NOW, 2))
    assert body(seen[0]) == {"next_poll_at": NOW.isoformat(), "consecutive_failures": 2}


async def test_update_follow_uses_follow_columns() -> None:
    store, seen = make(lambda r: httpx.Response(204))
    claimed = ClaimedTarget(FetchTarget(FEED, "did", "bluesky"), "bluesky_follows", None, 600, 0)
    await store.update_target(claimed, TargetUpdate(NOW, 0, last_success_at=NOW, last_item_at=NOW))
    assert seen[0].url.path == "/rest/v1/bluesky_follows"
    assert body(seen[0]) == {
        "next_poll_at": NOW.isoformat(),
        "consecutive_failures": 0,
        "last_polled_at": NOW.isoformat(),
        "last_post_at": NOW.isoformat(),
    }
    await store.update_target(claimed, TargetUpdate(NOW, 1))
    assert "last_polled_at" not in body(seen[1])


async def test_runs_roundtrip() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST" and request.url.path.endswith("worker_runs"):
            return httpx.Response(201, json=[{"id": RUN}])
        return httpx.Response(204)

    store, seen = make(handler)
    run_id = await store.create_run(Service.news, "inst")
    assert run_id == UUID(RUN)
    assert body(seen[0]) == {"service": "news", "instance": "inst"}
    assert seen[0].headers["prefer"] == "return=representation"
    entry = FeedRunEntry.model_validate(
        {
            "feed_id": FEED,
            "worker_run_id": RUN,
            "started_at": "2026-12-09T12:00:00Z",
            "finished_at": "2026-12-09T12:00:01Z",
            "status": "success",
            "item_count": 1,
            "new_item_count": 1,
            "latency_ms": 5,
        }
    )
    await store.insert_feed_run(entry)
    assert seen[1].url.path.endswith("/feed_runs") and body(seen[1])["worker_run_id"] == RUN
    await store.finish_run(
        run_id, RunStatus.error, RunSummary(items_seen=3, items_written=2, error_summary="x")
    )
    assert seen[2].url.params["id"] == f"eq.{RUN}"
    assert body(seen[2]) == {
        "status": "error",
        "finished_at": NOW.isoformat(),
        "items_seen": 3,
        "items_written": 2,
        "error_summary": "x",
    }


ERROR_ROW = {
    "id": RUN,
    "fingerprint": "a" * 64,
    "service": "news",
    "error_type": "builtins.ValueError",
    "top_frame": "f.py:g",
    "message": "m",
    "traceback": "tb",
    "occurrences": 3,
    "first_seen_at": "2026-12-09T11:00:00.123456+00:00",
    "last_seen_at": "2026-12-09T12:00:00+00:00",
    "last_fired_at": None,
    "triage_status": "new",
    "pr_url": None,
}


async def test_record_error_calls_rpc_and_parses_row() -> None:
    store, seen = make(lambda r: httpx.Response(200, json=ERROR_ROW))
    record = await store.record_error(
        Service.news, "a" * 64, "builtins.ValueError", "f.py:g", "m", "tb"
    )
    assert seen[0].url.path.endswith("/rpc/record_pipeline_error")
    assert body(seen[0])["p_service"] == "news" and body(seen[0])["p_fingerprint"] == "a" * 64
    assert record.occurrences == 3


async def test_fire_accounting_queries() -> None:
    store, seen = make(lambda r: httpx.Response(204))
    await store.mark_fired("a" * 64, NOW)
    assert seen[0].url.params["fingerprint"] == f"eq.{'a' * 64}"
    assert body(seen[0]) == {"last_fired_at": NOW.isoformat()}

    store, seen = make(lambda r: httpx.Response(200, json=[{"id": 1}, {"id": 2}]))
    assert await store.fires_in_last_hour(NOW) == 2
    assert seen[0].url.params["last_fired_at"] == f"gt.{(NOW - timedelta(hours=1)).isoformat()}"


async def test_service_is_stale_queries() -> None:
    old = (NOW - timedelta(hours=3)).isoformat()
    new = (NOW - timedelta(minutes=5)).isoformat()
    store, _ = make(lambda r: httpx.Response(200, json=[]))
    assert await store.service_is_stale(Service.news, NOW) is False  # no history
    store, _ = make(lambda r: httpx.Response(200, json=[{"started_at": new}]))
    assert await store.service_is_stale(Service.news, NOW) is False  # young history

    def handler(request: httpx.Request) -> httpx.Response:
        if "started_at" in request.url.params.get("select", ""):
            return httpx.Response(200, json=[{"started_at": old}])
        return httpx.Response(200, json=[{"id": "r"}])

    store, _ = make(handler)
    assert await store.service_is_stale(Service.news, NOW) is False  # recent success

    def stale(request: httpx.Request) -> httpx.Response:
        if "started_at" in request.url.params.get("select", ""):
            return httpx.Response(200, json=[{"started_at": old}])
        return httpx.Response(200, json=[])

    store, seen = make(stale)
    assert await store.service_is_stale(Service.news, NOW) is True
    assert seen[1].url.params["status"] == "eq.success"


async def test_errors_never_leak_the_key() -> None:
    store, _ = make(lambda r: httpx.Response(401, text=f"bad key {KEY} Bearer {KEY}"))
    with pytest.raises(StorageError) as caught:
        await store.claim("feed", 1, 60)
    assert "401" in str(caught.value) and KEY not in str(caught.value)


async def test_network_failure_becomes_storage_error_without_the_key() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError(f"cannot connect with {KEY}")

    store, _ = make(handler)
    with pytest.raises(StorageError) as caught:
        await store.claim("feed", 1, 60)
    assert KEY not in str(caught.value) and caught.value.__cause__ is None


async def test_close() -> None:
    store, _ = make(lambda r: httpx.Response(200))
    await store.close()
    with pytest.raises(RuntimeError):
        await store.claim("feed", 1, 1)
