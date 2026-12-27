"""Learning short-link services from outlets' own accounts, bringing back missed stories, and the
week's record of skipped links (spec 123), on a pass with fakes."""

from dataclasses import replace
from datetime import datetime, timedelta
from typing import Any

import pytest
from bsky_fakes import NOW, World, entry, load, moved
from news_reader_news_bluesky.api import BlueskyError
from news_reader_news_bluesky.ingest import RECOVERY_LINKS, UNKNOWN_LIMIT
from news_reader_news_bluesky.links import canonical, site_of
from news_reader_news_bluesky.services import OutletLink
from news_reader_news_bluesky.shortlinks import Answer, Outcome
from news_reader_news_bluesky.store import Account
from test_bsky_ingest import run

UNKNOWN = load("unknown_services.json")
PASS = 600.0  # seconds between passes
DAY = 24 * 60


def outlet(slug: str = "grist", domain: str = "grist.org", **changes: Any) -> Account:
    made = Account(
        id=f"acc-{slug}",
        source_id=f"src-{slug}",
        source_slug=slug,
        domain=domain,
        did=f"did:plc:{slug}",
        handle=domain,
        handle_checked_at=NOW,
    )
    return replace(made, **changes)


def post(link: str, minutes_ago: float, key: str, slug: str = "grist") -> dict[str, Any]:
    item = moved(entry("plain_card"), minutes_ago=minutes_ago)
    item["post"]["author"]["did"] = f"did:plc:{slug}"
    item["post"]["uri"] = uri(key, slug)
    item["post"]["embed"]["external"]["uri"] = link
    return item


def uri(key: str, slug: str = "grist") -> str:
    return f"at://did:plc:{slug}/app.bsky.feed.post/{key}"


def led(url: str) -> Answer:
    return Answer(Outcome.led, url)


PAGE, DOWN = Answer(Outcome.page), Answer(Outcome.failed)


def urls(world: World, slug: str = "grist") -> set[str]:
    return {url for source, url in world.store.items if source == f"src-{slug}"}


def known_since(world: World, minutes_ago: float) -> None:
    """The account was last read then, so older posts are old news to it."""
    for one in world.store.accounts.values():
        world.store.state[one.id]["read_through"] = NOW - timedelta(minutes=minutes_ago)


async def later(world: World, seconds: float = PASS) -> Any:
    world.clock.elapsed += seconds
    return await run(world)


# US1: learning -------------------------------------------------------------------------------


@pytest.mark.parametrize("service", UNKNOWN, ids=lambda s: s["domain"])
async def test_a_story_behind_each_missing_service_arrives(service: dict[str, Any]) -> None:
    link, target = service["chain"][0][0], service["chain"][-1][2]
    world = World(outlet(domain=service["domain"]))
    world.resolver.unknown[link] = led(target)
    world.post(post(link, 20, "a"))
    report = await run(world)
    assert urls(world) == {canonical(target)}
    host = site_of(link)
    assert world.store.services == {host: "general" if host in ("dlvr.it", "ow.ly") else "own"}
    row = world.store.outlet_links[("src-grist", host or "")]
    assert (row.state, row.links) == ("confirmed", (link,))
    assert world.resolver.asked == [link]
    assert report.accounts[0].posts_seen == 1
    assert dict(report.accounts[0].skipped) == {}
    assert world.store.skipped == {}
    assert f"services learned {host}; set aside none" in report.render()


async def test_a_learned_service_is_followed_for_every_outlet_and_becomes_general() -> None:
    world = World(outlet(), outlet("two", "two.test"))
    world.store.services["sho.test"] = "own"
    world.store.outlet_links[("src-grist", "sho.test")] = OutletLink(
        "src-grist", "sho.test", "confirmed", ("https://sho.test/z",)
    )
    world.resolver.answers["https://sho.test/a"] = "https://two.test/story"
    world.post(post("https://sho.test/a", 20, "a", "two"))
    await run(world)
    assert urls(world, "two") == {"https://two.test/story"}
    assert world.resolver.asked == []  # known, so it is followed and not asked about
    assert world.store.services == {"sho.test": "general"}


