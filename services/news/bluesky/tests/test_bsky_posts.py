"""From post view to candidate or skip reason (research R2, R3, R7), on recorded posts."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from bsky_fakes import NOW, POSTS, did_of_fixture, entry
from news_reader_news_bluesky.posts import (
    MAX_DESCRIPTION,
    MAX_TEXT,
    MAX_TITLE,
    Candidate,
    Skip,
    did_of,
    entry_time,
    parse_entry,
    parse_post,
    post_time,
)


def parse(name: str, change: Any = None) -> Candidate | Skip:
    item = entry(name)
    if change:
        change(item["post"])
    return parse_entry(item, did_of_fixture(name) if name != "repost" else WAPO, NOW)


WAPO = did_of_fixture("plain_card")


def accepted(name: str, change: Any = None) -> Candidate:
    result = parse(name, change)
    assert isinstance(result, Candidate), result
    return result


def test_plain_card_is_accepted_with_card_fields_only() -> None:
    recorded = POSTS["plain_card"]["post"]
    card = recorded["embed"]["external"]
    post = accepted("plain_card")
    assert post.uri == recorded["uri"]
    assert post.author_did == WAPO
    assert post.link == card["uri"]
    assert post.title == card["title"]
    assert post.description == card["description"]
    assert post.image_url == card["thumb"]
    assert post.image_url is not None
    assert post.image_url.startswith("https://cdn.bsky.app/img/feed_thumbnail/plain/")
    assert post.text == recorded["record"]["text"]
    assert post.title != post.text  # the post's own words are never the headline
    assert (post.like_count, post.repost_count, post.reply_count, post.quote_count) == (
        recorded["likeCount"],
        recorded["repostCount"],
        recorded["replyCount"],
        recorded["quoteCount"],
    )
    assert post.posted_at == datetime.fromisoformat(recorded["record"]["createdAt"])


def test_missing_subhead_and_image_stay_empty() -> None:
    assert accepted("card_no_subhead").description is None
    assert accepted("card_no_image").image_url is None


def test_subhead_equal_to_the_headline_is_dropped() -> None:
    def same(post: dict[str, Any]) -> None:
        post["embed"]["external"]["description"] = "  " + post["embed"]["external"]["title"] + " "

    assert accepted("plain_card", same).description is None
    assert accepted("card_subhead_equals_title").title


@pytest.mark.parametrize(
    ("name", "reason"),
    [
        ("repost", Skip.repost),
        ("photo_link_in_text", Skip.no_link_card),
        ("video_link_in_text", Skip.no_link_card),
        ("photo_link_in_text_no_facet", Skip.no_link_card),
        ("quote_no_card", Skip.no_link),
    ],
)
def test_recorded_skips(name: str, reason: Skip) -> None:
    assert parse(name) == reason


def test_self_thread_reply_is_accepted_and_reply_to_another_account_is_not() -> None:
    assert accepted("self_reply_card").title

    def to_other(post: dict[str, Any]) -> None:
        post["record"]["reply"]["parent"]["uri"] = "at://did:plc:someoneelse/app.bsky.feed.post/1"

    assert parse("self_reply_card", to_other) == Skip.reply

    def broken(post: dict[str, Any]) -> None:
        post["record"]["reply"] = {"parent": "nonsense"}

    assert parse("self_reply_card", broken) == Skip.reply


def test_quote_post_with_its_own_card_is_accepted() -> None:
    # Derived from the recorded plain card: none of ~3,800 recorded posts quoted with a card.
    def quote(post: dict[str, Any]) -> None:
        post["embed"] = {
            "$type": "app.bsky.embed.recordWithMedia#view",
            "media": post["embed"],
            "record": {"record": {"uri": "at://did:plc:other/app.bsky.feed.post/9"}},
        }

    assert (
        accepted("plain_card", quote).title
        == POSTS["plain_card"]["post"]["embed"]["external"]["title"]
    )

    def no_media(post: dict[str, Any]) -> None:
        post["embed"] = {"$type": "app.bsky.embed.recordWithMedia#view", "media": None}

    assert parse("plain_card", no_media) == Skip.no_link
    assert parse("card_no_image", no_media) == Skip.no_link_card


def test_post_from_another_account_or_without_an_address_is_a_repost() -> None:
    assert parse_entry(entry("plain_card"), "did:plc:other", NOW) == Skip.repost
    assert parse_post({"author": "x"}, WAPO, NOW) == Skip.repost
    assert parse_entry({"post": None}, WAPO, NOW) == Skip.invalid_card


@pytest.mark.parametrize(
    "change",
    [
        lambda p: p["embed"]["external"].update(title="   "),
        lambda p: p["embed"]["external"].update(title=None),
        lambda p: p["embed"]["external"].update(uri="mailto:tips@example.com"),
        lambda p: p["embed"]["external"].update(uri=None),
    ],
)
def test_invalid_card(change: Any) -> None:
    assert parse("plain_card", change) == Skip.invalid_card


@pytest.mark.parametrize(
    "title",
    [
        "https://www.nytimes.com/2026/12/19/books/review/m-john-harrison-booker-prize-profile.html",
        "Client Challenge",
        "Just a moment...",
    ],
)
def test_a_card_title_that_is_no_headline_is_skipped(title: str) -> None:
    def set_title(post: dict[str, Any]) -> None:
        post["embed"]["external"].update(title=title, description="Please enable JavaScript.")

    assert parse("plain_card", set_title) == Skip.invalid_card


def test_a_real_headline_with_bot_check_words_is_accepted() -> None:
    def set_title(post: dict[str, Any]) -> None:
        post["embed"]["external"].update(title="Access Denied: How a Town Lost Its Water")

    assert accepted("plain_card", set_title).title == "Access Denied: How a Town Lost Its Water"


def test_a_link_on_the_last_line_of_the_title_is_dropped() -> None:
    def set_title(post: dict[str, Any]) -> None:
        post["embed"]["external"].update(
            title="Storm hits the coast\n\npoliti.co/4Ab1cDe", description="Storm hits the coast"
        )

    found = accepted("plain_card", set_title)
    assert (found.title, found.description) == ("Storm hits the coast", None)


def test_a_bot_check_title_above_a_link_is_skipped() -> None:
    def set_title(post: dict[str, Any]) -> None:
        post["embed"]["external"].update(title="Client Challenge\n\npoliti.co/4Ab1cDe")

    assert parse("plain_card", set_title) == Skip.invalid_card


def test_card_shapes_that_are_not_a_card() -> None:
    def no_external(post: dict[str, Any]) -> None:
        post["embed"] = {"$type": "app.bsky.embed.external#view", "external": "x"}

    def no_embed(post: dict[str, Any]) -> None:
        post["embed"] = None
        post["record"] = {
            "text": "read example.com/story now",
            "facets": ["x", {"features": ["y"]}],
        }

    def nothing(post: dict[str, Any]) -> None:
        post["embed"] = None
        post["record"] = None

    assert parse("card_no_image", no_external) == Skip.no_link_card
    assert parse("plain_card", no_embed) == Skip.no_link_card
    assert parse("plain_card", nothing) == Skip.no_link


def test_limits_cut_at_a_word() -> None:
    def long(post: dict[str, Any]) -> None:
        post["embed"]["external"]["title"] = "word " * 700
        post["embed"]["external"]["description"] = "x" * (MAX_DESCRIPTION + 50)
        post["record"]["text"] = "t" * (MAX_TEXT + 5)

    post = accepted("plain_card", long)
    assert len(post.title) <= MAX_TITLE
    assert post.title.endswith("word…")
    assert post.description is not None
    assert len(post.description) == MAX_DESCRIPTION
    assert post.description.endswith("…")
    assert len(post.text) == MAX_TEXT


def test_image_only_from_the_bluesky_image_host_and_odd_values_tolerated() -> None:
    def odd(post: dict[str, Any]) -> None:
        post["embed"]["external"]["thumb"] = "https://images.example.com/a.jpg"
        post["embed"]["external"]["description"] = 7
        post["record"]["text"] = None
        post["likeCount"] = -3
        post["repostCount"] = True
        post["replyCount"] = "many"

    post = accepted("plain_card", odd)
    assert post.image_url is None
    assert post.description is None
    assert post.text == ""
    assert (post.like_count, post.repost_count, post.reply_count) == (0, 0, 0)


def test_post_time_rules() -> None:
    indexed = NOW - timedelta(hours=1)
    stamp = indexed.isoformat()

    def at(created: Any) -> datetime:
        return post_time({"indexedAt": stamp, "record": {"createdAt": created}}, NOW)

    assert at((indexed - timedelta(minutes=5)).isoformat()) == indexed - timedelta(minutes=5)
    assert at((NOW + timedelta(hours=2)).isoformat()) == indexed  # in the future
    assert at((indexed - timedelta(hours=25)).isoformat()) == indexed  # backdated
    assert at("not a time") == indexed
    assert at(None) == indexed
    assert at("2026-12-09T20:59:00") == datetime(2026, 12, 9, 20, 59, tzinfo=UTC)  # no zone
    assert post_time({"record": "x"}, NOW) == NOW
    assert post_time({"indexedAt": (NOW + timedelta(hours=1)).isoformat()}, NOW) == NOW


def test_entry_time_uses_the_repost_time_for_a_repost() -> None:
    repost = entry("repost")
    assert entry_time(repost, NOW) == datetime.fromisoformat(repost["reason"]["indexedAt"])
    repost["reason"] = {"indexedAt": (NOW + timedelta(days=1)).isoformat()}
    assert entry_time(repost, NOW) == NOW
    repost["reason"] = {"indexedAt": None}
    assert entry_time(repost, NOW) == post_time(repost["post"], NOW)
    assert entry_time({"post": "x"}, NOW) is None


def test_did_of() -> None:
    assert did_of("at://did:plc:abc/app.bsky.feed.post/1") == "did:plc:abc"
    assert did_of("https://example.com/a") is None
    assert did_of("at://") is None
