"""The publication date in a story's address (spec 124, research R8). A year and month alone are
not a date."""

from __future__ import annotations

import re
from collections.abc import Iterator
from datetime import date
from urllib.parse import urlsplit

__all__ = ["story_date"]

_MONTHS = ("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec")
_NUMBERS = re.compile(r"(?<!\d)(20\d\d)([/-])(\d{1,2})\2(\d{1,2})(?!\d)")
_NAMED = re.compile(r"/(20\d\d)/(" + "|".join(_MONTHS) + r")[a-z]*/(\d{1,2})(?![^/])")
_COMPACT = re.compile(r"(?<!\d)(20\d\d)(\d\d)(\d\d)(?!\d)")


def _parts(path: str) -> Iterator[tuple[str, int, str]]:
    for found in _NUMBERS.finditer(path):
        yield found[1], int(found[3]), found[4]
    for found in _NAMED.finditer(path):
        yield found[1], _MONTHS.index(found[2]) + 1, found[3]
    for found in _COMPACT.finditer(path):
        yield found[1], int(found[2]), found[3]


def story_date(url: str) -> date | None:
    """The first real date in the address's path, or None."""
    for year, month, day in _parts(urlsplit(url).path.lower()):
        try:
            return date(int(year), month, int(day))
        except ValueError:
            continue
    return None
