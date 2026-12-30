"""From a trend's posts to articles and unknown sites (spec 141, research R3)."""

from datetime import timedelta
from typing import Any

import pytest
from bsky_fakes import NOW
from news_reader_news_bluesky.links import canonical
from news_reader_news_bluesky.trend_links import TrendLinks, read_links, short_addresses
from trends_fakes import card, outlet, post, quote

OUTLETS = {o.id: o for o in (outlet(1), outlet(2), outlet(3, active=False))}
STORY = "https://www.o1.test/news/storm?ref=x"


def read(*entries: dict[str, Any], **changes: Any) -> TrendLinks:
    from news_reader_news_bluesky.rules import Rules

    given: dict[str, Any] = {
        "rules": Rules(r for o in OUTLETS.values() for r in o.rules),
        "outlets": OUTLETS,
        "accounts": {"did:plc:src1": "src1", "did:plc:src2": "src2"},
        "services": {"sho.rt"},
        "resolved": {},
        "platforms": {"pics.test"},
        "now": NOW,
        **changes,
    }
    return read_links(entries, **given)


def test_two_people_make_a_headline_trusted() -> None:
    [one] = read(post("ann", card(STORY), ago=30)).articles
    assert not one.trusted
    [two] = read(post("ann", card(STORY), ago=30), post("bea", card(STORY), ago=5)).articles
    assert two.trusted
    assert two.row() == {
        "source_id": "src1",
        "url": "https://o1.test/news/storm",
        "title": "Storm hits the harbor",
        "description": "Rain all day",
        "image_url": None,
        "shared_at": (NOW - timedelta(minutes=30)).isoformat(),
        "trusted": True,
    }


def test_one_person_twice_is_one_person() -> None:
    [one] = read(post("ann", card(STORY), ago=30), post("ann", card(STORY), ago=5)).articles
    assert not one.trusted


def test_the_outlets_own_post_is_enough_and_its_words_win() -> None:
    [one] = read(
        post("ann", card(STORY, "Fake words"), ago=60),
        post("bea", card(STORY, "Fake words"), ago=50),
        post("src1", card(STORY, "Real words | Outlet 1"), ago=5),
    ).articles
    assert one.title == "Real words"
    assert one.trusted
    assert read(post("src2", card(STORY))).articles[0].trusted is False, (
        "another outlet is a person"
    )


def test_the_headline_most_people_have_wins() -> None:
    image = "https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:cat/abc"
    [one] = read(
        post("ann", card(STORY, "Odd words"), ago=60),
        post("bea", card(STORY, "Storm hits", description="Storm hits"), ago=50),
        post("cat", card(STORY, "Storm hits", thumb=image), ago=40),
        post("dan", card(STORY, "Storm hits", thumb="https://elsewhere.test/a.jpg"), ago=30),
    ).articles
    assert (one.title, one.description, one.image_url) == ("Storm hits", "Rain all day", image)


def test_people_hidden_from_signed_out_visitors_count_but_their_preview_is_not_used() -> None:
    [one] = read(
        post("ann", card(STORY, "Hers"), hidden=True), post("bea", card(STORY, "His"))
    ).articles
    assert (one.title, one.trusted) == ("His", True)
    [two] = read(
        post("ann", card(STORY), hidden=True), post("bea", card(STORY), hidden=True)
    ).articles
    assert (two.title, two.trusted) == (None, False)


@pytest.mark.parametrize("media", [False, True])
def test_a_quoted_link_is_shared_by_both(media: bool) -> None:
    [one] = read(quote("bea", post("ann", card(STORY), ago=30), media=media)).articles
    assert one.trusted
    assert one.shared_at == NOW - timedelta(minutes=30)
    [two] = read(quote("bea", post("ann", card(STORY), hidden=True))).articles
    assert two.title is None, "the preview is the quoted person's"


def test_posts_without_a_usable_link() -> None:
    broken = post("ann", card(STORY))
    del broken["post"]["author"]["did"]
    unlabelled = post("ann", card(STORY))
    unlabelled["post"]["author"]["labels"] = None
    no_writer = quote("bea", post("ann", card(STORY)))
    no_writer["post"]["embed"]["record"]["author"] = None
    odd_quote = quote("bea", post("ann", card(STORY)))
    odd_quote["post"]["embed"]["record"] = None
    found = read(
        {},
        {"post": "junk"},
        broken,
        no_writer,
        odd_quote,
        quote("bea", post("ann")),
        post("ann"),
        post("ann", card("not an address")),
        post("ann", {"$type": "app.bsky.embed.external#view", "external": {"title": "No link"}}),
        post("ann", card("https://o1.test/")),
        post("ann", card("https://o3.test/paused")),
    )
    assert found == TrendLinks()
    assert len(read(unlabelled).articles) == 1


def test_a_bot_check_title_is_no_headline() -> None:
    [one] = read(
        post("ann", card(STORY, "Just a moment...")), post("bea", card(STORY, ""))
    ).articles
    assert (one.title, one.trusted) == (None, False)


def test_a_link_on_the_last_line_of_the_title_is_dropped() -> None:
    [one] = read(post("src1", card(STORY, "Storm hits the harbor\n\npoliti.co/4Ab1cDe"))).articles
    assert (one.title, one.trusted) == ("Storm hits the harbor", True)


def test_an_old_story_is_left_out() -> None:
    old = read(post("ann", card("https://o1.test/2026/12/05/storm")))
    assert old.articles == []
    assert len(read(post("ann", card("https://o1.test/2026/12/07/storm"))).articles) == 1


def test_short_links_lead_where_they_are_known_to() -> None:
    short = post("ann", card("https://sho.rt/abc"))
    assert short_addresses([short, post("bea", card(STORY))], {"sho.rt"}) == {"https://sho.rt/abc"}
    assert read(short) == TrendLinks()
    [one] = read(short, resolved={"https://sho.rt/abc": STORY}).articles
    assert one.url == "https://o1.test/news/storm"


def test_unknown_sites() -> None:
    found = read(
        post("ann", card("https://www.ledger.test/a/long-story-name", "One")),
        post("bea", card("https://www.ledger.test/a/long-story-name", "Two")),
        post("bea", card("https://ledger.test/b/another-long-story", "Three")),
        post("bea", card("https://img.pics.test/b/another-long-story", "Four")),
        post("bea", card("https://nameless.test/b/another-long-story", "")),
        post("bea", card("https://tiny.test/abc", "Five")),
    )
    assert found.articles == []
    [site] = found.sites.values()
    assert (site.host, site.links, site.titles) == ("ledger.test", 2, ["One", "Three"])


def test_abc_news_keeps_the_storys_number() -> None:
    assert (
        canonical("https://abcnews.com/US/storm/story?id=123&x=1")
        == "https://abcnews.com/US/storm/story?id=123"
    )
    assert canonical("https://abcnews.go.com/US/story?id=1a") == "https://abcnews.go.com/US/story"
    assert canonical("https://o1.test/story?id=123") == "https://o1.test/story"
