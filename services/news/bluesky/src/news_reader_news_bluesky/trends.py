"""Bluesky's own list of trends and what it looks like when it is well (spec 141, research R1, R2).
Bluesky calls this part of its service unfinished, so every answer is checked."""

from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass
from typing import Any, Literal

from .api import BlueskyError
from .posts import when

__all__ = ["ErrorKind", "ListedTrend", "TrendsError", "error_kind", "list_mark", "parse_list"]

ErrorKind = Literal["gone", "changed", "other"]
_LINK = re.compile(
    r"/profile/(did:[a-z0-9]+:[A-Za-z0-9._:-]{1,200})/feed/([A-Za-z0-9._~:-]{1,100})"
)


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
