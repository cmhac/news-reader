from __future__ import annotations

import re
from datetime import UTC, datetime

import pytest
from news_reader_news_fetchers.dates import parse_published

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
PATTERN = re.compile(r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$")


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Tue, 08 Dec 2026 10:30:00 GMT", "2026-12-08T10:30:00Z"),
        ("Tue, 08 Dec 2026 10:30:00 -0500", "2026-12-08T15:30:00Z"),
        ("Tue, 08 Dec 2026 10:30:00 EST", "2026-12-08T15:30:00Z"),
        ("2026-12-08T10:30:00Z", "2026-12-08T10:30:00Z"),
        ("2026-12-08T10:30:00+02:00", "2026-12-08T08:30:00Z"),
        ("2026-12-08T10:30:00", "2026-12-08T10:30:00Z"),
        ("2026-12-08T10:30:00.123Z", "2026-12-08T10:30:00Z"),
        ("2026-12-08", "2026-12-08T00:00:00Z"),
        ("  2026-12-08T10:30:00Z  ", "2026-12-08T10:30:00Z"),
        ("2026-12-09T12:05:00Z", "2026-12-09T12:05:00Z"),
    ],
)
def test_parses(text: str, expected: str) -> None:
    result = parse_published(text, NOW)
    assert result == expected
    assert result is not None and PATTERN.match(result)


@pytest.mark.parametrize(
    "text",
    ["", "   ", "yesterday", "32 Dec 2026", "2027-01-05T00:00:00Z", "2026-12-12T12:00:00Z", None],
)
def test_drops(text: str | None) -> None:
    assert parse_published(text, NOW) is None


def test_year_one_is_dropped() -> None:
    assert parse_published("0001-01-01T00:00:00Z", NOW) is None