async def test_a_starting_service_is_noted_for_the_outlet_without_reading_again() -> None:
    world = World(outlet())
    world.resolver.answers["https://bit.ly/a"] = "https://grist.org/story"
    world.post(post("https://bit.ly/a", 20, "a"))
    report = await run(world)
    assert world.store.outlet_links[("src-grist", "bit.ly")].state == "confirmed"
    assert world.store.state["acc-grist"].get("reread_requested_at") is None
    assert [name for name, _ in world.bluesky.calls].count("author_feed") == 1
    assert "services learned" not in report.render()


@pytest.mark.parametrize(
    "link",
    [
        "https://example.org/2026/a-long-story",
        "https://example.org/about?x=1",
        "https://127.0.0.1/a",
        "https://other.test/ab",  # the site of an outlet that is paused
    ],
)
async def test_other_addresses_are_skipped_and_never_asked(link: str) -> None:
    world = World(outlet())
    world.store.other_domains = ["other.test"]
    world.store.registry["src-other.test"] = {"active": False}
    world.post(post(link, 20, "a"))
    report = await run(world)
    assert world.resolver.asked == world.resolver.calls == []
    assert urls(world) == set()
    assert dict(report.accounts[0].skipped) == {"off_domain": 1}
    assert world.store.outlet_links == {}


async def test_a_page_is_never_asked_again() -> None:
    world = World(outlet())
    for name in ("about", "team", "jobs"):
        world.resolver.unknown[f"https://example.org/{name}"] = PAGE
    world.post(
        post("https://example.org/about", 20, "a"), post("https://example.org/team", 10, "b")
    )
    report = await run(world)
    world.post(post("https://example.org/jobs", -5, "c"))
    await later(world)
    assert len(world.resolver.asked) == 1
    assert world.store.outlet_links[("src-grist", "example.org")].state == "set_aside"
    assert "set aside example.org" in report.render()


async def test_three_links_that_lead_elsewhere_set_a_service_aside() -> None:
    world = World(outlet())
    links = [f"https://sho.test/{n}" for n in range(5)]
    for link in links:
        world.resolver.unknown[link] = led("https://partner.test/2026/podcast/one")
    world.post(*(post(link, 60 - n, f"k{n}") for n, link in enumerate(links)))
    await run(world)
    assert len(world.resolver.asked) == 2
    await later(world)
    assert len(world.resolver.asked) == 2  # the last try waits
    await later(world, 6 * 3600)
    assert len(set(world.resolver.asked)) == 3
    assert world.store.outlet_links[("src-grist", "sho.test")].state == "set_aside"
    await later(world, 7 * 3600)
    assert len(world.resolver.asked) == 3
    assert set(world.store.short) == set(world.resolver.asked)  # never asked twice


async def test_a_second_unknown_service_is_not_saved_as_the_answer() -> None:
    world = World(outlet())
    world.resolver.unknown["https://sho.test/a"] = led("https://new.test/b")
    world.post(post("https://sho.test/a", 20, "a"))
    await run(world)
    assert world.store.short == {}


async def test_one_pass_asks_at_most_ten_addresses_and_loses_none() -> None:
    world = World(outlet())
    links = [f"https://s{n}.test/a" for n in range(UNKNOWN_LIMIT + 2)]
    for link in links:
        world.resolver.unknown[link] = PAGE
    world.post(*(post(link, 60 - n, f"k{n}") for n, link in enumerate(links)))
    await run(world)
    assert len(world.resolver.asked) == UNKNOWN_LIMIT
    assert len(world.store.skipped) == UNKNOWN_LIMIT  # the others are not judged yet
    assert world.store.state["acc-grist"]["reread_requested_at"] is not None
    await later(world)
    assert sorted(world.resolver.asked) == sorted(links)
    assert len(world.store.skipped) == len(links)
    assert world.store.state["acc-grist"]["reread_requested_at"] is None


