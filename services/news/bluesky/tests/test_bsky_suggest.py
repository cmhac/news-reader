"""Counting where outlets' own posts link, for suggested domains (spec 124 US2)."""

from collections import Counter
from datetime import timedelta
from pathlib import Path

import pytest
from bsky_fakes import NOW, World
from news_reader_news_bluesky.api import BlueskyError
from news_reader_news_bluesky.ingest import FIRST_COUNTS
from news_reader_news_bluesky.rules import Rule, Rules
from news_reader_news_bluesky.suggest import general_sites, place_of
from test_bsky_ingest import run
from test_bsky_learning import known_since, later, outlet, post

RULES = Rules(
    [
        Rule("s1", "grist.org"),
        Rule("s1", "own.test"),
        Rule("s2", "times.test", "/climate"),
        Rule("s2", "paper.test"),
        Rule("s2", "paper.test", "/games"),
    ]
)


@pytest.mark.parametrize(
    ("url", "place"),
    [
        ("https://www.Magazine.test/Issues/fall?x=1", ("magazine.test", "/issues")),
        ("https://magazine.test/a-longer-story-name", ("magazine.test", "")),
        ("https://magazine.test/story", ("", "")),
        ("https://magazine.test/2026/12/story", ("magazine.test", "")),
        ("https://magazine.test", ("magazine.test", "")),
        ("https://times.test/world/a", ("times.test", "/world")),
        ("https://news.grist.org/a", ("", "")),
        ("https://times.test/climate/a", ("", "")),
        ("https://paper.test/athletic/a", ("paper.test", "/athletic")),
        ("https://paper.test/games/a", ("", "")),
        ("https://paper.test/2026/12/27/a", ("", "")),
        ("https://own.test/athletic/a", ("", "")),
        ("https://nyti.ms/a", ("", "")),
        ("https://sho.test/a", ("", "")),
        ("https://www.youtube.com/watch?v=a", ("youtube.com", "")),
        ("https://writer.substack.com/p/a", ("writer.substack.com", "/p")),
        ("https://localhost/a", ("", "")),
        ("not an address", ("", "")),
    ],
)
def test_place_of(url: str, place: tuple[str, str]) -> None:
    assert place_of(url, "s1", RULES, {"sho.test"}) == place


def test_the_reviewed_list_of_platforms_is_found(tmp_path: Path) -> None:
    assert "youtube.com" in general_sites()["video"]
    assert general_sites(tmp_path) == {}


async def test_a_clear_domain_is_added_and_its_past_week_arrives_in_the_next_pass() -> None:
    world = World(outlet(links_counted_at=NOW))
    known_since(world, 30)
    world.post(post("https://mag.test/2026/skipped", 5 * 24 * 60, "a"))
    world.store.clear = [Rule("src-grist", "mag.test")]
    report = await run(world)
    assert report.domains_added == ["mag.test (src-grist)"]
    assert "domains added mag.test (src-grist)" in report.render()
    platforms, publishing = world.store.platforms
    assert {"youtube.com", "substack.com"} <= platforms
    assert "substack.com" in publishing and "youtube.com" not in publishing
    assert not world.store.items
    report = await later(world)
    assert [url for _, url in world.store.items] == ["https://mag.test/2026/skipped"]
    assert "domains added" not in report.render()


