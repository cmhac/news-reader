"""Stories people share on Bluesky (spec 124 US3 and US4), on a pass with a fake stream."""

import copy
from datetime import timedelta
from typing import Any

import pytest
from bsky_fakes import NOW, World, load
from news_reader_news_bluesky.api import RateLimited
from news_reader_news_bluesky.services import OutletLink
from news_reader_news_bluesky.shares import NEW_LINKS, picture_address, scrambled
from news_reader_news_bluesky.store import ReadyStory
from news_reader_news_bluesky.stream import StreamPost
from test_bsky_ingest import run
from test_bsky_learning import later, outlet

RECORDS = load("shares.json")
STORY = "https://example-times.test/2026/12/27/us/storm-coast"
KEY = "test-sharer-key"


def world() -> World:
    made = World(outlet("times", "example-times.test"), outlet("grist"))
    made.store.registry["src-times"] = {"name": "Example Times"}
    return made


def share(name: str, who: str = "ann", minutes_ago: float = 5, **card: Any) -> StreamPost:
    record = copy.deepcopy(RECORDS[name])
    at = NOW - timedelta(minutes=minutes_ago)
    if name != "imported":
        record["createdAt"] = at.isoformat()
    if card:
        record["embed"]["external"].update(card)
    return StreamPost(f"did:plc:{who}", at, record)


async def test_only_new_posts_with_a_preview_of_a_dated_story_count() -> None:
    one = world()
    one.stream.posts = [share(name, f"p{n}") for n, name in enumerate(RECORDS)]
    one.stream.posts.append(share("link_card", "times"))  # the outlet's own account
    report = await run(one)
    assert report.shares is not None
    assert (report.shares.ok, report.shares.posts_read) == (True, len(RECORDS) + 1)
    counted = {row["sharer"] for row in one.store.shares}
    names = list(RECORDS)
    expected = {"link_card", "gift_link", "other_headline", "other_picture", "no_picture"}
    expected |= {"quote_with_card", "section_card", "old_story"}
    assert counted == {scrambled(KEY, f"did:plc:p{names.index(name)}") for name in expected}
    assert report.shares.links_matched == len(expected)
    assert one.store.added == []


async def test_what_is_stored_about_a_share() -> None:
    one = world()
    one.stream.posts = [share("gift_link", title="Storm\x00 hits \ud800 coast (Gift Article)")]
    await run(one)
    (row,) = one.store.shares
    assert row == {
        "source_id": "src-times",
        "url": STORY + ".html",
        "story_date": "2026-12-27",
        "sharer": scrambled(KEY, "did:plc:ann"),
        "shared_at": (NOW - timedelta(minutes=5)).isoformat(),
        "title": "Storm hits coast",
        "title_key": "storm hits coast",
        "description": "Rain is expected through Sunday.",
        "cid": "bafkreiexamplepictureone",
    }
    assert scrambled(KEY, "did:plc:ann") != scrambled("another", "did:plc:ann")
    assert len(scrambled(KEY, "did:plc:ann")) == 64


@pytest.mark.parametrize(
    "card",
    [
        {"title": " "},
        {"title": 7},
        {"title": "(Gift Article)"},
        {"uri": 7},
        {"uri": STORY + "\x00"},
        {"uri": "ftp://example-times.test/2026/12/27/a"},
        {"uri": "https://nobody.test/2026/12/27/a"},
    ],
)
async def test_a_broken_preview_is_left_out(card: dict[str, Any]) -> None:
    one = world()
    one.stream.posts = [share("link_card", **card)]
    report = await run(one)
    assert one.store.shares == []
    assert report.shares is not None
    assert report.shares.ok


@pytest.mark.parametrize(
    "title",
    [
        "https://example-times.test/2026/12/27/us/storm-coast.html",
        "Client Challenge",
        "Access denied",
    ],
)
async def test_a_preview_that_is_no_headline_counts_for_nothing(title: str) -> None:
    one = world()
    one.stream.posts = [share("link_card", title=title, description="Please enable JavaScript.")]
    report = await run(one)
    assert one.store.shares == []
    assert report.shares is not None
    assert (report.shares.ok, report.shares.links_matched) == (True, 0)


async def test_a_real_headline_with_bot_check_words_still_counts() -> None:
    one = world()
    one.stream.posts = [share("link_card", title="Access Denied: How a Town Lost Its Water")]
    await run(one)
    assert [row["title"] for row in one.store.shares] == [
        "Access Denied: How a Town Lost Its Water"
    ]


async def test_a_link_on_the_last_line_of_the_title_is_dropped() -> None:
    one = world()
    one.stream.posts = [share("link_card", title="Storm hits the coast\n\npoliti.co/4Ab1cDe")]
    await run(one)
    assert [row["title"] for row in one.store.shares] == ["Storm hits the coast"]


async def test_an_odd_account_or_embed_is_left_out() -> None:
    one = world()
    odd = share("link_card", "bad id")
    empty = share("link_card")
    empty.record["embed"]["external"] = None
    one.stream.posts = [odd, empty]
    await run(one)
    assert one.store.shares == []