async def test_nothing_is_asked_once_the_time_is_up() -> None:
    world = World(outlet())
    world.bluesky.cost = 50
    world.post(post("https://sho.test/a", 20, "a"))
    await run(world, budget=40)
    assert world.resolver.asked == []


async def test_a_dry_run_learns_nothing() -> None:
    world = World(outlet())
    world.resolver.unknown["https://sho.test/a"] = led("https://grist.org/story")
    world.resolver.unknown["https://page.test/a"] = PAGE
    world.post(
        post("https://page.test/a", 30, "p"),
        post("https://sho.test/a", 20, "a"),
        post("https://page.test/2026/story", 10, "b"),
    )
    world.store.state["acc-grist"]["reread_requested_at"] = NOW
    world.store.outlet_links[("src-grist", "wait.test")] = OutletLink(
        "src-grist", "wait.test", check_requested_at=NOW
    )
    world.store.skipped[uri("w")] = {
        "uri": uri("w"),
        "account_id": "acc-grist",
        "url": "https://wait.test/a",
        "site": "wait.test",
        "reason": "off_domain",
        "posted_at": (NOW - timedelta(days=3)).isoformat(),
    }
    report = await run(world, dry_run=True)
    assert report.accounts[0].items_created == 1
    assert "https://wait.test/a" in world.resolver.asked
    assert world.store.writes == []


# US2: the past week comes back ---------------------------------------------------------------


async def test_a_learned_service_brings_back_the_week_at_the_original_times() -> None:
    world = World(outlet())
    for n in range(4):
        world.resolver.unknown[f"https://sho.test/{n}"] = led(f"https://grist.org/{n}")
    world.post(
        post("https://sho.test/3", 8 * DAY, "too-old"),
        post("https://sho.test/2", 6 * DAY, "c"),
        post("https://sho.test/1", 2 * DAY, "b"),
        post("https://grist.org/kept", 90, "k"),
        post("https://sho.test/0", 20, "a"),
    )
    known_since(world, 60)
    report = await run(world)
    assert urls(world) == {f"https://grist.org/{n}" for n in (0, 1, 2, "kept")}
    assert world.item("grist", "https://grist.org/2")["feed_time"] == NOW - timedelta(days=6)
    assert world.resolver.asked == ["https://sho.test/0"]
    assert report.accounts[0].posts_seen == 1  # the older posts were counted when first read
    assert world.store.state["acc-grist"]["reread_requested_at"] is None

    before = {k: dict(v) for k, v in world.store.items.items()}
    await later(world)
    assert world.store.items == before


async def test_an_outage_is_tried_again_with_another_link_and_then_recovered() -> None:
    world = World(outlet())
    links = [f"https://sho.test/{n}" for n in range(3)]
    world.post(*(post(link, 60 - n, f"k{n}") for n, link in enumerate(links)))
    await run(world)
    assert len(world.resolver.asked) == 1  # one failure a pass
    assert len(world.store.skipped) == 3
    for n, link in enumerate(links):
        world.resolver.unknown[link] = led(f"https://grist.org/{n}")
    await later(world)
    assert len(set(world.resolver.asked)) == 2
    assert urls(world) == {f"https://grist.org/{n}" for n in range(3)}
    assert world.item("grist", "https://grist.org/0")["feed_time"] == NOW - timedelta(minutes=60)
    assert world.store.skipped == {}


