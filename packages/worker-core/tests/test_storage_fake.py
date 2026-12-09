from __future__ import annotations

import json
from datetime import timedelta

import pytest
from news_reader_contracts.generated.item_schema import Item
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_worker_core import ItemContext, to_item
from news_reader_worker_core.interfaces import RunStatus, RunSummary, Service
from news_reader_worker_core.storage import StorageError, item_key
from news_reader_worker_core.testing import FakeClock, FakeRoutine, FakeStorage

SOURCE = "11111111-1111-4111-8111-111111111111"
OWNER = "33333333-3333-4333-8333-333333333333"
SENDER = "44444444-4444-4444-8444-444444444444"
DID = "did:plc:abcdefghijklmnop"


def make_item(external_id: str = "g1", source: str = SOURCE) -> Item:
    return Item.model_validate_json(
        json.dumps(
            {
                "platform": "news",
                "external_id": external_id,
                "url": "https://news.example.test/a",
                "title": "T",
                "first_seen_at": "2026-12-09T12:00:00Z",
                "feed_time": "2026-12-09T12:00:00Z",
                "source_id": source,
            }
        ),
        strict=True,
    )


async def test_insert_ignores_duplicates_and_counts_new() -> None:
    store = FakeStorage()
    assert await store.insert_items([make_item("1"), make_item("1"), make_item("2")]) == 2
    assert await store.insert_items([make_item("1")]) == 0
    assert (
        await store.insert_items([make_item("1", source="55555555-5555-4555-8555-555555555555")])
        == 1
    )
    assert item_key(make_item("1"))[0] == "news"


async def test_runs_are_started_and_finished() -> None:
    store = FakeStorage()
    run_id = await store.create_run(Service.news, "i1")
    assert store.runs[run_id].status == "running"
    await store.finish_run(
        run_id, RunStatus.success, RunSummary(items_seen=1, items_written=1, error_summary=None)
    )
    assert store.runs[run_id].status == "success" and store.runs[run_id].summary is not None


async def test_errors_count_occurrences_and_fires_use_a_one_hour_window() -> None:
    store = FakeStorage()
    fp = "a" * 64
    first = await store.record_error(Service.news, fp, "T", "f.py:g", "m", "tb")
    second = await store.record_error(Service.news, fp, "T", "f.py:g", "m", "tb")
    assert (first.occurrences, second.occurrences) == (1, 2)
    now = store.clock.now()
    assert await store.fires_in_last_hour(now) == 0
    await store.mark_fired(fp, now)
    assert await store.fires_in_last_hour(now) == 1
    assert await store.fires_in_last_hour(now + timedelta(hours=1, seconds=1)) == 0
    third = await store.record_error(Service.news, fp, "T", "f.py:g", "m", "tb")
    assert third.occurrences == 3 and await store.fires_in_last_hour(now) == 1


async def test_service_is_stale_rules() -> None:
    store = FakeStorage()
    now = store.clock.now()
    assert await store.service_is_stale(Service.news, now) is False  # no history
    run = await store.create_run(Service.news, "i")
    assert await store.service_is_stale(Service.news, now) is False  # history under an hour old
    store.clock.advance(7200)
    assert await store.service_is_stale(Service.news, store.clock.now()) is True
    await store.finish_run(
        run, RunStatus.success, RunSummary(items_seen=0, items_written=0, error_summary=None)
    )
    assert await store.service_is_stale(Service.news, store.clock.now()) is False
    store.clock.advance(3601)
    assert await store.service_is_stale(Service.news, store.clock.now()) is True


async def test_failure_injection_and_close() -> None:
    store = FakeStorage()
    store.fail_on.add("create_run")
    with pytest.raises(StorageError, match="create_run failed"):
        await store.create_run(Service.news, "i1")
    await store.close()
    assert store.closed


async def test_fake_routine() -> None:
    routine = FakeRoutine()
    await routine("x")
    assert routine.fires == ["x"]
    broken = FakeRoutine(fail=True)
    try:
        await broken("x")
    except ConnectionError:
        pass


def test_item_key_for_each_platform() -> None:
    newsletter = to_item(
        RawItem.model_validate_json(
            json.dumps(
                {
                    "platform": "newsletter",
                    "external_id": "m1",
                    "url": "https://n.test/a",
                    "title": "S",
                    "sender_address": "a@l.test",
                    "html": "<p>x</p>",
                }
            ),
            strict=True,
        ),
        ItemContext(now=FakeClock().now(), owner_id=OWNER, sender_id=SENDER),
    )
    assert item_key(newsletter) == ("newsletter", OWNER, "m1")
    post = to_item(
        RawItem.model_validate_json(
            json.dumps(
                {
                    "platform": "bluesky",
                    "external_id": "at://x/1",
                    "url": "https://bsky.app/profile/x/post/1",
                    "title": "t",
                    "author_did": DID,
                    "author_handle": "w.bsky.social",
                    "post_kind": "original",
                }
            ),
            strict=True,
        ),
        ItemContext(now=FakeClock().now()),
    )
    assert item_key(post) == ("bluesky", "at://x/1")
