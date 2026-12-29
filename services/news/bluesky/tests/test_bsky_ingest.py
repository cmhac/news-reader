"""One ingest pass (spec US1, research R6 and R8) on recorded posts with fakes."""

import random
from datetime import timedelta
from typing import Any

import pytest
from bsky_fakes import NOW, POSTS, REDIRECTS, World, account, entry, moved, settings
from news_reader_news_bluesky.api import BlueskyError, RateLimited
from news_reader_news_bluesky.ingest import Options, SelectionError, run_ingest
from news_reader_news_bluesky.links import canonical
from news_reader_news_bluesky.report import IngestReport
from news_reader_news_bluesky.store import Pending

CHECKED = NOW - timedelta(hours=1)
STORAGE = "news_reader_worker_core.storage.StorageError"


def wapo(**changes: Any) -> Any:
    return account("plain_card", "wapo", **{"handle_checked_at": CHECKED, **changes})


def miami(**changes: Any) -> Any:
    return account("short_bit_ly", "miami-herald", **{"handle_checked_at": CHECKED, **changes})


def latimes(**changes: Any) -> Any:
    return account("reshare_first", "latimes", **{"handle_checked_at": CHECKED, **changes})


async def run(
    world: World, *, sharer_key: str | None = "test-sharer-key", **options: Any
) -> IngestReport:
    return await run_ingest(
        settings(),
        Options(**options),
        store=world.store,
        bluesky=world.bluesky,
        resolver=world.resolver,
        now=world.clock.now,
        monotonic=world.clock.monotonic,
        sleep=world.clock.sleep,
        rng=random.Random(1),
        stream=world.stream,
        sharer_key=sharer_key,
    )


def recent(name: str, minutes_ago: float, key: str | None = None) -> dict[str, Any]:
    return moved(entry(name), minutes_ago=minutes_ago, key=key)


def feed_reads(world: World) -> list[Any]:
    return [asked for method, asked in world.bluesky.calls if method == "author_feed"]


def wapo_feed(world: World) -> None:
    world.post(
        recent("video_link_in_text", 50),
        recent("photo_link_in_text", 40),
        entry("repost"),  # reposted at 18:06, inside the window
        recent("card_no_subhead", 30),
        recent("plain_card", 20),
    )


async def test_a_first_pass_stores_one_item_per_link_card_post() -> None:
    world = World(wapo())
    wapo_feed(world)
    report = await run(world)

    card = POSTS["plain_card"]["post"]["embed"]["external"]
    item = world.item("wapo", canonical(card["uri"]) or "")
    assert item["url"].startswith("https://washingtonpost.com/politics/2026/12/09/")
    assert (item["title"], item["description"], item["image_url"]) == (
        card["title"],
        card["description"],
        card["thumb"],
    )
    assert item["published_at"] is None  # Bluesky does not say when the story was published
    assert item["feed_time"] == NOW - timedelta(minutes=20)
    bare = world.item(
        "wapo", canonical(POSTS["card_no_subhead"]["post"]["embed"]["external"]["uri"]) or ""
    )
    assert bare["description"] is None
    assert len(world.store.items) == 2
    post = world.store.posts[POSTS["plain_card"]["post"]["uri"]]
    assert post["account_id"] == "acc-wapo"
    assert post["author_did"] == POSTS["plain_card"]["post"]["author"]["did"]
    assert post["text"] == POSTS["plain_card"]["post"]["record"]["text"]
    assert post["like_count"] == POSTS["plain_card"]["post"]["likeCount"]
    assert post["counts_read_at"] == NOW.isoformat()

    one = report.accounts[0]
    assert (
        one.status,
        one.posts_seen,
        one.items_created,
        one.items_updated,
        one.posts_recorded,
    ) == (
        "ok",
        5,
        2,
        0,
        2,
    )
    assert dict(one.skipped) == {"repost": 1, "no_link_card": 2}
    assert world.resolver.calls == []

    state = world.store.state["acc-wapo"]
    assert state["read_through"] == NOW - timedelta(minutes=20)
    assert state["last_item_at"] == NOW
    assert state["last_success_at"] == NOW
    (run_row,) = world.store.account_runs
    (run_id,) = world.store.runs
    assert run_row == {
        "account_id": "acc-wapo",
        "worker_run_id": str(run_id),
        "started_at": NOW.isoformat(),
        "finished_at": NOW.isoformat(),
        "status": "ok",
        "http_status": None,
        "posts_seen": 5,
        "items_created": 2,
        "items_updated": 0,
        "posts_recorded": 2,
        "skipped": {"repost": 1, "no_link_card": 2},
        "latency_ms": 0,
        "error_message": None,
    }
    finished = world.store.runs[run_id]
    assert finished.service.value == "news"
    assert finished.status == "success"
    assert finished.summary is not None
    assert (finished.summary.items_seen, finished.summary.items_written) == (5, 2)
    assert finished.summary.error_summary is None
    assert (
        report.render()
        == "ingest: accounts read 1, ok 1, failed 0, skipped (backing off) 0\naccount washingtonpost.com (wapo): posts 5, items new 2, updated 0, posts recorded 2; skipped: no link card 2, repost 1\ningest: short links pending 0, retried 0, expired 0\ningest: counts refreshed 0, failed 0\ningest: shared links: posts read 0, links matched 0, stories added 0, seconds 0\ningest: stopped by budget: no"
    )