async def test_the_release_reads_every_account_once() -> None:
    world = World(outlet())
    known_since(world, 60)
    world.store.state["acc-grist"]["reread_requested_at"] = NOW - timedelta(minutes=5)
    world.post(
        post("https://example.org/2026/story", 4 * DAY, "s"),
        post("https://grist.org/a", 3 * DAY, "a"),
    )
    report = await run(world)
    assert urls(world) == {"https://grist.org/a"}
    assert set(world.store.skipped) == {uri("s")}
    assert report.accounts[0].posts_seen == 0  # both were counted when they were first read
    assert dict(report.accounts[0].skipped) == {}
    await later(world)
    starts = [since for name, (_, since) in world.bluesky.calls if name == "author_feed"]
    assert starts[0] == NOW - timedelta(days=7)
    assert starts[1] > NOW - timedelta(days=2)


async def test_a_new_account_starts_with_its_past_week() -> None:
    world = World(outlet(read_through=None, links_counted_at=None))
    world.post(
        post("https://grist.org/older", 8 * DAY, "x"),
        post("https://grist.org/old", 6 * DAY, "o"),
        post("https://grist.org/a", 60, "a"),
    )
    await run(world)
    assert urls(world) == {"https://grist.org/old", "https://grist.org/a"}
    old = world.store.items[("src-grist", "https://grist.org/old")]
    assert old["feed_time"] == NOW - timedelta(minutes=6 * DAY)  # its own time, not now
    await later(world)
    starts = [since for name, (_, since) in world.bluesky.calls if name == "author_feed"]
    assert starts[-1] > NOW - timedelta(days=2)  # only the first read goes back that far


async def test_a_failed_read_keeps_the_mark() -> None:
    world = World(outlet(reread_requested_at=NOW - timedelta(minutes=5)))
    world.store.state["acc-grist"]["reread_requested_at"] = NOW - timedelta(minutes=5)
    world.bluesky.fail("author_feed", BlueskyError("502 from Bluesky", 502))
    await run(world)
    assert world.store.state["acc-grist"]["reread_requested_at"] == NOW - timedelta(minutes=5)


async def test_a_long_week_of_short_links_is_followed_over_several_passes() -> None:
    world = World(outlet())
    known_since(world, 60)
    world.store.state["acc-grist"]["reread_requested_at"] = NOW
    total = RECOVERY_LINKS + 5
    for n in range(total):
        world.resolver.answers[f"https://bit.ly/{n}"] = f"https://grist.org/{n}"
    world.post(*(post(f"https://bit.ly/{n}", 5000 - n, f"k{n}") for n in range(total)))
    await run(world)
    assert len(urls(world)) == RECOVERY_LINKS
    await later(world)
    assert len(urls(world)) == total
    assert len(world.resolver.calls) == total
    assert world.store.state["acc-grist"]["reread_requested_at"] is None


async def test_the_other_accounts_of_the_outlet_are_read_again_too() -> None:
    second = outlet(
        "sports",
        "grist.org",
        source_id="src-grist",
        handle="sports.grist.org",
        links_counted_at=NOW,
    )
    world = World(second, outlet(links_counted_at=NOW))
    known_since(world, 60)
    world.resolver.unknown["https://sho.test/a"] = led("https://grist.org/a")
    world.resolver.answers["https://sho.test/b"] = "https://grist.org/b"
    world.post(
        post("https://sho.test/a", 20, "a"), post("https://sho.test/b", 2 * DAY, "b", "sports")
    )
    await run(world)
    assert urls(world) == {"https://grist.org/a"}
    await later(world)
    assert urls(world) == {"https://grist.org/a", "https://grist.org/b"}


# US3: the record behind the warning, and Check again -------------------------------------------


