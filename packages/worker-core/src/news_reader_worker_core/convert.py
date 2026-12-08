"""Pure conversion from a fetcher's raw item to an item ready to store."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from news_reader_contracts.generated.item_bluesky_repost_schema import ItemBlueskyRepost
from news_reader_contracts.generated.item_bluesky_schema import ItemBluesky
from news_reader_contracts.generated.item_news_schema import ItemNews
from news_reader_contracts.generated.item_newsletter_schema import ItemNewsletter
from news_reader_contracts.generated.item_schema import Item
from news_reader_contracts.generated.raw_item_schema import RawItem
from pydantic import ValidationError

__all__ = ["ConversionError", "ItemContext", "feed_time", "to_item"]


class ConversionError(ValueError):
    """The raw item could not become a valid item; `fields` names what failed."""

    def __init__(self, fields: list[str]) -> None:
        super().__init__("cannot convert raw item, invalid: " + ", ".join(fields))
        self.fields = fields


@dataclass(frozen=True)
class ItemContext:
    """What the pipeline knows about the item beyond what the fetcher saw."""

    now: datetime
    source_id: str | None = None
    feed_id: str | None = None
    owner_id: str | None = None
    sender_id: str | None = None


def _iso(moment: datetime) -> str:
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def feed_time(published_at: str | None, first_seen_at: datetime) -> datetime:
    """The single sort key: the publish time, or first-seen when unknown, never later than first-seen."""
    if published_at is None:
        return first_seen_at
    return min(datetime.fromisoformat(published_at), first_seen_at)


# Fields a raw newsletter carries only to fill the newsletter body, not the item.
_RAW_ONLY = ("sender_address", "html")


def to_item(raw: RawItem, context: ItemContext) -> Item:
    data: dict[str, Any] = raw.root.model_dump(mode="json")
    for key in _RAW_ONLY:
        data.pop(key, None)
    data["first_seen_at"] = _iso(context.now)
    data["feed_time"] = _iso(feed_time(data.get("published_at"), context.now))
    platform = data["platform"]
    model: type[ItemNews | ItemNewsletter | ItemBluesky | ItemBlueskyRepost]
    if platform == "news":
        data["source_id"] = context.source_id
        data["feed_id"] = context.feed_id
        model = ItemNews
    elif platform == "newsletter":
        data["owner_id"] = context.owner_id
        data["sender_id"] = context.sender_id
        model = ItemNewsletter
    else:
        model = ItemBlueskyRepost if data["post_kind"] == "repost" else ItemBluesky
    try:
        # Validated as JSON in strict mode, the same way the shared fixtures are checked.
        return Item(root=model.model_validate_json(json.dumps(data), strict=True))
    except ValidationError as error:
        names = sorted({str(e["loc"][-1]) for e in error.errors() if e["loc"]})
        raise ConversionError(names) from error