async def test_a_second_pass_over_the_same_posts_changes_nothing() -> None:
    world = World(wapo())
    wapo_feed(world)
    await run(world)
    before = (dict(world.store.items), dict(world.store.posts))
    world.store.writes.clear()
    world.clock.elapsed = 600
    report = await run(world)
    one = report.accounts[0]
    assert (one.posts_seen, one.items_created, one.posts_recorded, dict(one.skipped)) == (
        0,
        0,
        0,
        {},
    )
    assert "ingest_posts" not in world.store.writes
    assert (world.store.items, world.store.posts) == before
    # the read went back to the read point less the 30-minute overlap
    assert world.bluesky.calls[-1] == (
        "author_feed",
        (wapo().did, NOW - timedelta(minutes=20) - timedelta(minutes=30)),
    )
    assert world.store.state["acc-wapo"]["read_through"] == NOW - timedelta(minutes=20)


async def test_first_read_goes_back_the_backfill_window_and_no_further() -> None:
    world = World(wapo(links_counted_at=NOW))
    world.post(recent("card_no_subhead", 25 * 60), recent("plain_card", 23 * 60))
    report = await run(world)
    assert feed_reads(world) == [(wapo().did, NOW - timedelta(hours=24))]
    assert report.accounts[0].posts_seen == 1
    assert len(world.store.items) == 1

    wide = World(wapo(links_counted_at=NOW))
    wide.post(recent("card_no_subhead", 25 * 60), recent("plain_card", 23 * 60))
    assert (await run(wide, backfill_hours=48)).accounts[0].items_created == 2

    # after a long outage the window still applies
    stale = World(wapo(read_through=NOW - timedelta(days=9), links_counted_at=NOW))
    await run(stale)
    assert feed_reads(stale) == [(wapo().did, NOW - timedelta(hours=24))]


async def test_a_post_that_shows_up_late_inside_the_overlap_is_still_stored() -> None:
    world = World(wapo(read_through=NOW - timedelta(minutes=10), links_counted_at=NOW))
    world.post(recent("plain_card", 25), recent("photo_link_in_text", 20))
    report = await run(world)
    one = report.accounts[0]
    assert (one.items_created, one.posts_seen, dict(one.skipped)) == (1, 1, {})
    # the read point never moves backwards
    assert world.store.state["acc-wapo"].get("read_through") == NOW - timedelta(minutes=20)
    world.store.state["acc-wapo"]["read_through"] = NOW - timedelta(minutes=10)
    await world.store.account_read("acc-wapo", NOW, NOW - timedelta(minutes=20), None)
    assert world.store.state["acc-wapo"]["read_through"] == NOW - timedelta(minutes=10)


