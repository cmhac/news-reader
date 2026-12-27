"""Counting where outlets' own posts link, for suggested domains (spec 124 US2)."""

from collections import Counter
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
        ("https://magazine.test/story", ("magazine.test", "")),
        ("https://magazine.test/story/", ("magazine.test", "")),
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
        ("https://www.youtube.com/watch/a", ("", "")),
        ("https://m.youtube.com/watch/a", ("", "")),
        ("https://localhost/a", ("", "")),
        ("not an address", ("", "")),
    ],
)
def test_place_of(url: str, place: tuple[str, str]) -> None:
    assert place_of(url, "s1", RULES, {"sho.test"}, general_sites()) == place


def test_without_the_reviewed_list_no_site_is_general(tmp_path: Path) -> None:
    assert general_sites(tmp_path) == frozenset()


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


async def test_no_time_left_leaves_the_first_count_for_later() -> None:
    world = World(outlet())
    world.bluesky.cost = 60
    await run(world, budget=50)
    assert "links_counted_at" not in world.store.state["acc-grist"]
