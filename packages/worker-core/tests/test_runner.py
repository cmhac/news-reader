from __future__ import annotations

import asyncio
import json
from datetime import timedelta
from typing import Any

import pytest
from news_reader_contracts.generated.feed_run_status_schema import FeedRunStatus
from news_reader_contracts.generated.item_schema import Item
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_worker_core.http import FetchFailure
from news_reader_worker_core.interfaces import (
    FetchResult,
    PipelineErrorRecord,
    RunStatus,
    Service,
)
from news_reader_worker_core.runner import run_loop, run_pass
from news_reader_worker_core.settings import WorkerSettings
from news_reader_worker_core.storage import ClaimedTarget
from news_reader_worker_core.testing import FakeFetcher, FakeStorage

F = [f"00000000-0000-4000-8000-00000000000{i}" for i in range(8)]
SOURCE = "11111111-1111-4111-8111-111111111111"
DID = "did:plc:abcdefghijklmnop"
ENV = {
    "SUPABASE_URL": "https://x.supabase.co",
    "SUPABASE_SECRET_KEY": "service-secret",
    "POLLER_CONTACT": "https://example.org",
    "WORKER_CONCURRENCY": "8",
}


def settings(**extra: str) -> WorkerSettings:
    return WorkerSettings.from_env({**ENV, **extra})


def raw(external_id: str) -> RawItem:
    return RawItem.model_validate_json(
        json.dumps(
            {
                "platform": "news",
                "external_id": external_id,
                "url": "https://news.example.test/a",
                "title": "T",
            }
        ),
        strict=True,
    )


def raw_post(external_id: str) -> RawItem:
    return RawItem.model_validate_json(
        json.dumps(
            {
                "platform": "bluesky",
                "external_id": external_id,
                "url": "https://bsky.app/profile/x/post/1",
                "title": "t",
                "author_did": DID,
                "author_handle": "w.bsky.social",
                "post_kind": "original",
            }
        ),
        strict=True,
    )


class Recorder:
    def __init__(self) -> None:
        self.errors: list[BaseException] = []

    async def handle(self, service: Service, error: BaseException) -> PipelineErrorRecord:
        self.errors.append(error)
        return PipelineErrorRecord(
            fingerprint="a" * 64,
            service=service,
            error_type="t",
            top_frame="f",
            message="m",
            traceback="t",
        )


def world(n: int = 3) -> tuple[FakeStorage, FakeFetcher, Recorder]:
    store = FakeStorage()
    for i in range(n):
        store.add_feed(F[i], f"https://h{i}.test/rss", source_id=SOURCE)
    return store, FakeFetcher(), Recorder()


async def go(store: FakeStorage, fetcher: FakeFetcher, rec: Recorder, **kw: Any) -> Any:
    options: dict[str, Any] = {"handler": rec, "now": store.clock.now}
    options.update(kw)
    cfg = options.pop("cfg", settings())
    return await run_pass(Service.news, fetcher, store, cfg, **options)


async def test_full_pass() -> None:
    store, fetcher, rec = world(3)
    store.add_feed(
        F[5],
        "https://later.test/rss",
        source_id=SOURCE,
        next_poll_at=store.clock.now() + timedelta(hours=1),
    )
    fetcher.results = {
        F[0]: FetchResult(
            items=[raw("a"), raw("b")], etag="E", last_modified="LM", http_status=200
        ),
        F[1]: FetchResult(not_modified=True, http_status=304),
        F[2]: FetchFailure("HTTP 503", http_status=503, retry_after_seconds=7200),
    }
    result = await go(store, fetcher, rec)
    assert sorted(fetcher.calls) == [F[0], F[1], F[2]]
    assert (result.exit_code, result.status, result.claimed) == (0, RunStatus.success, 3)
    assert (result.feeds_ok, result.feeds_not_modified, result.feeds_failed) == (1, 1, 1)
    assert (result.summary.items_seen, result.summary.items_written) == (2, 2)
    assert len(store.items) == 2 and rec.errors == []
    run_id, run = next(iter(store.runs.items()))
    assert run.status == "success" and run.summary == result.summary
    by_feed = {e.feed_id: e for e in store.feed_runs}
    assert by_feed[F[0]].status is FeedRunStatus.success and by_feed[F[0]].new_item_count == 2
    assert by_feed[F[0]].http_status == 200 and by_feed[F[0]].worker_run_id == str(run_id)
    assert by_feed[F[1]].status is FeedRunStatus.not_modified
    assert by_feed[F[2]].status is FeedRunStatus.error and by_feed[F[2]].error_message == "HTTP 503"
    assert by_feed[F[2]].http_status == 503
    now = store.clock.now()
    row0, row1, row2 = (store.rows[k] for k in (F[0], F[1], F[2]))
    assert (row0.etag, row0.last_modified, row0.consecutive_failures) == ("E", "LM", 0)
    assert row0.next_poll_at == now + timedelta(seconds=300) and row0.last_item_at == now
    assert row1.next_poll_at == now + timedelta(seconds=300) and row1.last_success_at == now
    assert row1.etag is None and row1.last_item_at is None
    assert row2.consecutive_failures == 1 and row2.next_poll_at == now + timedelta(seconds=7200)
    assert row2.last_success_at is None
    again = await go(store, fetcher, rec)
    assert again.claimed == 0 and again.exit_code == 0


