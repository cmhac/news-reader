"""One item per story however often it is shared (spec US2), on recorded re-shares."""

import asyncio
from datetime import timedelta
from typing import Any

from bsky_fakes import NOW, POSTS, World, account, entry
from news_reader_news_bluesky.rules import Rule
from test_bsky_ingest import latimes, recent, run

FIRST = POSTS["reshare_first"]["post"]
SECOND = POSTS["reshare_changed_headline"]["post"]
URL = (
    "https://latimes.com/california/story/2026-12-07/"
    + (FIRST["embed"]["external"]["uri"].split("/2026-12-07/")[1].split("?")[0])
)


def with_link(item: dict[str, Any], link: str) -> dict[str, Any]:
    item["post"]["embed"]["external"]["uri"] = link
    return item


async def test_the_recorded_reshare_gives_one_item_with_the_newest_headline() -> None:
    assert FIRST["embed"]["external"]["title"] != SECOND["embed"]["external"]["title"]
    world = World(latimes())
    world.post(recent("reshare_first", 120), recent("reshare_changed_headline", 10))
    report = await run(world)
    item = world.item("latimes", URL)
    assert len(world.store.items) == 1
    assert len(world.store.posts) == 2
    assert item["title"] == SECOND["embed"]["external"]["title"]
    assert item["description"] == SECOND["embed"]["external"]["description"]
    assert item["feed_time"] == NOW - timedelta(minutes=120)  # the first share's time stays
    one = report.accounts[0]
    assert (one.items_created, one.items_updated, one.posts_recorded) == (1, 1, 2)


async def test_a_later_pass_updates_the_item_and_keeps_its_identity() -> None:
    world = World(latimes())
    world.post(recent("reshare_first", 120))
    await run(world)
    before = dict(world.item("latimes", URL))
    world.clock.elapsed = 600
    world.post(recent("reshare_changed_headline", -5))  # posted five minutes into the future run
    report = await run(world)
    after = world.item("latimes", URL)
    assert (report.accounts[0].items_created, report.accounts[0].items_updated) == (0, 1)
    assert after["title"] == SECOND["embed"]["external"]["title"]
    assert (after["id"], after["feed_time"], after["first_seen_at"]) == (
        before["id"],
        before["feed_time"],
        before["first_seen_at"],
    )
    assert world.store.state["acc-latimes"]["last_item_at"] == NOW  # no new item this time


async def test_an_older_share_arriving_late_does_not_replace_a_newer_card() -> None:
    world = World(latimes())
    world.post(recent("reshare_changed_headline", 10))
    await run(world)
    world.store.state["acc-latimes"].pop("read_through")
    world.post(recent("reshare_first", 120))
    report = await run(world)
    assert world.item("latimes", URL)["title"] == SECOND["embed"]["external"]["title"]
    assert (report.accounts[0].items_updated, report.accounts[0].posts_recorded) == (0, 1)


async def test_a_share_without_subhead_or_image_keeps_the_old_ones() -> None:
    world = World(latimes())
    bare = recent("reshare_changed_headline", 10)
    del bare["post"]["embed"]["external"]["thumb"]
    bare["post"]["embed"]["external"]["description"] = ""
    world.post(recent("reshare_first", 120), bare)
    await run(world)
    item = world.item("latimes", URL)
    assert item["title"] == SECOND["embed"]["external"]["title"]
    assert item["description"] == FIRST["embed"]["external"]["description"].strip()
    assert item["image_url"] == FIRST["embed"]["external"]["thumb"]


async def test_links_that_differ_only_in_form_are_one_story() -> None:
    world = World(latimes())
    base = "latimes.com/california/story/2026-12-07/quake"
    world.post(
        with_link(recent("reshare_first", 50, key="a"), f"https://www.{base}?utm_source=bsky"),
        with_link(recent("reshare_first", 40, key="b"), f"https://{base}/#comments"),
        with_link(recent("reshare_first", 30, key="c"), f"http://WWW.LATIMES.COM/{base[12:]}"),
        with_link(recent("reshare_first", 20, key="d"), f"https://{base}"),
    )
    report = await run(world)
    assert list(world.store.items) == [("src-latimes", f"https://{base}")]
    assert (report.accounts[0].items_created, report.accounts[0].posts_recorded) == (1, 4)


async def test_two_accounts_of_one_source_share_one_item() -> None:
    # Derived from recorded posts: no recorded pair of accounts of one source shared a story.
    main = account("plain_card", "wapo", "acc-wapo")
    opinions = account("quote_no_card", "wapo", "acc-wapo-opinions")
    world = World(main, opinions)
    echo = recent("plain_card", 5, key="echo")
    echo["post"]["author"] = entry("quote_no_card")["post"]["author"]
    echo["post"]["uri"] = f"at://{opinions.did}/app.bsky.feed.post/echo"
    world.post(recent("plain_card", 30), echo)
    report = await run(world)
    assert len(world.store.items) == 1
    assert {p["account_id"] for p in world.store.posts.values()} == {
        "acc-wapo",
        "acc-wapo-opinions",
    }
    assert sorted(a.items_created for a in report.accounts) == [0, 1]


async def test_two_sources_that_share_a_site_each_get_their_own_part() -> None:
    main = account("plain_card", "wapo", "acc-wapo")
    other = account("quote_no_card", "wapo-opinions", "acc-opinions")
    world = World(main, other)
    echo = recent("plain_card", 5, key="echo")
    echo["post"]["author"] = entry("quote_no_card")["post"]["author"]
    echo["post"]["uri"] = f"at://{other.did}/app.bsky.feed.post/echo"
    echo["post"]["embed"]["external"]["uri"] = "https://www.washingtonpost.com/opinions/a"
    world.store.registry["src-wapo-opinions"] = {
        "rules": (Rule("src-wapo-opinions", "washingtonpost.com", "/opinions"),)
    }
    world.post(recent("plain_card", 30), echo)
    await run(world)
    assert {key[0] for key in world.store.items} == {"src-wapo", "src-wapo-opinions"}


async def test_two_passes_at_once_end_with_one_item_and_no_duplicate_post() -> None:
    world = World(latimes())
    world.post(recent("reshare_first", 120), recent("reshare_changed_headline", 10))
    first, second = await asyncio.gather(run(world), run(world))
    assert len(world.store.items) == 1
    assert len(world.store.posts) == 2
    assert first.aborted is None
    assert second.aborted is None
    assert first.accounts[0].items_created + second.accounts[0].items_created == 1
