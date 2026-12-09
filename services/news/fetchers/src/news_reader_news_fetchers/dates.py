"""Publish times: RFC 822 and ISO 8601 to UTC; unparseable or far-future values are dropped."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime

_FUTURE_LIMIT = timedelta(hours=24)
_PAST_LIMIT = datetime(1990, 1, 1, tzinfo=UTC)


def _parse(text: str) -> datetime | None:
    try:
        return datetime.fromisoformat(text)
    except ValueError:
        pass
    try:
        return parsedate_to_datetime(text)
    except (TypeError, ValueError, IndexError):
        return None


def parse_published(text: str | None, now: datetime) -> str | None:
    if text is None or not text.strip():
        return None
    moment = _parse(text.strip())
    if moment is None:
        return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    moment = moment.astimezone(UTC)
    if moment > now + _FUTURE_LIMIT or moment < _PAST_LIMIT:
        return None
    return moment.strftime("%Y-%m-%dT%H:%M:%SZ")