async def test_no_domain_is_added_without_the_list_of_platforms_or_time_and_failures_are_said(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    world = World(outlet(links_counted_at=NOW))
    world.store.fail_on = {"add_clear_domains"}
    report = await run(world)
    assert report.aborted is None
    assert [e.message for e in world.store.errors] == ["add_clear_domains failed"]
    slow = World(outlet(links_counted_at=NOW))
    slow.bluesky.cost = 60
    await run(slow, budget=50)
    monkeypatch.setattr("news_reader_news_bluesky.ingest.general_sites", dict)
    bare = World(outlet(links_counted_at=NOW))
    await run(bare)
    assert "add_clear_domains" not in slow.store.writes + bare.store.writes


def counts(world: World, slug: str = "grist") -> dict[tuple[str, str], int]:
    found: Counter[tuple[str, str]] = Counter()
    for (source, _, host, section), posts in world.store.link_counts.items():
        if source == f"src-{slug}":
            found[(host, section)] += posts
    return dict(found)


async def test_the_past_month_is_counted_once_and_then_only_new_posts() -> None:
    world = World(outlet())
    world.store.short["https://bit.ly/m"] = "https://mag.test/issues/b"
    world.post(
        post("https://mag.test/issues/old", 40 * 24 * 60, "old"),
        post("https://mag.test/issues/a", 20 * 24 * 60, "a"),
        post("https://bit.ly/m", 60, "b"),
        post("https://bit.ly/unanswered", 50, "c"),
        post("https://grist.org/own", 40, "d"),
    )
    await run(world)
    assert counts(world) == {("mag.test", "/issues"): 2, ("", ""): 2}
    assert world.store.state["acc-grist"]["links_counted_at"] == NOW

    world.post(post("https://mag.test/issues/new", -5, "e"))
    await later(world)
    await later(world)
    assert counts(world)[("mag.test", "/issues")] == 3
    world.store.state["acc-grist"]["reread_requested_at"] = world.clock.now()
    await later(world)  # the week is read again and nothing counts twice
    assert counts(world)[("mag.test", "/issues")] == 3


async def test_a_short_link_that_answers_late_counts_where_it_leads() -> None:
    world = World(outlet(links_counted_at=NOW))
    known_since(world, 30)
    world.post(post("https://bit.ly/late", 10, "a"))
    await run(world)
    assert counts(world) == {}
    world.resolver.answers["https://bit.ly/late"] = "https://mag.test/issues/late"
    await later(world)
    assert counts(world) == {("mag.test", "/issues"): 1}


async def test_at_most_five_accounts_a_pass_are_counted_and_failures_are_tried_again() -> None:
    accounts = [outlet(f"o{n}", f"o{n}.test") for n in range(FIRST_COUNTS + 1)]
    world = World(*accounts)
    await run(world)
    done = [a.id for a in accounts if "links_counted_at" in world.store.state[a.id]]
    assert len(done) == FIRST_COUNTS

    failing = World(outlet())
    failing.bluesky.fail("count_feed", BlueskyError("502 from Bluesky", 502))
    report = await run(failing)
    assert report.accounts[0].status == "ok"
    assert "links_counted_at" not in failing.store.state["acc-grist"]
    failing.store.fail_on = {"count_links"}
    await later(failing)
    assert [e.message for e in failing.store.errors] == ["count_links failed"]
    failing.store.fail_on = set()
    await later(failing)
    assert "links_counted_at" in failing.store.state["acc-grist"]


async def test_the_first_pass_with_domain_rules_adds_the_past_weeks_skipped_stories() -> None:
    read = outlet(read_through=NOW - timedelta(minutes=5))  # read every pass before the rules
    world = World(read)
    world.store.registry["src-grist"] = {"keep_other_sites": True}
    world.post(
        post("https://mag.test/2026/older", 8 * 24 * 60, "a"),
        post("https://mag.test/2026/skipped", 6 * 24 * 60, "b"),
    )
    world.bluesky.fail("author_feed", BlueskyError("502 from Bluesky", 502))
    await run(world)
    assert "links_counted_at" not in world.store.state["acc-grist"]  # so the week isn't lost
    await later(world, 3600)
    assert [url for _, url in world.store.items] == ["https://mag.test/2026/skipped"]
    await later(world)
    reads = [since for name, (_, since) in world.bluesky.calls if name == "author_feed"]
    assert reads[1] == NOW + timedelta(hours=1) - timedelta(days=7)
    assert reads[2] > NOW - timedelta(days=2)  # and only once


async def test_no_time_left_leaves_the_first_count_for_later() -> None:
    world = World(outlet())
    world.bluesky.cost = 60
    await run(world, budget=50)
    assert "links_counted_at" not in world.store.state["acc-grist"]
