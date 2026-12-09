"""When a target is polled next (research D3)."""

from __future__ import annotations

import random
from datetime import datetime, timedelta

__all__ = ["MAX_DELAY_SECONDS", "next_poll_at"]

MAX_DELAY_SECONDS = 6 * 3600


def next_poll_at(
    now: datetime,
    interval_seconds: int,
    failures: int,
    retry_after_seconds: float | None = None,
    rng: random.Random | None = None,
) -> datetime:
    """Success (failures == 0): one interval away. Failure n: doubling, capped, with spread."""
    delay = float(interval_seconds)
    if failures > 0:
        generator = rng or random
        delay = min(MAX_DELAY_SECONDS, interval_seconds * 2 ** (failures - 1))
        delay = min(MAX_DELAY_SECONDS, delay * generator.uniform(0.8, 1.2))
    if retry_after_seconds is not None:
        delay = max(delay, retry_after_seconds)
    return now + timedelta(seconds=delay)