async def test_short_links_are_resolved_once_and_the_canonical_link_is_stored() -> None:
    world = World(miami())
    world.post(recent("short_bit_ly", 15), recent("short_bit_ly", 5, key="again"))
    report = await run(world)
    target = REDIRECTS["https://bit.ly/4k6BrAF"][-1][2]
    assert "utm_" in target
    url = "https://miamiherald.com/news/local/immigration/article318468759.html"
    assert list(world.store.items) == [("src-miami-herald", url)]
    assert world.resolver.calls == ["https://bit.ly/4k6BrAF"]  # asked once for two posts
    assert world.store.short == {"https://bit.ly/4k6BrAF": target}
    assert (report.accounts[0].items_created, report.accounts[0].posts_recorded) == (1, 2)

    # a link resolved on an earlier pass is never requested again
    later = World(miami())
    later.store.short["https://bit.ly/4k6BrAF"] = target
    later.post(recent("short_bit_ly", 5))
    await run(later)
    assert later.resolver.calls == []
    assert list(later.store.items) == [("src-miami-herald", url)]


async def test_off_domain_links_are_skipped_and_their_hosts_named() -> None:
    world = World(wapo())
    shop = recent("plain_card", 30, key="shop")
    shop["post"]["embed"]["external"]["uri"] = "https://shop.example.com/mug?x=1"
    tco = recent("plain_card", 20, key="tco")  # a shortener that is not on the reviewed list
    tco["post"]["embed"]["external"]["uri"] = "https://t.co/abc"
    other = recent("plain_card", 10, key="other")  # a listed shortener leading elsewhere
    other["post"]["embed"]["external"]["uri"] = "https://bit.ly/4tLlljn"
    world.post(shop, tco, other)
    report = await run(world)
    one = report.accounts[0]
    assert (one.posts_seen, one.items_created, dict(one.skipped)) == (3, 0, {"off_domain": 3})
    assert dict(report.off_domain_hosts) == {
        "shop.example.com": 1,
        "t.co": 1,
        "www.theatlantic.com": 1,
    }
    assert world.resolver.calls == ["https://bit.ly/4tLlljn"]  # t.co was never followed
    assert world.store.items == {}
    assert "ingest: off-domain hosts: shop.example.com 1, t.co 1, www.theatlantic.com 1" in (
        report.render()
    )
    # seen again inside the overlap, they are not counted twice
    world.clock.elapsed = 600
    again = (await run(world)).accounts[0]
    assert (again.posts_seen, dict(again.skipped)) == (0, {})


async def test_a_short_link_that_fails_waits_and_is_retried_then_stored() -> None:
    world = World(miami())
    world.resolver.answers["https://bit.ly/4k6BrAF"] = None
    world.post(recent("short_bit_ly", 5))
    uri = POSTS["short_bit_ly"]["post"]["uri"]
    report = await run(world)
    assert (report.pending_new, report.accounts[0].posts_seen) == (1, 1)
    assert world.store.pending[uri].short_url == "https://bit.ly/4k6BrAF"
    assert world.store.items == {}
    assert "ingest: short links pending 1, retried 0, expired 0" in report.render()

    world.clock.elapsed = 600  # still failing: tried again, not added twice
    report = await run(world)
    assert (report.pending_new, report.pending_retried) == (0, 1)
    assert world.store.pending[uri].attempts == 2
    assert report.accounts[0].posts_seen == 0

    world.clock.elapsed = 1200  # the shortener is back
    world.resolver.answers["https://bit.ly/4k6BrAF"] = REDIRECTS["https://bit.ly/4k6BrAF"][-1][2]
    report = await run(world)
    assert (report.pending_retried, report.accounts[0].items_created) == (1, 1)
    assert world.store.pending == {}
    assert ("get_posts", [uri]) in world.bluesky.calls
    assert len(world.store.items) == 1
    assert world.store.state["acc-miami-herald"]["last_item_at"] == world.clock.now()


async def test_pending_posts_expire_after_24_hours_as_unresolved() -> None:
    world = World(miami())
    world.store.pending = {
        "old": Pending(
            "old", "acc-miami-herald", "https://bit.ly/old", NOW - timedelta(hours=25), 9
        ),
        "gone": Pending(
            "gone", "acc-miami-herald", "https://bit.ly/4k6BrAF", NOW - timedelta(hours=1), 1
        ),
        "elsewhere": Pending("x", "acc-other", "https://bit.ly/x", NOW - timedelta(hours=30), 1),
    }
    report = await run(world)
    assert report.pending_expired == 1
    assert dict(report.accounts[0].skipped) == {"unresolved_link": 1}
    # "gone" resolved, but Bluesky no longer has the post: nothing stored, nothing left waiting
    assert list(world.store.pending) == ["elsewhere"]  # another account's row is not touched
    assert world.store.items == {}
    assert "ingest: short links pending 0, retried 1, expired 1" in report.render()