async def test_failures_back_off_more_and_success_resets() -> None:
    store, fetcher, rec = world(1)
    fetcher.results = {F[0]: FetchFailure("HTTP 500", http_status=500)}
    gaps = []
    for _ in range(4):
        store.clock.advance(7 * 3600)
        before = store.clock.now()
        await go(store, fetcher, rec)
        gaps.append((store.rows[F[0]].next_poll_at - before).total_seconds())  # type: ignore[operator]
    assert store.rows[F[0]].consecutive_failures == 4
    assert gaps[0] < gaps[1] < gaps[2] < gaps[3] or gaps[3] >= 0.8 * 2400
    fetcher.results = {}
    store.clock.advance(7 * 3600)
    await go(store, fetcher, rec)
    assert store.rows[F[0]].consecutive_failures == 0
    assert store.rows[F[0]].next_poll_at == store.clock.now() + timedelta(seconds=300)


async def test_timeout_is_logged_as_timeout() -> None:
    store, fetcher, rec = world(1)
    fetcher.results = {F[0]: FetchFailure("request timed out", timed_out=True)}
    await go(store, fetcher, rec)
    assert store.feed_runs[0].status is FeedRunStatus.timeout and rec.errors == []


async def test_invalid_items_are_skipped_and_counted() -> None:
    store, fetcher, rec = world(0)
    store.add_feed(F[6], "https://x.test/rss", source_id=None)
    store.add_feed(F[7], "https://y.test/rss", source_id=SOURCE)
    fetcher.results = {
        F[6]: FetchResult(items=[raw("a"), raw("b")]),
        F[7]: FetchResult(items=[raw("c")]),
    }
    result = await go(store, fetcher, rec)
    assert result.items_skipped == 2 and len(store.items) == 1
    runs = {e.feed_id: e for e in store.feed_runs}
    assert runs[F[6]].status is FeedRunStatus.success and runs[F[6]].new_item_count == 0
    assert runs[F[6]].error_message == "2 invalid items skipped"
    assert runs[F[7]].error_message is None


async def test_unexpected_exception_is_handled_and_other_feeds_continue() -> None:
    store, fetcher, rec = world(2)
    fetcher.results = {
        F[0]: RuntimeError("boom service-secret"),
        F[1]: FetchResult(items=[raw("z")]),
    }
    result = await go(store, fetcher, rec)
    assert result.exit_code == 0 and result.feeds_failed == 1 and result.feeds_ok == 1
    assert [str(e) for e in rec.errors] == ["boom service-secret"]
    entry = next(e for e in store.feed_runs if e.feed_id == F[0])
    assert entry.status is FeedRunStatus.error and "service-secret" not in (
        entry.error_message or ""
    )
    assert store.rows[F[0]].consecutive_failures == 1


async def test_concurrency_is_bounded() -> None:
    store, fetcher, rec = world(6)
    fetcher.delay = 0.01
    await go(store, fetcher, rec, cfg=settings(WORKER_CONCURRENCY="2"))
    assert len(fetcher.calls) == 6 and fetcher.max_in_flight == 2


async def test_batch_size_limits_the_claim() -> None:
    store, fetcher, rec = world(5)
    result = await go(store, fetcher, rec, cfg=settings(WORKER_BATCH_SIZE="2"))
    assert result.claimed == 2


async def test_claim_failure_closes_the_run_as_error() -> None:
    store, fetcher, rec = world(1)
    store.fail_on.add("claim")
    result = await go(store, fetcher, rec)
    assert result.exit_code == 1 and result.status is RunStatus.error
    run = next(iter(store.runs.values()))
    assert (
        run.status == "error"
        and run.summary is not None
        and "claim failed" in (run.summary.error_summary or "")
    )
    assert len(rec.errors) == 1


async def test_start_failure_aborts_without_a_run() -> None:
    store, fetcher, rec = world(1)
    store.fail_on.add("create_run")
    result = await go(store, fetcher, rec)
    assert result.exit_code == 1 and store.runs == {} and fetcher.calls == []
    assert len(rec.errors) == 1


async def test_finish_failure_sets_exit_code_one() -> None:
    store, fetcher, rec = world(1)
    store.fail_on.add("finish_run")
    result = await go(store, fetcher, rec)
    assert result.exit_code == 1 and result.status is RunStatus.success
    assert len(rec.errors) == 1 and next(iter(store.runs.values())).status == "running"


async def test_recording_failure_is_handled_per_target() -> None:
    store, fetcher, rec = world(2)
    store.fail_on.add("update_target")
    result = await go(store, fetcher, rec)
    assert result.exit_code == 0 and result.feeds_failed == 2 and len(rec.errors) == 2


