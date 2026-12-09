from __future__ import annotations

import asyncio
import itertools
from dataclasses import replace
from datetime import UTC, datetime, timedelta

from fakes import FakeStore, Row
from news_reader_enrichment.config import Settings
from news_reader_enrichment.fetch import FetchedPage
from news_reader_enrichment.process import Deps
from news_reader_enrichment.run import drain
from news_reader_enrichment.types import PermanentFetchError, TemporaryFetchError

T0 = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
PAGE = '<head><meta property="og:description" content="D"><meta property="og:image" content="https://i/x.jpg"></head>'


class World:
    """A fake clock that sleeping and fetching both advance."""

    def __init__(self, fetch_seconds: float = 0.5) -> None:
        self.t = 0.0
        self.fetch_seconds = fetch_seconds
        self.fetched: list[tuple[str, float]] = []
        self.fail: dict[str, Exception] = {}

    def now(self) -> datetime:
        return T0 + timedelta(seconds=self.t)

    def clock(self) -> float:
        return self.t

    async def sleep(self, seconds: float) -> None:
        self.t += seconds

    async def get(self, url: str) -> FetchedPage:
        self.fetched.append((url, self.t))
        self.t += self.fetch_seconds
        if url in self.fail:
            raise self.fail[url]
        return FetchedPage(url, 200, PAGE)

    async def allowed(self, url: str) -> bool:
        return True


def settings(**kw: float) -> Settings:
    base = Settings.from_env(
        {
            "SUPABASE_URL": "https://x",
            "SUPABASE_SERVICE_ROLE_KEY": "k",
            "WORKER_CONTACT": "a@b.c",
        }
    )
    return replace(base, **kw)  # type: ignore[arg-type]


def settings_batch(size: int) -> Settings:
    base = settings()
    return replace(base, worker=replace(base.worker, batch_size=size))


def rows(n: int, domain: str = "a.com", prefix: str = "r") -> list[Row]:
    return [
        Row(
            f"{prefix}{i}",
            f"i{prefix}{i}",
            domain,
            f"https://{domain}/{prefix}{i}",
            next_attempt_at=T0 - timedelta(minutes=n - i),
        )
        for i in range(n)
    ]


def go(world: World, store: FakeStore, s: Settings | None = None):  # type: ignore[no-untyped-def]
    return asyncio.run(
        drain(
            s or settings(),
            store,
            Deps(world, world, 5),
            now=world.now,
            clock=world.clock,
            sleep=world.sleep,
        )
    )


def test_empty_queue_succeeds() -> None:
    report = go(World(), FakeStore([]))
    assert (report.seen, report.written) == (0, 0)


def test_fills_items_and_counts() -> None:
    store = FakeStore(rows(2, "a.com") + rows(1, "b.com", "b"))
    report = go(World(), store)
    assert (report.seen, report.written) == (3, 3)
    assert all(r.status == "done" and r.description == "D" for r in store.rows.values())


def test_same_domain_spacing_holds_in_run() -> None:
    world, store = World(), FakeStore(rows(4))
    go(world, store)
    times = [t for _, t in world.fetched]
    assert all(b - a >= 5.0 for a, b in itertools.pairwise(times))
    assert len(times) == 4


def test_other_domains_not_delayed_by_a_busy_domain() -> None:
    world = World()
    store = FakeStore(rows(5, "slow.com", "s") + rows(1, "fast.com", "f"))
    go(world, store)
    fast_time = next(t for url, t in world.fetched if "fast.com" in url)
    assert fast_time < 5.0


def test_batch_limit_oldest_first() -> None:
    store = FakeStore(rows(5, "a.com") + rows(5, "b.com", "b"))
    report = go(World(), store, settings_batch(3))
    assert report.seen == 3
    assert sum(r.status == "done" for r in store.rows.values()) == 3


