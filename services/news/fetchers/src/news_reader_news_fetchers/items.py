"""Build a validated raw news item from the few fields every adapter reads."""

from __future__ import annotations

from datetime import datetime

from news_reader_contracts.generated.raw_item_schema import RawItem
from pydantic import ValidationError

from .dates import parse_published
from .links import normalise_link
from .text import plain_summary, plain_title


def build_raw_item(
    *,
    title: str | None,
    href: str | None,
    base: str | None,
    summary: str | None,
    published: str | None,
    image: str | None,
    now: datetime,
) -> RawItem | None:
    """None when the entry has no usable link or headline, or fails the contract."""
    link = normalise_link(href, base) if href else None
    headline = plain_title(title)
    if link is None or headline is None:
        return None
    picture = normalise_link(image, base) if image else None
    try:
        return RawItem.model_validate(
            {
                "platform": "news",
                "external_id": link,
                "url": link,
                "title": headline,
                "description": plain_summary(summary),
                "image_url": picture,
                "published_at": parse_published(published, now),
            }
        )
    except ValidationError:
        return None
