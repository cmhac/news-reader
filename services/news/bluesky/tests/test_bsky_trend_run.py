"""One pass of the trends job, its health and its command (spec 141, contracts/worker.md)."""

import asyncio
import json
import re
from typing import Any

import httpx
import pytest
from bsky_fakes import NOW, SECRET, settings
from news_reader_news_bluesky import cli
from news_reader_news_bluesky.api import BlueskyError, RateLimited
from news_reader_news_bluesky.found_sites import Entry, WikidataError
from news_reader_news_bluesky.trend_run import TrendsReport, run_trends
from news_reader_news_bluesky.trend_store import PostgrestTrendStore, Stored
from news_reader_worker_core import Service, StorageError
from test_bsky_store import Rest
from trends_fakes import (
    TRENDING,
    FakeTrendsBluesky,
    FakeTrendStore,
    FakeWikidata,
    card,
    listed,
    outlet,
    post,
)

STORY = "https://o1.test/news/storm"
UNKNOWN = "https://ledger.test/news/a-long-story-name"
TITLE = "The harbor is closed after a storm"


def world(*trends: dict[str, Any]) -> tuple[FakeTrendStore, FakeTrendsBluesky, FakeWikidata]:
    bluesky = FakeTrendsBluesky(*(trends or (listed("1"),)))
    bluesky.feeds["1"] = [post("ann", card(STORY)), post("bea", card(STORY))]
    return FakeTrendStore(outlet(1)), bluesky, FakeWikidata()


async def run(
    store: FakeTrendStore, bluesky: FakeTrendsBluesky, wikidata: FakeWikidata, **options: Any
) -> TrendsReport:
    return await run_trends(
        settings(), store=store, bluesky=bluesky, wikidata=wikidata, now=lambda: NOW, **options
    )


async def test_a_pass_stores_trends_with_their_articles() -> None:
    store, bluesky, wikidata = world(listed("1"), listed("2", "Quiet"))
    store.services = {"sho.rt": "own"}
    store.short = {"https://sho.rt/a": STORY}
    bluesky.feeds["2"] = [post("ann", card("https://sho.rt/a"))]
    report = await run(store, bluesky, wikidata)
    assert [(t["key"], t["name"], [a["url"] for a in t["articles"]]) for t in store.trends] == [
        (f"{TRENDING}/1", "Harbor storm", [STORY]),
        (f"{TRENDING}/2", "Quiet", [STORY]),
    ]
    assert store.missed == [[f"{TRENDING}/1", f"{TRENDING}/2"]]
    [(ok, kind, error, mark)] = store.passes
    assert (ok, kind, error) == (True, None, None)
    assert mark
    [record] = store.runs.values()
    assert (record.service, record.status) == (Service.trends, "success")
    assert not report.aborted
    assert report.render() == "trends: 2 listed, 0 not read, 2 articles, 1 new, 2 in trends"


async def test_each_listed_trend_gets_a_snapshot() -> None:
    store, bluesky, wikidata = world(listed("1"), listed("2", "Gone", postCount=None))
    bluesky.gone = {"2"}
    await run(store, bluesky, wikidata)
    first, second = store.snapshots
    assert (first["key"], first["name"], first["post_count"]) == (
        f"{TRENDING}/1",
        "Harbor storm",
        90,
    )
    assert (first["posts"], first["posts_60"], first["likes"]) == (2, 2, 0)
    assert second == {"key": f"{TRENDING}/2", "name": "Gone", "post_count": None}
    assert "words of a person" not in json.dumps(store.snapshots)


async def test_a_failed_snapshot_leaves_the_cards() -> None:
    store, bluesky, wikidata = world()
    store.fail_on = {"record_snapshots"}
    report = await run(store, bluesky, wikidata)
    assert report.error == "StorageError"
    assert len(store.trends) == 1 and store.missed
    [(ok, *_)] = store.passes
    assert not ok


async def test_snapshots_are_saved_also_when_storing_trends_fails() -> None:
    store, bluesky, wikidata = world()

    async def refuse(rows: Any, at: Any) -> Stored:
        raise StorageError("no")

    store.record_trends = refuse  # type: ignore[method-assign]
    assert (await run(store, bluesky, wikidata)).aborted
    assert len(store.snapshots) == 1


async def test_nothing_about_people_is_kept_or_printed() -> None:
    store, bluesky, wikidata = world()
    report = await run(store, bluesky, wikidata)
    kept = json.dumps([store.trends, store.sites, report.render(), str(store.runs)])
    for word in ("ann", "bea", "words of a person", "did:plc:ann"):
        # Whole words: a run's random ID can hold "bea".
        assert not re.search(rf"\b{word}\b", kept)


