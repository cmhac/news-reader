"""Which site and section an outlet's own link post counts under, so that addresses it often links
to can be suggested as its own (spec 124, research R5)."""

from __future__ import annotations

import json
import re
from collections import Counter
from collections.abc import Collection
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from .links import is_shortener, site_of
from .rules import Rules

__all__ = ["LinkCounts", "general_sites", "place_of"]

_HOST = re.compile(r"[a-z0-9-]+(\.[a-z0-9-]+)+")
_SECTION = re.compile(r"/([^/\s?#]{1,100})/[^/]")
OTHER = ("", "")


def general_sites(start: Path = Path(__file__)) -> frozenset[str]:
    """The reviewed list of sites anyone can post to, which are never one outlet's own."""
    for parent in start.resolve().parents:
        found = parent / "packages" / "contracts" / "data" / "general-sites.json"
        if found.is_file():
            return frozenset(json.loads(found.read_text()))
    return frozenset()


def place_of(
    url: str, source_id: str, rules: Rules, services: Collection[str], general: Collection[str]
) -> tuple[str, str]:
    """The site and first section of an address. Both are empty when it can't be suggested: a
    rule covers it, it is a short link, or its site is a general one. A section of another
    outlet's site keeps its place, because outlets can share a site (nytimes.com/athletic)."""
    site = site_of(url)
    if site is None or len(site) > 253 or not _HOST.fullmatch(site):
        return OTHER
    if is_shortener(url, services) or not rules.section_open_to(url, source_id):
        return OTHER
    labels = site.split(".")
    if any(".".join(labels[start:]) in general for start in range(len(labels) - 1)):
        return OTHER
    found = _SECTION.match(urlsplit(url.strip()).path.lower())
    # A first part made only of digits is a date or a number, not a section.
    section = f"/{found[1]}" if found and not found[1].isdigit() else ""
    return OTHER if not section and rules.covered(url) else (site, section)


class LinkCounts:
    """An outlet's link posts by day, site and section."""

    def __init__(self) -> None:
        self._posts: Counter[tuple[str, str, str]] = Counter()

    def add(self, at: datetime, place: tuple[str, str]) -> None:
        self._posts[(at.astimezone(UTC).date().isoformat(), *place)] += 1

    def rows(self, source_id: str) -> list[dict[str, Any]]:
        return [
            {"source_id": source_id, "day": day, "host": host, "section": section, "posts": posts}
            for (day, host, section), posts in sorted(self._posts.items())
        ]