async def test_after_store_gets_items_only_when_something_is_new() -> None:
    store, fetcher, rec = world(2)
    fetcher.results = {F[0]: FetchResult(items=[raw("a")]), F[1]: FetchResult(items=[])}
    offered: list[tuple[str, list[Item]]] = []

    async def after(claimed: ClaimedTarget, items: list[Item]) -> None:
        offered.append((claimed.target.id, items))

    await go(store, fetcher, rec, after_store=after)
    assert [(i, len(items)) for i, items in offered] == [(F[0], 1)]
    store.clock.advance(400)
    await go(store, fetcher, rec, after_store=after)
    assert len(offered) == 1  # the same item is not new the second time


async def test_stop_signal_skips_unstarted_targets() -> None:
    store, fetcher, rec = world(3)
    stop = asyncio.Event()
    stop.set()
    result = await go(store, fetcher, rec, stop=stop)
    assert fetcher.calls == [] and result.exit_code == 0 and result.claimed == 3


async def test_bluesky_follows_are_claimed_and_stored_without_feed_runs() -> None:
    store = FakeStorage()
    store.add_follow("b1", DID)
    fetcher = FakeFetcher(results={"b1": FetchResult(items=[raw_post("at://x/1")])})
    rec = Recorder()
    result = await go(store, fetcher, rec, kinds=("bluesky",))
    assert result.claimed == 1 and len(store.items) == 1
    assert store.feed_runs == [] and store.rows["b1"].consecutive_failures == 0
    assert store.rows["b1"].last_success_at == store.clock.now()


async def test_loop_runs_until_stopped_and_sleeps_between_passes() -> None:
    store, _, rec = world(1)
    store.rows[F[0]].interval_seconds = 0
    stop = asyncio.Event()
    started = 0

    class Stopper(FakeFetcher):
        async def fetch(self, target):  # type: ignore[no-untyped-def]
            nonlocal started
            started += 1
            if started == 2:
                stop.set()
            return await super().fetch(target)

    code = await run_loop(
        Service.news,
        Stopper(),
        store,
        settings(WORKER_LOOP_INTERVAL_SECONDS="1"),
        stop,
        handler=rec,
        now=store.clock.now,
    )
    assert code == 0 and started == 2


async def test_loop_claims_again_at_once_after_a_full_batch() -> None:
    store, _, rec = world(3)
    stop = asyncio.Event()
    seen: list[str] = []

    class Stopper(FakeFetcher):
        async def fetch(self, target):  # type: ignore[no-untyped-def]
            seen.append(target.id)
            if len(seen) == 3:
                stop.set()
            return await super().fetch(target)

    code = await asyncio.wait_for(
        run_loop(
            Service.news,
            Stopper(),
            store,
            settings(WORKER_BATCH_SIZE="1", WORKER_LOOP_INTERVAL_SECONDS="3600"),
            stop,
            handler=rec,
            now=store.clock.now,
        ),
        timeout=5,
    )
    assert code == 0 and len(seen) == 3


async def test_loop_survives_a_failed_pass_and_reports_the_last_code(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store, fetcher, rec = world(1)
    stop = asyncio.Event()
    store.fail_on.add("claim")
    calls = 0
    original = store.claim

    async def claim(kind: str, batch: int, lease: int) -> list[ClaimedTarget]:
        nonlocal calls
        calls += 1
        if calls == 2:
            stop.set()
        return await original(kind, batch, lease)

    monkeypatch.setattr(store, "claim", claim)
    code = await asyncio.wait_for(
        run_loop(
            Service.news,
            fetcher,
            store,
            settings(WORKER_LOOP_INTERVAL_SECONDS="1"),
            stop,
            handler=rec,
            now=store.clock.now,
        ),
        timeout=10,
    )
    assert code == 1 and calls == 2


async def test_the_run_record_exists_as_running_before_any_fetch() -> None:
    store, _, rec = world(1)
    states: list[str] = []

    class Peeking(FakeFetcher):
        async def fetch(self, target):  # type: ignore[no-untyped-def]
            states.extend(run.status for run in store.runs.values())
            return await super().fetch(target)

    await go(store, Peeking(), rec)
    assert states == ["running"]


async def test_failed_insert_keeps_old_validators_and_records_an_error() -> None:
    """Regression: a raising insert used to leave the feed run a success and save the new etag, so
    the next poll got not-modified and the items were lost."""
    store, fetcher, rec = world(1)
    fetcher.results = {
        F[0]: FetchResult(items=[raw("a")], etag="NEW", last_modified="NEW-LM", http_status=200)
    }
    store.rows[F[0]].etag, store.rows[F[0]].last_modified = "OLD", "OLD-LM"
    store.fail_on.add("insert_items")
    result = await go(store, fetcher, rec)
    row = store.rows[F[0]]
    assert (row.etag, row.last_modified) == ("OLD", "OLD-LM")
    assert row.consecutive_failures == 1 and row.last_success_at is None
    (feed_run,) = store.feed_runs
    assert feed_run.status is FeedRunStatus.error and feed_run.new_item_count == 0
    assert result.feeds_ok == 0 and result.feeds_failed == 1 and len(rec.errors) == 1