async def test_a_skipped_link_is_recorded_without_the_posts_words() -> None:
    world = World(outlet())
    world.resolver.answers["https://bit.ly/a"] = "https://www.partner.test/2026/story"
    world.post(
        post("https://bit.ly/a", 20, "a"),
        post("https://sho.test/b", 10, "b"),
        post("https://example.org/a b", 5, "c"),  # the database would refuse this address
    )
    await run(world)
    assert world.store.skipped == {
        uri("a"): {
            "uri": uri("a"),
            "account_id": "acc-grist",
            "url": "https://bit.ly/a",
            "site": "partner.test",
            "reason": "off_domain",
            "posted_at": (NOW - timedelta(minutes=20)).isoformat(),
        },
        uri("b"): {
            "uri": uri("b"),
            "account_id": "acc-grist",
            "url": "https://sho.test/b",
            "site": "sho.test",
            "reason": "off_domain",
            "posted_at": (NOW - timedelta(minutes=10)).isoformat(),
        },
    }
    await later(world, 8 * DAY * 60)
    assert world.store.skipped == {}


async def test_a_known_service_that_never_answers_is_recorded_after_a_day() -> None:
    world = World(outlet())
    world.post(post("https://bit.ly/a", 20, "a"), post("https://bit.ly/b", 10, "b"))
    await run(world)
    assert world.store.skipped == {}
    world.resolver.answers["https://bit.ly/b"] = "https://partner.test/2026/story"
    await later(world)
    assert [(r["site"], r["reason"]) for r in world.store.skipped.values()] == [
        ("partner.test", "off_domain")
    ]
    await later(world, 25 * 3600)
    row = world.store.skipped[uri("a")]
    assert (row["site"], row["reason"]) == ("bit.ly", "unresolved_link")
    assert datetime.fromisoformat(row["posted_at"]) == NOW


async def test_check_again_asks_about_a_link_from_the_week() -> None:
    world = World(outlet())
    known_since(world, 60)
    old = "https://sho.test/a"
    world.store.skipped[uri("a")] = {
        "uri": uri("a"),
        "account_id": "acc-grist",
        "url": old,
        "site": "sho.test",
        "reason": "off_domain",
        "posted_at": (NOW - timedelta(days=3)).isoformat(),
    }
    world.store.outlet_links[("src-grist", "sho.test")] = OutletLink(
        "src-grist", "sho.test", check_requested_at=NOW
    )
    world.resolver.unknown[old] = led("https://grist.org/a")
    world.post(post(old, 3 * DAY, "a"))
    await run(world)
    assert urls(world) == {"https://grist.org/a"}
    assert world.store.skipped == {}
    assert world.store.outlet_links[("src-grist", "sho.test")].state == "confirmed"


async def test_check_again_ends_when_there_is_nothing_to_ask() -> None:
    world = World(outlet())
    key = ("src-grist", "sho.test")
    world.store.outlet_links[key] = OutletLink("src-grist", "sho.test", check_requested_at=NOW)
    other = OutletLink("src-elsewhere", "sho.test", check_requested_at=NOW)
    world.store.outlet_links[("src-elsewhere", "sho.test")] = other
    await run(world)
    assert world.store.outlet_links[("src-elsewhere", "sho.test")] == other  # not read this time
    row = world.store.outlet_links[key]
    assert (row.state, row.check_requested_at) == ("checking", None)
    assert world.resolver.asked == []


async def test_check_again_waits_when_the_pass_has_asked_enough() -> None:
    first, second = outlet("aaa", "aaa.test"), outlet()
    world = World(first, second)
    for n in range(UNKNOWN_LIMIT):
        world.post(post(f"https://s{n}.test/a", 60 - n, f"k{n}", "aaa"))
    key = ("src-grist", "sho.test")
    world.store.outlet_links[key] = OutletLink("src-grist", "sho.test", check_requested_at=NOW)
    world.store.skipped[uri("a")] = {
        "uri": uri("a"),
        "account_id": "acc-grist",
        "url": "https://sho.test/a",
        "site": "sho.test",
        "reason": "off_domain",
        "posted_at": (NOW - timedelta(days=3)).isoformat(),
    }
    await run(world)
    assert world.store.outlet_links[key].check_requested_at == NOW
    await later(world)
    assert "https://sho.test/a" in world.resolver.asked
