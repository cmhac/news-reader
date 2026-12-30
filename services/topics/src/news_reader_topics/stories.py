"""Story groups: the same story from different outlets within 48 hours (research R7)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import datetime, timedelta

import numpy as np
from numpy.typing import NDArray

__all__ = [
    "WINDOW",
    "GroupChange",
    "NewsVector",
    "SectionMatch",
    "SectionVector",
    "assign",
    "match_sections",
]

WINDOW = timedelta(hours=48)


@dataclass
class NewsVector:
    item_id: str
    outlet: str | None
    time: datetime
    vector: NDArray[np.float32]
    group_id: str | None = None


@dataclass
class GroupChange:
    """A group to create (`group_id` starts with `new:`) or to add items to."""

    group_id: str
    first_time: datetime
    added: dict[str, float] = field(default_factory=dict)  # item id -> similarity


@dataclass(frozen=True)
class SectionVector:
    item_id: str
    owner_id: str
    section_index: int
    time: datetime
    vector: NDArray[np.float32]


@dataclass(frozen=True)
class SectionMatch:
    group_id: str
    item_id: str
    section_index: int
    owner_id: str
    similarity: float


def assign(
    new: Sequence[NewsVector],
    recent: Sequence[NewsVector],
    group_first: dict[str, datetime],
    cutoff: float,
) -> list[GroupChange]:
    """Each new item joins the group of its most similar recent item from another outlet, when the
    similarity reaches `cutoff`, the group's first item is within 48 hours, and the group has no
    item from the same outlet yet. Two ungrouped items start a new group."""
    pool = list(recent)
    outlets: dict[str, set[str | None]] = {}
    for item in pool:
        if item.group_id:
            outlets.setdefault(item.group_id, set()).add(item.outlet)
    first = dict(group_first)
    changes: dict[str, GroupChange] = {}
    counter = 0
    for item in sorted(new, key=lambda n: n.time):
        best: tuple[float, NewsVector] | None = None
        for other in pool:
            if other.item_id == item.item_id or other.outlet == item.outlet:
                continue
            if abs(other.time - item.time) > WINDOW:
                continue
            if other.group_id and (
                item.outlet in outlets.get(other.group_id, set())
                or item.time - first[other.group_id] > WINDOW
            ):
                continue
            similarity = float(np.dot(item.vector, other.vector))
            if similarity >= cutoff and (best is None or similarity > best[0]):
                best = (similarity, other)
        if best is not None:
            similarity, other = best
            if other.group_id is None:
                counter += 1
                other.group_id = f"new:{counter}"
                first[other.group_id] = min(other.time, item.time)
                outlets[other.group_id] = {other.outlet}
                change = changes.setdefault(
                    other.group_id, GroupChange(other.group_id, first[other.group_id])
                )
                change.added[other.item_id] = similarity
            group = other.group_id
            item.group_id = group
            outlets[group].add(item.outlet)
            first[group] = min(first[group], item.time)
            change = changes.setdefault(group, GroupChange(group, first[group]))
            change.first_time = first[group]
            change.added[item.item_id] = similarity
        pool.append(item)
    return list(changes.values())


def match_sections(
    sections: Sequence[SectionVector], grouped: Sequence[NewsVector], cutoff: float
) -> list[SectionMatch]:
    """A newsletter section matches a group when it is as similar as `cutoff` to any member
    published within 48 hours of it; at most one match (the best) per section."""
    out: list[SectionMatch] = []
    for section in sections:
        best: tuple[float, str] | None = None
        for item in grouped:
            if item.group_id is None or abs(item.time - section.time) > WINDOW:
                continue
            similarity = float(np.dot(section.vector, item.vector))
            if similarity >= cutoff and (best is None or similarity > best[0]):
                best = (similarity, item.group_id)
        if best is not None:
            out.append(
                SectionMatch(
                    best[1], section.item_id, section.section_index, section.owner_id, best[0]
                )
            )
    return out
