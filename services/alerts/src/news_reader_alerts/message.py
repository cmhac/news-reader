"""What an alert says and carries (contracts/push-payload.md). Only the count, never content."""

from __future__ import annotations

import json
from typing import Any, Final

from news_reader_contracts.generated.alert_push_schema import AlertPush

__all__ = ["FEED_URL", "TAG", "TITLE", "body", "payload", "payload_bytes"]

TITLE: Final = "News reader"
TAG: Final = "nr-unread"
FEED_URL: Final = "/feed"


def body(count: int) -> str:
    """`You have 1 unread newsletter` or `You have N unread newsletters` (FR-012)."""
    return f"You have {count} unread newsletter{'' if count == 1 else 's'}"


def payload(count: int, badge: bool) -> dict[str, Any]:
    """The push message, checked against the `alert-push` contract."""
    return AlertPush(count=count, badge=badge, url=FEED_URL).model_dump(mode="json")


def payload_bytes(count: int, badge: bool) -> bytes:
    return json.dumps(payload(count, badge), separators=(",", ":")).encode()
