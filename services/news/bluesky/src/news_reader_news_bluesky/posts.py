"""From a Bluesky post view to a story candidate or the reason it is skipped (research R2, R3, R7)."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Any

from .links import host_of
from .titles import unusable_title, without_link_line

__all__ = [
    "IMAGE_HOST",
    "MAX_DESCRIPTION",
    "MAX_TEXT",
    "MAX_TITLE",
    "Candidate",
    "Skip",
    "card_of",
    "cut",
    "did_of",
    "entry_time",
    "parse_entry",
    "parse_post",
    "post_time",
    "when",
]

MAX_TITLE = 3000
MAX_DESCRIPTION = 1000
MAX_TEXT = 3000
IMAGE_HOST = "cdn.bsky.app"
_EXTERNAL = "app.bsky.embed.external#view"
_WITH_MEDIA = "app.bsky.embed.recordWithMedia#view"
_LINK_FACET = "app.bsky.richtext.facet#link"
_WEB_ADDRESS = re.compile(r"https?://\S+|\b[\w-]+(\.[\w-]+)+/\S+", re.IGNORECASE)
_SKEW = timedelta(hours=24)


class Skip(StrEnum):
    repost = "repost"
    reply = "reply"
    no_link = "no_link"
    no_link_card = "no_link_card"
    invalid_card = "invalid_card"
    off_domain = "off_domain"
    unresolved_link = "unresolved_link"


@dataclass(frozen=True)
class Candidate:
    """An accepted post before its link is resolved."""

    uri: str
    author_did: str
    posted_at: datetime
    text: str
    link: str
    title: str
    description: str | None
    image_url: str | None
    like_count: int = 0
    repost_count: int = 0
    reply_count: int = 0
    quote_count: int = 0


def did_of(uri: str) -> str | None:
    """The account identifier inside an `at://did/collection/key` address."""
    parts = uri.split("/")
    return parts[2] if len(parts) >= 3 and parts[0] == "at:" and parts[2] else None


def when(value: Any) -> datetime | None:
    """A time from Bluesky's text form; None when it is not one."""
    if not isinstance(value, str):
        return None
    try:
        moment = datetime.fromisoformat(value)
    except ValueError:
        return None
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)


def post_time(post: dict[str, Any], now: datetime) -> datetime:
    """The post's stated time, unless it is in the future or more than 24 hours before Bluesky
    first saw the post; then the time Bluesky first saw it. Never later than now."""
    indexed = when(post.get("indexedAt")) or now
    record = post.get("record")
    created = when(record.get("createdAt")) if isinstance(record, dict) else None
    if created is None or created > now or created < indexed - _SKEW:
        created = indexed
    return min(created, now)


def cut(text: str, limit: int) -> str:
    """Cut at a word boundary inside the limit, ending with an ellipsis."""
    if len(text) <= limit:
        return text
    head = text[: limit - 1]
    space = head.rfind(" ")
    if space > 0:
        head = head[:space]
    return head.rstrip() + "…"


def _count(post: dict[str, Any], key: str) -> int:
    value = post.get(key)
    return value if isinstance(value, int) and not isinstance(value, bool) and value >= 0 else 0


def card_of(embed: Any) -> dict[str, Any] | None:
    if not isinstance(embed, dict):
        return None
    if embed.get("$type") == _WITH_MEDIA:
        embed = embed.get("media")
        if not isinstance(embed, dict):
            return None
    if embed.get("$type") != _EXTERNAL:
        return None
    external = embed.get("external")
    return external if isinstance(external, dict) else None


def _has_link(record: dict[str, Any]) -> bool:
    for facet in record.get("facets") or []:
        features = facet.get("features") if isinstance(facet, dict) else None
        for feature in features or []:
            if isinstance(feature, dict) and feature.get("$type") == _LINK_FACET:
                return True
    text = record.get("text")
    return isinstance(text, str) and _WEB_ADDRESS.search(text) is not None


def parse_post(post: dict[str, Any], account_did: str, now: datetime) -> Candidate | Skip:
    """Decide one post view. The post's own text is never used as a headline, and nothing is
    looked up to fill a missing card, headline, subhead or image (spec FR-010)."""
    uri = post.get("uri")
    author = post.get("author")
    author_did = author.get("did") if isinstance(author, dict) else None
    if not isinstance(uri, str) or author_did != account_did or did_of(uri) != account_did:
        return Skip.repost
    raw = post.get("record")
    record: dict[str, Any] = raw if isinstance(raw, dict) else {}
    reply = record.get("reply")
    if isinstance(reply, dict):
        parent = reply.get("parent")
        parent_uri = parent.get("uri") if isinstance(parent, dict) else None
        if not isinstance(parent_uri, str) or did_of(parent_uri) != account_did:
            return Skip.reply
    card = card_of(post.get("embed"))
    if card is None:
        return Skip.no_link_card if _has_link(record) else Skip.no_link
    link = card.get("uri")
    title = card.get("title")
    if not isinstance(link, str) or host_of(link) is None:
        return Skip.invalid_card
    if not isinstance(title, str) or not title.strip():
        return Skip.invalid_card
    title = without_link_line(title)
    if unusable_title(title):
        return Skip.invalid_card
    title = cut(" ".join(title.split()), MAX_TITLE)
    described = card.get("description")
    description = " ".join(described.split()) if isinstance(described, str) else ""
    thumb = card.get("thumb")
    image = thumb if isinstance(thumb, str) and host_of(thumb) == IMAGE_HOST else None
    text = record.get("text")
    return Candidate(
        uri=uri,
        author_did=account_did,
        posted_at=post_time(post, now),
        text=text[:MAX_TEXT] if isinstance(text, str) else "",
        link=link.strip(),
        title=title,
        description=cut(description, MAX_DESCRIPTION)
        if description and description != title
        else None,
        image_url=image,
        like_count=_count(post, "likeCount"),
        repost_count=_count(post, "repostCount"),
        reply_count=_count(post, "replyCount"),
        quote_count=_count(post, "quoteCount"),
    )


def parse_entry(entry: dict[str, Any], account_did: str, now: datetime) -> Candidate | Skip:
    """Decide one entry of an account's feed. An entry with a `reason` is a repost."""
    if entry.get("reason") is not None:
        return Skip.repost
    post = entry.get("post")
    if not isinstance(post, dict):
        return Skip.invalid_card
    return parse_post(post, account_did, now)


def entry_time(entry: dict[str, Any], now: datetime) -> datetime | None:
    """When the entry appeared in the account's feed: the repost time for a repost, else the
    post's time. None when the entry holds no post."""
    reason = entry.get("reason")
    if isinstance(reason, dict):
        reposted = when(reason.get("indexedAt"))
        if reposted is not None:
            return min(reposted, now)
    post = entry.get("post")
    return post_time(post, now) if isinstance(post, dict) else None