@pytest.mark.parametrize(
    ("error", "kind"),
    [
        (BlueskyError("501 from Bluesky", 501), "gone"),
        (BlueskyError("502 from Bluesky", 502), "other"),
        (RateLimited(3), "other"),
        (RuntimeError("secret words"), "other"),
    ],
)
async def test_a_list_that_cant_be_read(error: Exception, kind: str) -> None:
    store, bluesky, wikidata = world()
    bluesky.error = error
    report = await run(store, bluesky, wikidata)
    assert report.aborted
    assert "secret words" not in report.render()
    [(ok, given, _, mark)] = store.passes
    assert (ok, given, mark) == (False, kind, None)
    [record] = store.runs.values()
    assert record.status == "error"
    [logged] = store.errors.values()
    assert logged.record.service == Service.trends


async def test_a_changed_shape_is_said() -> None:
    store, bluesky, wikidata = world()
    bluesky.answer = {"topics": []}
    await run(store, bluesky, wikidata)
    assert store.passes[0][1] == "changed"


async def test_a_trend_without_posts_is_no_failure_but_most_of_them_are() -> None:
    store, bluesky, wikidata = world(listed("1"), listed("2"))
    bluesky.gone = {"2"}
    report = await run(store, bluesky, wikidata)
    assert not report.aborted
    assert len(store.trends) == 1
    assert store.missed == [[f"{TRENDING}/1", f"{TRENDING}/2"]], "it is still on the list"

    store, bluesky, wikidata = world(listed("1"), listed("2"), listed("3"))
    bluesky.gone = {"2", "3"}
    report = await run(store, bluesky, wikidata)
    assert report.error == "The posts of 2 of 3 trends could not be read"
    assert len(store.trends) == 1, "what was read is stored"


async def test_what_only_the_database_sees() -> None:
    store, bluesky, wikidata = world()
    store.verdict = "The list has not changed"
    report = await run(store, bluesky, wikidata)
    assert report.error == "The list has not changed"
    assert len(store.errors) == 1


async def test_a_database_that_fails() -> None:
    store, bluesky, wikidata = world()
    store.fail_on = {"record_pass", "finish_run"}
    assert (await run(store, bluesky, wikidata)).error == "StorageError"
    store, bluesky, wikidata = world()
    store.fail_on = {"finish_run"}
    assert (await run(store, bluesky, wikidata)).error == "StorageError"
    store, bluesky, wikidata = world()
    store.fail_on = {"create_run"}
    assert (await run(store, bluesky, wikidata)).error == "StorageError"


async def test_a_pass_that_takes_too_long(monkeypatch: pytest.MonkeyPatch) -> None:
    store, bluesky, wikidata = world()

    async def slow() -> dict[str, Any]:
        await asyncio.sleep(5)
        raise AssertionError

    monkeypatch.setattr(bluesky, "trends", slow)
    report = await run(store, bluesky, wikidata, seconds=0.01)
    assert report.error == "The pass took longer than 0 seconds"


def verified(host: str) -> dict[str, Any]:
    return {
        "did": f"did:plc:{host}",
        "handle": host,
        "displayName": host.split(".")[0].title() + " News",
        "verification": {"verifiedStatus": "valid"},
    }


async def test_unknown_sites_are_checked() -> None:
    store, bluesky, wikidata = world()
    bluesky.feeds["1"] += [
        post("ann", card(UNKNOWN, TITLE)),
        post("ann", card("https://o1.test/x", "X")),
    ]
    bluesky.profiles["ledger.test"] = verified("ledger.test")
    wikidata.found = {"ledger.test": Entry("Ledger", frozenset({"o1.test", "unlisted.test"}))}
    report = await run(store, bluesky, wikidata)
    assert wikidata.asked == [["ledger.test"]]
    [site] = store.sites
    assert (site["name"], site["clash"]) == ("Ledger News", "Outlet 1")
    assert "1 sites added" in report.render()


def crowd(bluesky: FakeTrendsBluesky, sites: int) -> None:
    for n in range(sites):
        host = f"s{n}.test"
        bluesky.profiles[host] = verified(host)
        bluesky.feeds["1"].append(
            post("ann", card(f"https://{host}/news/a-long-story-name", TITLE))
        )


async def test_new_outlets_join_a_few_at_a_time() -> None:
    store, bluesky, wikidata = world()
    crowd(bluesky, 5)
    await run(store, bluesky, wikidata)
    assert len(store.sites) == 3
    store, bluesky, wikidata = world()
    crowd(bluesky, 5)
    store.room = 1
    await run(store, bluesky, wikidata)
    assert len(store.sites) == 1
    store, bluesky, wikidata = world()
    crowd(bluesky, 5)
    store.room = 0
    await run(store, bluesky, wikidata)
    assert wikidata.asked == [], "no site is checked when today's room is used"
    store, bluesky, wikidata = world()
    crowd(bluesky, 5)
    store.states = ["waiting", "later"]
    await run(store, bluesky, wikidata)
    assert len(store.sites) == 2