async def test_a_pending_post_that_is_no_longer_acceptable_is_dropped() -> None:
    world = World(wapo())
    offsite = recent("plain_card", 90, key="offsite")
    skipped = recent("photo_link_in_text", 90, key="skipped")
    world.bluesky.posts = {
        offsite["post"]["uri"]: offsite["post"],
        skipped["post"]["uri"]: skipped["post"],
    }
    for item in (offsite, skipped):
        uri = item["post"]["uri"]
        world.store.pending[uri] = Pending(
            uri, "acc-wapo", "https://bit.ly/4tLlljn", NOW - timedelta(hours=2), 1
        )
    report = await run(world)
    assert world.store.pending == {}
    assert world.store.items == {}
    assert dict(report.accounts[0].skipped) == {"off_domain": 1}
    assert world.resolver.calls == ["https://bit.ly/4tLlljn"]


async def test_one_account_failing_does_not_stop_the_others() -> None:
    world = World(miami(), wapo())
    wapo_feed(world)
    world.bluesky.fail("author_feed", BlueskyError("502 from Bluesky", 502))
    report = await run(world)
    failed, fine = report.accounts
    assert (failed.status, failed.error, failed.http_status) == ("error", "502 from Bluesky", 502)
    assert (fine.status, fine.items_created) == ("ok", 2)
    assert report.aborted is None
    state = world.store.state["acc-miami-herald"]
    assert (state["consecutive_failures"], state["failure_reported"]) == (1, False)
    assert NOW + timedelta(minutes=8) <= state["next_read_at"] <= NOW + timedelta(minutes=12)
    assert world.store.account_runs[0]["status"] == "error"
    assert world.store.account_runs[0]["http_status"] == 502
    assert world.store.account_runs[0]["error_message"] == "502 from Bluesky"
    assert world.store.errors == []
    (finished,) = world.store.runs.values()
    assert finished.status == "success"  # an account failure does not fail the pass
    assert finished.summary is not None
    assert finished.summary.error_summary == "miamiherald.com: 502 from Bluesky"
    assert "account miamiherald.com (miami-herald): failed: 502 from Bluesky" in report.render()
    assert "ingest: accounts read 2, ok 1, failed 1, skipped (backing off) 0" in report.render()

    # the next pass leaves the failing account alone until its time comes, unless forced
    world.clock.elapsed = 60
    report = await run(world)
    assert ([a.handle for a in report.accounts], report.backing_off) == (["washingtonpost.com"], 1)
    forced = await run(world, sources=("miami-herald",), force=True)
    assert ([a.status for a in forced.accounts], forced.backing_off) == (["ok"], 0)
    assert world.store.state["acc-miami-herald"]["consecutive_failures"] == 0
    assert world.store.state["acc-miami-herald"]["next_read_at"] is None


async def test_six_failures_in_a_row_are_reported_once_until_a_success() -> None:
    world = World(miami(consecutive_failures=5))
    world.bluesky.fail("author_feed", *[BlueskyError("timed out") for _ in range(2)])
    await run(world)
    assert len(world.store.errors) == 1
    assert world.store.errors[0].error_type.endswith("RepeatedFailure")
    assert "miamiherald.com has failed 6 passes in a row: timed out" in (
        world.store.errors[0].message or ""
    )
    state = world.store.state["acc-miami-herald"]
    assert (state["consecutive_failures"], state["failure_reported"]) == (6, True)
    await run(world, sources=("miami-herald",), force=True)
    assert len(world.store.errors) == 1  # the seventh is not reported again
    assert world.store.state["acc-miami-herald"]["consecutive_failures"] == 7
    await run(world, sources=("miami-herald",), force=True)
    state = world.store.state["acc-miami-herald"]
    assert (state["consecutive_failures"], state["failure_reported"]) == (0, False)


