from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

import pytest
from news_reader_contracts.generated.item_bluesky_repost_schema import ItemBlueskyRepost
from news_reader_contracts.generated.item_bluesky_schema import ItemBluesky
from news_reader_contracts.generated.item_news_schema import ItemNews
from news_reader_contracts.generated.item_newsletter_schema import ItemNewsletter
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_worker_core import ConversionError, ItemContext, feed_time, to_item

NOW = datetime(2026, 12, 8, 14, 0, 0, tzinfo=UTC)
SOURCE = "11111111-1111-4111-8111-111111111111"
FEED = "22222222-2222-4222-8222-222222222222"
OWNER = "33333333-3333-4333-8333-333333333333"
SENDER = "44444444-4444-4444-8444-444444444444"
DID = "did:plc:abcdefghijklmnop"


def raw(**fields: Any) -> RawItem:
    return RawItem.model_validate_json(json.dumps(fields), strict=True)


NEWS = {
    "platform": "news",
    "external_id": "g1",
    "url": "https://news.example.test/a",
    "title": "Headline",
}


def test_news_item_gets_source_feed_and_times() -> None:
    item = to_item(
        raw(**NEWS, published_at="2026-12-08T13:00:00Z"),
        ItemContext(now=NOW, source_id=SOURCE, feed_id=FEED),
    )
    assert isinstance(item.root, ItemNews)
    assert item.root.source_id == SOURCE and item.root.feed_id == FEED
    assert item.root.first_seen_at == "2026-12-08T14:00:00.000000Z"
    assert item.root.feed_time == "2026-12-08T13:00:00.000000Z"


def test_news_without_a_publish_time_uses_first_seen() -> None:
    item = to_item(raw(**NEWS), ItemContext(now=NOW, source_id=SOURCE))
    assert isinstance(item.root, ItemNews)
    assert item.root.feed_time == item.root.first_seen_at
    assert item.root.feed_id is None


def test_a_future_publish_time_is_capped_at_first_seen() -> None:
    item = to_item(
        raw(**NEWS, published_at="2026-12-09T09:00:00+00:00"),
        ItemContext(now=NOW, source_id=SOURCE),
    )
    assert isinstance(item.root, ItemNews)
    assert item.root.feed_time == item.root.first_seen_at


def test_feed_time_handles_offsets() -> None:
    assert feed_time("2026-12-08T08:00:00-05:00", NOW) == datetime(2026, 12, 8, 13, 0, tzinfo=UTC)
    assert feed_time(None, NOW) == NOW


def test_newsletter_item_drops_raw_only_fields_and_takes_owner_and_sender() -> None:
    item = to_item(
        raw(
            platform="newsletter",
            external_id="m1",
            url="https://news.example.test/n",
            title="Subject",
            sender_address="a@letters.example.test",
            html="<p>x</p>",
        ),
        ItemContext(now=NOW, owner_id=OWNER, sender_id=SENDER),
    )
    assert isinstance(item.root, ItemNewsletter)
    assert item.root.owner_id == OWNER and item.root.sender_id == SENDER


def test_bluesky_original_and_repost() -> None:
    base = {
        "platform": "bluesky",
        "external_id": "at://x/1",
        "url": "https://bsky.app/profile/x/post/1",
        "title": "hello",
        "author_did": DID,
        "author_handle": "w.bsky.social",
    }
    original = to_item(raw(**base, post_kind="original"), ItemContext(now=NOW))
    assert isinstance(original.root, ItemBluesky)
    repost = to_item(
        raw(
            **base,
            post_kind="repost",
            reposter_did="did:plc:friend12345",
            reposter_handle="f.bsky.social",
        ),
        ItemContext(now=NOW),
    )
    assert isinstance(repost.root, ItemBlueskyRepost)


def test_a_news_item_without_a_source_is_refused_naming_the_field() -> None:
    with pytest.raises(ConversionError) as caught:
        to_item(raw(**NEWS), ItemContext(now=NOW))
    assert caught.value.fields == ["source_id"]
    assert "source_id" in str(caught.value)


def test_a_newsletter_without_owner_or_sender_names_both() -> None:
    newsletter = raw(
        platform="newsletter",
        external_id="m1",
        url="https://news.example.test/n",
        title="Subject",
        sender_address="a@letters.example.test",
        html="<p>x</p>",
    )
    with pytest.raises(ConversionError) as caught:
        to_item(newsletter, ItemContext(now=NOW))
    assert caught.value.fields == ["owner_id", "sender_id"]


def test_a_repost_without_a_reposter_is_refused() -> None:
    with pytest.raises(ConversionError):
        to_item(
            raw(
                platform="bluesky",
                external_id="at://x/1",
                url="https://bsky.app/profile/x/post/1",
                title="hello",
                author_did=DID,
                author_handle="w.bsky.social",
                post_kind="repost",
            ),
            ItemContext(now=NOW),
        )