@pytest.mark.parametrize("thumb", [None, {}, {"ref": {"$link": "../x"}}, {"ref": {"$link": 3}}])
async def test_a_broken_picture_is_no_picture(thumb: Any) -> None:
    one = world()
    one.stream.posts = [share("link_card", thumb=thumb, description=None)]
    await run(one)
    assert (one.store.shares[0]["cid"], one.store.shares[0]["description"]) == (None, None)


async def test_nothing_is_read_when_no_outlet_is_active_or_only_some_were_asked_for() -> None:
    paused = world()
    paused.store.registry["src-times"]["active"] = False
    paused.store.registry["src-grist"] = {"active": False}
    assert (await run(paused)).shares is None
    chosen = world()
    assert (await run(chosen, sources=("times",))).shares is None
    for one in (paused, chosen):
        assert one.stream.asked == []
        assert one.store.prunes == 1  # what was kept about people is still deleted


# short links ---------------------------------------------------------------------------------


async def test_only_one_outlets_own_service_is_followed_and_only_once() -> None:
    one = world()
    one.store.registry["src-grist"] = {"active": False}
    one.store.services = {
        "ti.test": "own",
        "bit.ly": "general",
        "gr.test": "own",
        "new.test": "own",
    }
    one.store.outlet_links = {
        ("src-times", "ti.test"): OutletLink("src-times", "ti.test", "confirmed"),
        ("src-grist", "gr.test"): OutletLink("src-grist", "gr.test", "confirmed"),
        ("src-grist", "new.test"): OutletLink("src-grist", "new.test", "checking"),
    }
    one.resolver.answers["https://ti.test/a"] = STORY + "?x=1"
    one.resolver.answers["https://new.test/a"] = "https://new\x00.test"
    links = ["https://ti.test/a", "https://ti.test/a", "https://bit.ly/a", "https://gr.test/a"]
    links.append("https://new.test/a")
    one.stream.posts = [share("link_card", f"p{n}", uri=link) for n, link in enumerate(links)]
    await run(one)
    assert one.resolver.calls == ["https://ti.test/a", "https://new.test/a"]
    assert [row["url"] for row in one.store.shares] == [STORY, STORY]
    assert one.store.short == {"https://ti.test/a": STORY + "?x=1"}
    await later(one, 1)
    assert one.resolver.calls.count("https://ti.test/a") == 1


async def test_at_most_fifty_new_short_links_a_pass() -> None:
    one = world()
    one.store.services = {"ti.test": "own"}
    one.stream.posts = [
        share("link_card", f"p{n}", uri=f"https://ti.test/{n}") for n in range(NEW_LINKS + 5)
    ]
    await run(one)
    assert len(one.resolver.calls) == NEW_LINKS


# where a read starts -------------------------------------------------------------------------


async def test_the_first_read_starts_a_day_back_and_the_next_where_it_ended() -> None:
    one = world()
    one.stream.posts = [share("link_card", minutes_ago=5)]
    await run(one)
    one.stream.posts = [share("link_card", "bob", minutes_ago=-8)]
    report = await later(one)
    assert [since for since, _, _ in one.stream.asked] == [
        NOW - timedelta(hours=24),
        NOW - timedelta(minutes=5, seconds=5),
    ]
    assert one.stream.asked[0][1:] == (NOW, 120.0)
    assert report.shares is not None
    # nothing arrived for 13 minutes: Bluesky lost them or was down
    assert report.shares.gap == (
        NOW - timedelta(minutes=5, seconds=5),
        NOW + timedelta(minutes=8),
    )
    assert "not read for 13 min" in report.render()
    assert one.store.shared_reads[1]["gap_from"] is not None


async def test_more_than_a_day_away_leaves_a_gap() -> None:
    one = world()
    long_ago = NOW - timedelta(hours=30)
    one.store.shared_reads = [{"read_through": long_ago.isoformat()}]
    report = await run(one)
    assert one.stream.asked[0][0] == NOW - timedelta(hours=24)
    assert report.shares is not None
    assert report.shares.gap == (long_ago - timedelta(seconds=5), NOW - timedelta(hours=24))
    one.stream.posts = [share("link_card", minutes_ago=20 * 60)]
    one.store.shared_reads.pop()
    again = await run(one)
    assert again.shares is not None
    assert again.shares.gap == (long_ago - timedelta(seconds=5), NOW - timedelta(hours=20))


# failures ------------------------------------------------------------------------------------


async def test_a_stream_that_breaks_keeps_what_it_read() -> None:
    one = world()
    one.stream.posts = [share("link_card")]
    one.stream.error = "ConnectionClosedError"
    report = await run(one)
    assert len(one.store.shares) == 1
    (row,) = one.store.shared_reads
    assert (row["ok"], row["error_message"]) == (False, "ConnectionClosedError")
    assert row["read_through"] == (NOW - timedelta(minutes=5)).isoformat()
    assert row["worker_run_id"] == str(next(iter(one.store.runs)))
    assert "failed: ConnectionClosedError" in report.render()