async def test_slow_down_is_waited_out_when_it_fits_the_budget() -> None:
    world = World(wapo())
    wapo_feed(world)
    world.bluesky.fail("author_feed", RateLimited(30))
    report = await run(world)
    assert world.clock.elapsed == 30
    assert (report.accounts[0].status, report.accounts[0].items_created) == ("ok", 2)
    assert report.stopped_by_rate_limit is False


@pytest.mark.parametrize("retry_after", [1000.0, None])
async def test_slow_down_beyond_the_budget_stops_the_pass_cleanly(
    retry_after: float | None,
) -> None:
    world = World(miami(), wapo())
    wapo_feed(world)
    await world.store.ingest_posts([count_row("at://x/app.bsky.feed.post/1", hours_ago=5)])
    world.bluesky.fail("author_feed", RateLimited(retry_after))
    report = await run(world)
    assert [a.handle for a in report.accounts] == ["miamiherald.com"]  # wapo was not asked
    assert (report.accounts[0].status, report.accounts[0].http_status) == ("error", 429)
    assert report.stopped_by_rate_limit is True
    assert report.aborted is None
    assert report.counts_refreshed == 0  # the count refresh did not run either
    assert "ingest: stopped early: Bluesky asked us to slow down" in report.render()
    wait = world.store.state["acc-miami-herald"]["next_read_at"] - NOW
    assert wait >= timedelta(seconds=retry_after or 480)
    assert world.clock.elapsed == 0


async def test_a_second_slow_down_after_waiting_stops_the_pass() -> None:
    world = World(wapo())
    world.bluesky.fail("author_feed", RateLimited(5), RateLimited(5))
    report = await run(world)
    assert (report.stopped_by_rate_limit, report.accounts[0].status) == (True, "error")


async def test_the_budget_stops_new_work() -> None:
    world = World(latimes(), miami(), wapo())
    world.bluesky.cost = 250
    report = await run(world)
    assert [a.handle for a in report.accounts] == ["latimes.com", "miamiherald.com"]
    assert report.stopped_by_budget is True
    assert "ingest: stopped by budget: yes" in report.render()
    assert "acc-wapo" not in {r["account_id"] for r in world.store.account_runs}
    quick = World(wapo())
    quick.bluesky.cost = 50
    assert (await run(quick, budget=40)).stopped_by_budget is True  # no time left for counts


async def test_an_unexpected_error_in_one_account_is_logged_and_the_pass_goes_on() -> None:
    world = World(miami(), wapo())
    wapo_feed(world)
    world.post(recent("short_bit_ly", 5))
    world.store.fail_on = {"save_short_link"}
    report = await run(world)
    failed, fine = report.accounts
    assert (failed.status, failed.error) == ("error", "StorageError")
    assert fine.items_created == 2
    assert [e.error_type for e in world.store.errors] == [STORAGE]
    assert world.store.state["acc-miami-herald"]["consecutive_failures"] == 1
    assert report.aborted is None


async def test_a_row_the_database_refuses_does_not_lose_the_others() -> None:
    world = World(wapo())
    wapo_feed(world)
    world.store.bad_urls = {
        canonical(POSTS["plain_card"]["post"]["embed"]["external"]["uri"]) or ""
    }
    report = await run(world)
    one = report.accounts[0]
    assert (one.status, one.items_created, one.posts_seen) == ("ok", 1, 5)
    assert dict(one.skipped) == {"repost": 1, "no_link_card": 2, "invalid_card": 1}
    assert [e.error_type for e in world.store.errors] == [STORAGE]


async def test_a_post_with_no_headline_changes_nothing_and_is_counted() -> None:
    world = World(wapo())
    good = recent("plain_card", 20)
    world.post(good)
    await run(world)
    (key,) = world.store.items
    before = dict(world.store.items[key])
    bad = recent("plain_card", 10, key="plain_card_again")
    bad["post"]["embed"]["external"].update(title="Client Challenge", description="Enable JS.")
    world.post(bad)
    report = await run(world)
    assert world.store.items[key] == before
    assert dict(report.accounts[0].skipped)["invalid_card"] == 1


