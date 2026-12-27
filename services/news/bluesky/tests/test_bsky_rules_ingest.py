"""Which official posts are kept, and under which outlet, by the outlets' domain rules (spec 124
US1), on a pass with fakes."""

import pytest
from bsky_fakes import NOW, World
from news_reader_news_bluesky.rules import Rule
from test_bsky_ingest import run
from test_bsky_learning import led, outlet, post, uri


def two(**grist: object) -> World:
    world = World(outlet(), outlet("times", "times.test"))
    world.store.registry["src-grist"] = grist
    return world


def homes(world: World) -> dict[str, str]:
    return {url: source for source, url in world.store.items}


async def test_a_second_domain_of_the_outlet_is_kept() -> None:
    world = two()
    world.store.rules = [Rule("src-grist", "gristmill.test")]
    world.post(
        post("https://www.gristmill.test/a", 20, "a"), post("https://no.test/2026/b", 10, "b")
    )
    report = await run(world)
    assert homes(world) == {"https://gristmill.test/a": "src-grist"}
    assert dict(report.accounts[0].skipped) == {"off_domain": 1}


async def test_a_story_is_filed_under_the_outlet_that_owns_its_address() -> None:
    world = two()
    world.store.rules = [Rule("src-grist", "times.test", "/climate")]
    world.post(
        post("https://times.test/climate/a", 30, "a", "times"),
        post("https://times.test/world/b", 20, "b"),
    )
    await run(world)
    assert homes(world) == {
        "https://times.test/climate/a": "src-grist",
        "https://times.test/world/b": "src-times",
    }
    assert world.store.posts[uri("b")]["account_id"] == "acc-grist"  # still that account's post


async def test_an_address_left_out_is_skipped() -> None:
    world = two()
    world.store.rules = [Rule("src-grist", "grist.org", "/ads", belongs=False)]
    world.post(post("https://grist.org/ads/a", 20, "a"), post("https://grist.org/adsorb", 10, "b"))
    await run(world)
    assert set(homes(world)) == {"https://grist.org/adsorb"}


async def test_the_site_of_a_paused_outlet_is_skipped() -> None:
    world = two()
    world.store.registry["src-times"] = {"active": False}
    world.post(post("https://times.test/world/b", 20, "b"))
    await run(world)
    assert homes(world) == {}
    assert world.store.skipped[uri("b")]["site"] == "times.test"


async def test_keep_other_sites_keeps_all_but_what_the_outlet_leaves_out() -> None:
    world = two(keep_other_sites=True)
    world.store.rules = [Rule("src-grist", "shop.test", belongs=False)]
    world.resolver.unknown["https://sho.test/x"] = led("https://magazine.test/long/read")
    world.post(
        post("https://elsewhere.test/long/a", 50, "a"),
        post("https://times.test/world/b", 40, "b"),
        post("https://shop.test/mug/c", 30, "c"),
        post("https://sho.test/x", 20, "d"),
        post("https://grist.org/e", 10, "e"),
    )
    await run(world)
    assert homes(world) == {
        "https://elsewhere.test/long/a": "src-grist",
        "https://times.test/world/b": "src-grist",
        "https://magazine.test/long/read": "src-grist",
        "https://grist.org/e": "src-grist",
    }
    assert "sho.test" not in world.store.services  # it did not lead to the outlet's own site


@pytest.mark.parametrize("target", ["https://times.test/world/b", "https://grist.org/b"])
async def test_a_waiting_short_link_is_filed_by_the_rules_too(target: str) -> None:
    world = two()
    link = "https://bit.ly/later"
    item = post(link, 20, "a")
    world.post(item)
    await run(world)
    assert uri("a") in world.store.pending
    world.resolver.answers[link] = target
    world.clock.elapsed += 600
    await run(world)
    assert homes(world) == {target: "src-times" if "times" in target else "src-grist"}
    # only a link to the outlet's own site teaches the service
    assert (("src-grist", "bit.ly") in world.store.outlet_links) is ("grist" in target)


async def test_a_handle_is_still_checked_against_the_account_only() -> None:
    world = two()
    world.store.rules = [Rule("src-grist", "gristmill.test")]
    assert world.store.accounts["acc-grist"].domain == "grist.org"
    assert world.store.accounts["acc-grist"].handle_checked_at == NOW