@pytest.mark.parametrize("step", ["shared_read_through", "listed_accounts", "ready_stories"])
async def test_a_failure_never_changes_the_run_and_repeats_the_read(step: str) -> None:
    one = world()
    one.stream.posts = [share("link_card")]
    one.store.fail_on = {step}
    report = await run(one)
    assert report.aborted is None
    assert [a.status for a in report.accounts] == ["ok", "ok"]
    assert next(iter(one.store.runs.values())).status == "success"
    (row,) = one.store.shared_reads
    assert (row["ok"], row["read_through"]) == (False, None)
    assert row["error_message"] == f"{step} failed"
    assert one.store.prunes == 1


async def test_other_errors_are_recorded_by_kind_only() -> None:
    one = world()
    one.stream.boom = RuntimeError("did:plc:someone")
    await run(one)
    assert one.store.shared_reads[0]["error_message"] == "RuntimeError"


async def test_a_result_that_cannot_be_saved_is_reported() -> None:
    one = world()
    one.store.fail_on = {"save_shared_read"}
    report = await run(one)
    assert report.aborted is None
    assert report.shares is not None
    assert report.shares.error == "save_shared_read failed"


async def test_no_time_is_reported(monkeypatch: pytest.MonkeyPatch) -> None:
    one = world()
    monkeypatch.setattr("news_reader_news_bluesky.ingest.PASS_SECONDS", 0)
    await run(one)
    assert one.store.shared_reads[0]["error_message"] == "no time was left in this pass"
    assert one.stream.asked == []


async def test_without_a_key_nothing_is_read() -> None:
    one = world()
    await run(one, sharer_key=None)
    (row,) = one.store.shared_reads
    assert (row["ok"], row["error_message"]) == (False, "SHARER_KEY is not set")
    assert one.stream.asked == []


async def test_one_refused_row_does_not_stop_the_rest() -> None:
    one = world()
    bad = STORY + "-bad"
    one.store.bad_urls = {bad}
    one.stream.posts = [share("link_card"), share("link_card", "bob", uri=bad)]
    report = await run(one)
    assert [row["url"] for row in one.store.shares] == [STORY + ".html"]
    assert report.shares is not None
    assert report.shares.ok
    only = world()
    only.store.bad_urls = {bad}
    only.stream.posts = [share("link_card", uri=bad)]
    report = await run(only)
    assert report.shares is not None
    assert not report.shares.ok


async def test_a_prune_that_fails_is_recorded() -> None:
    one = world()
    one.store.fail_on = {"prune_shares"}
    report = await run(one)
    assert report.aborted is None
    assert [e.message for e in one.store.errors] == ["prune_shares failed"]


async def test_what_is_kept_about_people_is_deleted_after_a_failed_pass_too() -> None:
    one = world()
    one.store.fail_on = {"outlets"}
    report = await run(one)
    assert report.aborted == "StorageError"
    assert one.store.prunes == 1


async def test_shares_are_read_when_bluesky_slows_the_accounts_down() -> None:
    one = world()
    one.bluesky.fail("author_feed", RateLimited(None))
    report = await run(one)
    assert report.stopped_by_rate_limit
    assert len(one.stream.asked) == 1


# adding stories ------------------------------------------------------------------------------


def ready(*cids: str) -> ReadyStory:
    return ReadyStory("t1", "src-times", STORY + ".html", cids)


async def test_a_story_is_added_with_the_commonest_picture_of_this_pass() -> None:
    one = world()
    one.stream.posts = [
        share("no_picture", "zed"),
        share("other_picture", "bob"),
        share("link_card", "ann"),
        share("link_card", "cat"),
    ]
    first = one.stream.posts[2].record["embed"]["external"]["thumb"]["ref"]["$link"]
    other = one.stream.posts[1].record["embed"]["external"]["thumb"]["ref"]["$link"]
    one.store.ready = [ready("bafkreiofearlierpass", first, other)]
    report = await run(one)
    # the first code came with an earlier pass, whose people are not known any more
    assert one.store.added == [
        {"story_id": "t1", "image_url": picture_address("did:plc:ann", first)}
    ]
    assert report.shares is not None
    assert report.shares.stories_added == 1
    assert picture_address("did:plc:ann", "abc") == (
        "https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:ann/abc"
    )


async def test_a_story_without_a_known_picture_is_added_without_one() -> None:
    one = world()
    one.stream.posts = [share("no_picture")]
    one.store.ready = [ready()]
    await run(one)
    assert one.store.added == [{"story_id": "t1", "image_url": None}]


async def test_a_dry_run_reads_and_stores_nothing() -> None:
    one = world()
    one.stream.posts = [share("link_card")]
    one.store.ready = [ready()]
    report = await run(one, dry_run=True)
    assert report.shares is not None
    assert report.shares.links_matched == 1
    assert one.store.writes == []
