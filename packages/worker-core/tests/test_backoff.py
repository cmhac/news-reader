from __future__ import annotations

import random
from datetime import UTC, datetime, timedelta

from news_reader_worker_core.backoff import MAX_DELAY_SECONDS, next_poll_at

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)


class FixedRng(random.Random):
    def __init__(self, value: float) -> None:
        super().__init__()
        self.value = value

    def uniform(self, a: float, b: float) -> float:
        return a + (b - a) * self.value


def test_success_is_one_interval_away() -> None:
    assert next_poll_at(NOW, 300, 0) == NOW + timedelta(seconds=300)


def test_failures_double_and_cap() -> None:
    rng = FixedRng(0.5)  # spread factor 1.0
    delays = [(next_poll_at(NOW, 300, n, rng=rng) - NOW).total_seconds() for n in range(1, 9)]
    assert delays[:4] == [300, 600, 1200, 2400]
    assert delays[-1] == MAX_DELAY_SECONDS
    assert delays == sorted(delays)


def test_spread_bounds() -> None:
    low = (next_poll_at(NOW, 300, 2, rng=FixedRng(0.0)) - NOW).total_seconds()
    high = (next_poll_at(NOW, 300, 2, rng=FixedRng(1.0)) - NOW).total_seconds()
    assert (low, high) == (480, 720)


def test_retry_after_is_a_floor_even_on_success() -> None:
    assert next_poll_at(NOW, 300, 0, retry_after_seconds=900) == NOW + timedelta(seconds=900)
    assert next_poll_at(NOW, 300, 1, retry_after_seconds=10, rng=FixedRng(0.5)) == NOW + timedelta(
        seconds=300
    )


def test_always_failing_feed_fetch_count_in_24_hours() -> None:
    rng = random.Random(7)
    for _ in range(50):
        t = NOW
        failures = 0
        fetches = 1
        while True:
            failures += 1
            t = next_poll_at(t, 300, failures, rng=rng)
            if t - NOW > timedelta(hours=24):
                break
            fetches += 1
        assert fetches <= 10
