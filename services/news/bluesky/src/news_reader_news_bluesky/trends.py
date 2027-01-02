"""Bluesky's own list of trends and what it looks like when it is well (spec 141, research R1, R2).
Bluesky calls this part of its service unfinished, so every answer is checked."""

from __future__ import annotations

import hashlib
import json
import re
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any, Literal

from .api import BlueskyError
from .posts import MAX_TEXT, card_of, post_time, when

__all__ = [
    "ErrorKind",
    "ListedTrend",
    "TrendsError",
    "error_kind",
    "list_mark",
    "outlet_words",
    "parse_list",
    "totals",
]

ErrorKind = Literal["gone", "changed", "other"]
_LINK = re.compile(
    r"/profile/(did:[a-z0-9]+:[A-Za-z0-9._:-]{1,200})/feed/([A-Za-z0-9._~:-]{1,100})"
)
_MOST = 2**31 - 1  # what a saved number can hold
_COUNTS = {
    "likes": "likeCount",
    "reposts": "repostCount",
    "replies": "replyCount",
    "quotes": "quoteCount",
}
_RECENT = (15, 30, 60)


class TrendsError(Exception):
    """A pass failed. `kind` says why, for the administrators' alert."""

    def __init__(self, message: str, kind: ErrorKind = "other") -> None:
        super().__init__(message)
        self.kind = kind


@dataclass(frozen=True)
class ListedTrend:
    key: str  # Bluesky's trending account and its feed; the same feed can get a new name
    name: str
    feed: str
    post_count: int | None = None  # Bluesky's own number of posts, when it gives one


def _number(value: object) -> int | None:
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= _MOST:
        return None
    return value


def totals(entries: list[dict[str, Any]], now: datetime) -> dict[str, int]:
    """The numbers of a trend's posts, each post once (spec 150): their likes, reposts, replies and
    quotes added up, how many there are, and how many are from the last 15, 30 and 60 minutes."""
    posts: dict[str, dict[str, Any]] = {}
    for entry in entries:
        post = entry.get("post")
        if isinstance(post, dict) and isinstance(post.get("uri"), str):
            posts[post["uri"]] = post
    found = {
        name: min(_MOST, sum(_number(p.get(key)) or 0 for p in posts.values()))
        for name, key in _COUNTS.items()
    }
    found["posts"] = len(posts)
    ages = [now - post_time(p, now) for p in posts.values()]
    for minutes in _RECENT:
        found[f"posts_{minutes}"] = sum(age <= timedelta(minutes=minutes) for age in ages)
    return found


def outlet_words(
    entries: list[dict[str, Any]], accounts: Mapping[str, str]
) -> list[dict[str, str]]:
    """What outlets' own accounts wrote among a trend's posts, with the headline of the preview, to
    look for "breaking" in (spec 150). Never anyone else's words."""
    found = []
    for entry in entries:
        post = entry.get("post")
        author = post.get("author") if isinstance(post, dict) else None
        if not isinstance(post, dict) or not isinstance(author, dict):
            continue
        source = accounts.get(str(author.get("did")))
        if source is None:
            continue
        record, card = post.get("record"), card_of(post.get("embed"))
        said = [
            record.get("text") if isinstance(record, dict) else None,
            card.get("title") if card else None,
        ]
        words = "\n".join(s for s in said if isinstance(s, str)).replace("\x00", " ")
        if words:
            found.append({"source_id": source, "words": words[:MAX_TEXT]})
    return found


def _trend(row: Any) -> ListedTrend | None:
    if not isinstance(row, dict) or not isinstance(row.get("topic"), str):
        return None
    name, link = row.get("displayName"), row.get("link")
    if not isinstance(name, str) or not name.strip() or not isinstance(link, str):
        return None
    found = _LINK.fullmatch(link)
    if found is None or when(row.get("startedAt")) is None:
        return None
    return ListedTrend(
        key=f"{found[1]}/{found[2]}",
        name=" ".join(name.split())[:200],
        feed=f"at://{found[1]}/app.bsky.feed.generator/{found[2]}",
        post_count=_number(row.get("postCount")),
    )


def parse_list(body: dict[str, Any]) -> list[ListedTrend]:
    """The trends on the list. Raises when the answer no longer looks like a list of trends."""
    rows = body.get("trends")
    if not isinstance(rows, list):
        raise TrendsError("Bluesky's answer has no list of trends", "changed")
    if not rows:
        raise TrendsError("Bluesky's list of trends is empty")
    found = [trend for row in rows if (trend := _trend(row))]
    if len(found) * 2 < len(rows):
        raise TrendsError(
            f"{len(rows) - len(found)} of {len(rows)} trends have a shape News reader doesn't know",
            "changed",
        )
    return list({trend.key: trend for trend in found}.values())


def list_mark(trends: list[ListedTrend]) -> str:
    """The same names in the same order give the same mark, so a list that stands still shows."""
    return hashlib.sha256(json.dumps([[t.key, t.name] for t in trends]).encode()).hexdigest()


def error_kind(error: BlueskyError) -> ErrorKind:
    """Bluesky answers 501 or 404 for a method it doesn't have any more."""
    return "gone" if error.status in (404, 501) else "other"