async def test_failures_while_checking_sites() -> None:
    store, bluesky, wikidata = world()
    crowd(bluesky, 2)
    bluesky.profiles["s0.test"] = BlueskyError("502 from Bluesky", 502)
    report = await run(store, bluesky, wikidata)
    assert not report.aborted
    assert "1 sites not checked" in report.render()

    store, bluesky, wikidata = world()
    crowd(bluesky, 2)
    bluesky.profiles["s0.test"] = RateLimited(5)
    assert (await run(store, bluesky, wikidata)).aborted

    store, bluesky, wikidata = world()
    crowd(bluesky, 1)
    wikidata.error = WikidataError("500 from Wikidata")
    report = await run(store, bluesky, wikidata)
    assert report.error == "500 from Wikidata"
    assert len(store.trends) == 1


async def test_a_dry_run_writes_nothing() -> None:
    store, bluesky, wikidata = world()
    crowd(bluesky, 2)
    wikidata.found = {"s0.test": Entry("S")}
    report = await run(store, bluesky, wikidata, dry_run=True)
    assert "1 sites confirmed, 1 sites not confirmed" in report.render()
    assert (store.trends, store.missed, store.sites, store.passes, store.runs) == (
        [],
        [],
        [],
        [],
        {},
    )


def test_the_command(capsys: pytest.CaptureFixture[str]) -> None:
    env = {
        "SUPABASE_URL": "https://db.test",
        "SUPABASE_SECRET_KEY": SECRET,
        "POLLER_CONTACT": "ops@reader.test",
    }
    store, bluesky, wikidata = world()

    def main(*argv: str) -> int:
        return cli.main(
            ["trends", *argv],
            env,
            trend_store_factory=lambda _: store,
            trends_factory=lambda _: bluesky,
            wikidata_factory=lambda _: wikidata,
        )

    assert main() == 0
    assert capsys.readouterr().out.startswith("trends: 1 listed")
    assert bluesky.closed and wikidata.closed and store.closed
    bluesky.error = BlueskyError("down")
    assert main("--dry-run") == 1


async def test_every_database_call() -> None:
    row = {"trends_read": 1, "items_created": 2, "items_linked": 3}
    rest = Rest(
        [{"did": "did:plc:a", "source_id": "s"}],
        [row],
        httpx.Response(400, json={}),
        [row],
        None,
        ["a.test"],
        7,
        "added",
        None,
        "Stopped",
    )
    store = PostgrestTrendStore(settings(), httpx.MockTransport(rest))
    assert await store.outlet_accounts() == {"did:plc:a": "s"}
    with pytest.raises(StorageError):  # the others are stored all the same
        await store.record_trends([{"key": "1"}, {"key": "2"}, {"key": "3"}], NOW)
    assert [rest.seen(n)[3]["p_trends"] for n in (1, 2, 3)] == [
        [{"key": "1"}],
        [{"key": "2"}],
        [{"key": "3"}],
    ]
    await store.miss_trends(["a"], NOW)
    assert rest.seen()[3] == {"p_seen": ["a"], "p_at": NOW.isoformat()}
    assert await store.known_sites(["a.test"]) == {"a.test"}
    assert await store.site_room() == 7
    assert await store.record_site({"host": "a.test"}) == "added"
    assert rest.seen()[1:4:2] == ("/rest/v1/rpc/record_found_site", {"p_site": {"host": "a.test"}})
    assert await store.record_pass(True, None, None, "m", NOW) is None
    assert await store.record_pass(False, "other", "x", None, NOW) == "Stopped"
    assert rest.seen()[3] == {
        "p_ok": False,
        "p_kind": "other",
        "p_error": "x",
        "p_list_hash": None,
        "p_at": NOW.isoformat(),
    }
    saving = Rest(1)
    await PostgrestTrendStore(settings(), httpx.MockTransport(saving)).record_snapshots(
        [{"key": "k"}], NOW
    )
    assert saving.seen()[1:4:2] == (
        "/rest/v1/rpc/record_trend_snapshots",
        {"p_rows": [{"key": "k"}], "p_at": NOW.isoformat()},
    )
    ok = PostgrestTrendStore(settings(), httpx.MockTransport(Rest([row])))
    assert await ok.record_trends([{"key": "1"}], NOW) == Stored(2, 3)