async def test_a_failed_run_record_does_not_stop_the_pass() -> None:
    world = World(miami(), wapo())
    wapo_feed(world)
    world.store.fail_on = {"insert_account_run"}
    report = await run(world)
    assert [a.status for a in report.accounts] == ["ok", "ok"]
    assert len(world.store.errors) == 2
    assert report.aborted is None


@pytest.mark.parametrize(
    ("operation", "run_status"),
    [
        ("list_accounts", None),
        ("create_run", None),
        ("list_pending", "error"),
        ("finish_run", "running"),
    ],
)
async def test_a_whole_pass_failure_aborts(operation: str, run_status: str | None) -> None:
    world = World(wapo())
    wapo_feed(world)
    world.store.fail_on = {operation}
    report = await run(world)
    assert report.aborted == "StorageError"
    assert "ingest aborted: StorageError" in report.render()
    assert [e.error_type for e in world.store.errors] == [STORAGE]
    assert [r.status for r in world.store.runs.values()] == ([run_status] if run_status else [])
    if run_status == "error":
        summary = next(iter(world.store.runs.values())).summary
        assert summary is not None
        assert summary.error_summary == "aborted: StorageError"


async def test_selection_by_source() -> None:
    world = World(miami(), wapo())
    wapo_feed(world)
    report = await run(world, sources=("wapo",))
    assert [a.handle for a in report.accounts] == ["washingtonpost.com"]
    assert {call[1][0] for call in world.bluesky.calls if call[0] == "author_feed"} == {wapo().did}

    untouched = World(wapo())
    with pytest.raises(SelectionError, match="no readable account for: nope, zzz"):
        await run(untouched, sources=("wapo", "zzz", "nope"))
    assert untouched.bluesky.calls == []
    assert untouched.store.writes == []
    assert untouched.store.runs == {}


async def test_a_dry_run_reads_everything_and_writes_nothing() -> None:
    world = World(miami(), wapo(handle_checked_at=None))
    wapo_feed(world)
    world.post(recent("short_bit_ly", 5))
    await world.store.ingest_posts([count_row("at://x/app.bsky.feed.post/1", hours_ago=5)])
    world.store.writes.clear()
    report = await run(world, dry_run=True)
    assert world.store.writes == []
    assert len(world.store.items) == 1
    assert world.store.runs == {}
    assert world.store.account_runs == []
    assert world.store.short == {}
    assert world.resolver.calls == ["https://bit.ly/4k6BrAF"]  # the shortener was still asked
    assert [a.items_created for a in report.accounts] == [1, 2]  # estimates
    assert report.counts_refreshed == 1
    assert report.render().startswith(
        "ingest (dry run, nothing written): accounts read 2, ok 2, failed 0"
    )


# Engagement counts (spec US5) ------------------------------------------------------------------


def count_row(uri: str, *, hours_ago: float, read_minutes_ago: float = 90) -> dict[str, Any]:
    return {
        "source_id": "src-x",
        "account_id": "acc-x",
        "author_did": "did:plc:x",
        "url": f"https://example.com/{uri.rsplit('/', 1)[1]}",
        "title": "T",
        "description": None,
        "image_url": None,
        "uri": uri,
        "posted_at": (NOW - timedelta(hours=hours_ago)).isoformat(),
        "text": "",
        "like_count": 1,
        "repost_count": 1,
        "reply_count": 1,
        "quote_count": 1,
        "counts_read_at": (NOW - timedelta(minutes=read_minutes_ago)).isoformat(),
    }


def uri_of(n: int) -> str:
    return f"at://did:plc:x/app.bsky.feed.post/{n}"


async def counted(world: World, total: int, **row_options: Any) -> None:
    for n in range(total):
        await world.store.ingest_posts([count_row(uri_of(n), hours_ago=5, **row_options)])
        world.bluesky.posts[uri_of(n)] = {
            "uri": uri_of(n),
            "likeCount": 10 + n,
            "repostCount": 2,
            "replyCount": 3,
            "quoteCount": "x",
        }


