from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from news_reader_enrichment.backoff import next_delay, parse_retry_after

NOW = datetime(2026, 12, 9, 12, 0, 0, tzinfo=UTC)


@pytest.mark.parametrize(("attempts", "minutes"), [(1, 10), (2, 20), (3, 40), (4, 80)])
def test_doubles(attempts: int, minutes: int) -> None:
    assert next_delay(attempts, None) == timedelta(minutes=minutes)


def test_cap_and_give_up() -> None:
    assert next_delay(9, None, max_attempts=20) == timedelta(hours=6)
    assert next_delay(5, None) is None
    assert next_delay(6, None) is None


def test_retry_after_wins_if_longer_and_is_capped() -> None:
    assert next_delay(1, 3600) == timedelta(hours=1)
    assert next_delay(1, 60) == timedelta(minutes=10)
    assert next_delay(1, 10**9) == timedelta(hours=24)


def test_zero_attempts_is_first_delay() -> None:
    assert next_delay(0, None) == timedelta(minutes=10)


def test_parse_seconds_and_dates() -> None:
    assert parse_retry_after("120", NOW) == 120.0
    assert parse_retry_after(" 7 ", NOW) == 7.0
    assert parse_retry_after("Wed, 09 Dec 2026 12:05:00 GMT", NOW) == 300.0
    assert parse_retry_after("Wed, 09 Dec 2026 11:00:00 GMT", NOW) == 0.0


def test_parse_unusable() -> None:
    assert parse_retry_after(None, NOW) is None
    assert parse_retry_after("soon", NOW) is None
    assert parse_retry_after("Wed, 09 Dec 2026 12:05:00", NOW) is None
