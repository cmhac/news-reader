"""What an alert says and carries (contracts/push-payload.md). Only the count, never content."""

from __future__ import annotations

import json
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Final

from news_reader_contracts.generated.alert_push_schema import AlertPush
from news_reader_contracts.generated.trends_alert_push_schema import TrendsAlertPush

__all__ = [
    "ADMIN_URL",
    "FEED_URL",
    "TAG",
    "TITLE",
    "TRENDS_BODY",
    "TRENDS_TAG",
    "Alert",
    "body",
    "trends_alert",
    "unread_alert",
]

TITLE: Final = "News reader"
TAG: Final = "nr-unread"
FEED_URL: Final = "/feed"
TRENDS_TAG: Final = "nr-trends"
ADMIN_URL: Final = "/admin/outlets"
TRENDS_BODY: Final = "Trending stories stopped working"


@dataclass(frozen=True)
class Alert:
    """What one device is sent. A newer alert replaces an older one with the same tag."""

    tag: str
    body: str
    data: Mapping[str, Any]
    badge: int | None = None  # the number on the app's icon; None leaves it alone

    def data_bytes(self) -> bytes:
        return json.dumps(dict(self.data), separators=(",", ":")).encode()


def body(count: int) -> str:
    """`You have 1 unread newsletter` or `You have N unread newsletters` (FR-012)."""
    return f"You have {count} unread newsletter{'' if count == 1 else 's'}"


def unread_alert(count: int, badge: bool) -> Alert:
    """A reader's alert, checked against the `alert-push` contract."""
    data = AlertPush(count=count, badge=badge, url=FEED_URL).model_dump(mode="json")
    return Alert(TAG, body(count), data, count if badge else None)


def trends_alert() -> Alert:
    """An administrator's alert that trending stories stopped working (spec 141 FR-022)."""
    data = TrendsAlertPush(kind="trends_failing", url=ADMIN_URL).model_dump(mode="json")
    return Alert(TRENDS_TAG, TRENDS_BODY, data)