async def test_counts_are_refreshed_hourly_in_batches_of_25() -> None:
    world = World()
    await counted(world, 30)
    del world.bluesky.posts[uri_of(7)]  # deleted on Bluesky since
    await world.store.ingest_posts([count_row(uri_of(100), hours_ago=5, read_minutes_ago=30)])
    await world.store.ingest_posts([count_row(uri_of(101), hours_ago=60)])
    report = await run(world)
    assert report.counts_refreshed == 30
    assert report.counts_failed == 0
    assert [len(c[1]) for c in world.bluesky.calls if c[0] == "get_posts"] == [25, 5]
    fresh = world.store.posts[uri_of(3)]
    assert (fresh["like_count"], fresh["repost_count"], fresh["reply_count"]) == (13, 2, 3)
    assert fresh["quote_count"] == 1  # an unreadable count keeps the stored one
    assert fresh["counts_read_at"] == NOW.isoformat()
    gone = world.store.posts[uri_of(7)]
    assert (gone["like_count"], gone["counts_read_at"]) == (1, NOW.isoformat())  # kept (FR-027)
    assert world.store.posts[uri_of(100)]["like_count"] == 1  # read under an hour ago
    assert world.store.posts[uri_of(101)]["like_count"] == 1  # older than the refresh window
    assert "ingest: counts refreshed 30, failed 0" in report.render()
    assert (await run(world)).counts_refreshed == 0  # nothing is due straight after


async def test_count_refresh_can_be_widened_or_turned_off() -> None:
    world = World()
    await world.store.ingest_posts([count_row(uri_of(1), hours_ago=60)])
    assert (await run(world, refresh_hours=0)).counts_refreshed == 0
    assert world.bluesky.calls == []
    assert (await run(world, refresh_hours=72)).counts_refreshed == 1


async def test_count_refresh_failures_are_counted_and_never_fail_the_pass() -> None:
    world = World(wapo())
    wapo_feed(world)
    await counted(world, 60)
    world.bluesky.fail("get_posts", BlueskyError("502 from Bluesky", 502))
    report = await run(world)
    assert (report.counts_failed, report.counts_refreshed) == (25, 35)
    assert (report.aborted, report.accounts[0].items_created) == (None, 2)

    limited = World()
    await counted(limited, 60)
    limited.bluesky.fail("get_posts", BlueskyError("x"), RateLimited(5))
    report = await run(limited)
    assert (report.counts_failed, report.counts_refreshed) == (60, 0)  # stopped at the slow-down

    database = World()
    await counted(database, 3)
    database.store.fail_on = {"refresh_counts"}
    assert (await run(database)).counts_failed == 3


async def test_count_refresh_stays_inside_the_budget() -> None:
    world = World()
    await counted(world, 60)
    world.bluesky.cost = 300
    report = await run(world)
    assert (report.counts_refreshed, report.stopped_by_budget) == (50, True)


PICTURE = "https://cdn.bsky.app/img/avatar/plain/did:plc:wapo/own@jpeg"


def pictured(item: dict[str, Any], avatar: str | None) -> dict[str, Any]:
    if avatar is None:
        item["post"]["author"].pop("avatar", None)
    else:
        item["post"]["author"]["avatar"] = avatar
    return item


async def test_a_pass_stores_the_outlet_profile_picture_from_its_own_posts() -> None:
    """Spec 038 research R4: the author view of the account's own posts carries the picture."""
    world = World(wapo())
    world.post(
        pictured(entry("repost"), "https://cdn.bsky.app/someone-else.jpg"),
        pictured(recent("plain_card", 20), PICTURE),
    )
    await run(world)
    assert world.store.state["acc-wapo"]["avatar_url"] == PICTURE


async def test_an_own_post_without_a_picture_clears_it() -> None:
    world = World(wapo())
    world.store.state["acc-wapo"]["avatar_url"] = PICTURE
    world.post(pictured(recent("plain_card", 20), None))
    await run(world)
    assert world.store.state["acc-wapo"]["avatar_url"] is None


async def test_a_pass_with_only_reposts_leaves_the_picture_alone() -> None:
    world = World(wapo())
    world.store.state["acc-wapo"]["avatar_url"] = PICTURE
    world.post(pictured(entry("repost"), "https://cdn.bsky.app/someone-else.jpg"))
    await run(world)
    assert world.store.state["acc-wapo"]["avatar_url"] == PICTURE
