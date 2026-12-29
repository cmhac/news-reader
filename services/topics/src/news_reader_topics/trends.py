"""Which of a trend's articles are about the trend, what it is about, and which trends are the same
story (spec 141, research R5)."""

from __future__ import annotations

from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

import numpy as np
from numpy.typing import NDArray

__all__ = ["TrendArticle", "TrendWork", "match_trends"]

CORE = 0.88  # two outlets' articles this alike tell the same story
NEAR = 0.86  # an article this close to the core belongs to the trend
SAME_CENTRE = 0.93
SAME_ARTICLES = 0.5


@dataclass(frozen=True)
class TrendArticle:
    item_id: str
    source_id: str | None
    codes: tuple[str, ...] = ()
    main: str | None = None


@dataclass(frozen=True)
class TrendWork:
    trend_id: str
    name: str
    named_at: datetime
    open: bool
    items: tuple[TrendArticle, ...]


@dataclass
class _Matched:
    work: TrendWork
    core: set[str] = field(default_factory=set)
    centre: str | None = None
    items: list[TrendArticle] = field(default_factory=list)
    same_as: str | None = None

    @property
    def outlets(self) -> int:
        return len({i.source_id for i in self.items})

    def topics(self) -> list[str]:
        """The topics that at least half of the articles have, and the commonest main topic."""
        counts = Counter(code for i in self.items for code in set(i.codes))
        found = {code for code, n in counts.items() if n * 2 >= len(self.items)}
        main = Counter(i.main for i in self.items if i.main)
        if main:
            found.add(min(main, key=lambda code: (-main[code], code)))
        return sorted(found)


Vectors = Mapping[str, NDArray[np.float32]]


def _match(work: TrendWork, vectors: Vectors) -> _Matched:
    """The core is the article with the most other outlets telling the same story, and theirs.
    Everything close to an article of the core belongs too."""
    out = _Matched(work)
    items = [i for i in work.items if i.item_id in vectors]
    if len(items) < 2:
        return out
    stack = np.stack([vectors[i.item_id] for i in items])
    alike = stack @ stack.T
    best: tuple[int, float] = (0, 0.0)
    for n, item in enumerate(items):
        near = [
            m
            for m, other in enumerate(items)
            if other.source_id != item.source_id and alike[n, m] >= CORE
        ]
        score = (len({items[m].source_id for m in near}), float(sum(alike[n, m] for m in near)))
        if score > best:
            best = score
            out.centre = item.item_id
            out.core = {item.item_id, *(items[m].item_id for m in near)}
    core = [n for n, i in enumerate(items) if i.item_id in out.core]
    out.items = [i for n, i in enumerate(items) if any(alike[n, m] >= NEAR for m in core)]
    return out


def _same(a: _Matched, b: _Matched, vectors: Vectors) -> bool:
    if a.centre is None or b.centre is None:
        return False
    shared = len(a.core & b.core) / min(len(a.core), len(b.core))
    centres = float(np.dot(vectors[a.centre], vectors[b.centre]))
    return shared >= SAME_ARTICLES or centres >= SAME_CENTRE


def match_trends(work: Sequence[TrendWork], vectors: Vectors) -> list[dict[str, Any]]:
    """A row for each trend. Of trends about the same story, the one with the most outlets is
    kept, then the one named first; the others point to it."""
    found = [_match(w, vectors) for w in work]
    found.sort(key=lambda m: (-m.outlets, m.work.named_at, m.work.trend_id))
    kept: list[_Matched] = []
    for one in found:
        twin = next((k for k in kept if _same(one, k, vectors)), None)
        if twin is None:
            kept.append(one)
        else:
            one.same_as = twin.work.trend_id
    return [
        {
            "trend_id": m.work.trend_id,
            "named_at": m.work.named_at.isoformat(),
            "seen": [i.item_id for i in m.work.items],
            "matching": [i.item_id for i in m.items],
            "topics": m.topics(),
            "same_as": m.same_as,
        }
        for m in found
    ]