def test_time_budget_stops_and_waiting_does_not_pass_it() -> None:
    world, store = World(), FakeStore(rows(20))
    report = go(world, store, settings(time_budget=30.0))
    assert report.seen < 20
    assert world.t <= 30.0 + 5.0 + 0.5
    assert all(r.status in ("done", "pending") for r in store.rows.values())


def test_budget_expiring_mid_round_releases_unattempted() -> None:
    world = World(fetch_seconds=10.0)
    store = FakeStore(rows(1, "a.com", "a") + rows(1, "b.com", "b") + rows(1, "c.com", "c"))
    report = go(world, store, settings(time_budget=15.0))
    assert report.seen == 2
    released = [r for r in store.rows.values() if r.status == "pending"]
    assert len(released) == 1 and released[0].attempts == 0


def test_failures_back_off_and_give_up_without_blocking_others() -> None:
    world = World()
    store = FakeStore(rows(1, "bad.com", "x") + rows(1, "gone.com", "g") + rows(1, "ok.com", "o"))
    world.fail["https://bad.com/x0"] = TemporaryFetchError("HTTP 503")
    world.fail["https://gone.com/g0"] = PermanentFetchError("HTTP 404")
    report = go(world, store)
    assert (report.seen, report.written, report.retried, report.gave_up) == (3, 1, 1, 1)
    bad, gone, ok = store.rows["x0"], store.rows["g0"], store.rows["o0"]
    assert bad.status == "failed" and bad.next_attempt_at == T0 + timedelta(minutes=10, seconds=0.5)
    assert bad.last_error == "HTTP 503" and bad.attempts == 1
    assert (
        gone.status == "failed"
        and gone.last_error == "HTTP 404"
        and gone.next_attempt_at.year == 9999
    )
    assert ok.status == "done"


def test_stuck_processing_entry_is_recovered_after_lease() -> None:
    stuck = Row(
        "s",
        "is",
        "a.com",
        "https://a.com/s",
        status="processing",
        attempts=1,
        next_attempt_at=T0 - timedelta(seconds=1),
    )
    leased = Row(
        "l",
        "il",
        "b.com",
        "https://b.com/l",
        status="processing",
        attempts=1,
        next_attempt_at=T0 + timedelta(minutes=4),
    )
    store = FakeStore([stuck, leased])
    go(World(), store)
    assert stuck.status == "done" and stuck.attempts == 2
    assert leased.status == "processing"


def test_permanently_failed_entries_are_not_picked_up() -> None:
    dead = Row(
        "d",
        "id",
        "a.com",
        "https://a.com/d",
        status="failed",
        attempts=5,
        next_attempt_at=datetime(9999, 12, 31, tzinfo=UTC),
    )
    store = FakeStore([dead])
    assert go(World(), store).seen == 0


def test_two_overlapping_runs_never_share_an_entry() -> None:
    world = World()
    store = FakeStore(rows(6, "a.com") + rows(6, "b.com", "b"))

    async def both() -> None:
        s = settings()
        deps = Deps(world, world, 5)
        await asyncio.gather(
            drain(s, store, deps, now=world.now, clock=world.clock, sleep=world.sleep),
            drain(s, store, deps, now=world.now, clock=world.clock, sleep=world.sleep),
        )

    asyncio.run(both())
    urls = [u for u, _ in world.fetched]
    assert len(urls) == len(set(urls)) == 12
    assert all(r.attempts == 1 for r in store.rows.values())


def test_default_clock_and_now_run_for_real() -> None:
    from news_reader_enrichment import run as run_module

    report = asyncio.run(run_module.drain(settings(), FakeStore([]), Deps(World(), World(), 5)))
    assert report.seen == 0
    assert run_module._now().tzinfo is UTC


def test_only_preview_metadata_is_ever_written() -> None:
    world = World()
    store = FakeStore(rows(3))
    go(world, store)
    assert store.item_writes
    for _, description, image in store.item_writes:
        assert description is None or len(description) <= 300
        assert image is None or image.startswith(("http://", "https://"))
        assert description in (None, "D") and image in (None, "https://i/x.jpg")
