"""Retry delays: 10 minutes doubling, capped at 6 hours; a longer Retry-After wins up to 24 hours."""

from __future__ import annotations

from datetime import datetime, timedelta
from email.utils import parsedate_to_datetime

BASE_SECONDS = 600.0
CAP_SECONDS = 6 * 3600.0
RETRY_AFTER_CAP_SECONDS = 24 * 3600.0


def next_delay(attempts: int, retry_after: float | None, max_attempts: int = 5) -> timedelta | None:
    """Delay before the next try, or None when `attempts` (including this one) used them all."""
    if attempts >= max_attempts:
        return None
    delay = min(BASE_SECONDS * 2 ** max(attempts - 1, 0), CAP_SECONDS)
    if retry_after is not None:
        delay = min(max(delay, retry_after), RETRY_AFTER_CAP_SECONDS)
    return timedelta(seconds=delay)


def parse_retry_after(value: str | None, now: datetime) -> float | None:
    """Seconds from a Retry-After header, given as seconds or an HTTP date; None if unusable."""
    if value is None:
        return None
    text = value.strip()
    if text.isdigit():
        return float(text)
    try:
        moment = parsedate_to_datetime(text)
    except (TypeError, ValueError):
        return None
    if moment.tzinfo is None:
        return None
    return max((moment - now).total_seconds(), 0.0)
