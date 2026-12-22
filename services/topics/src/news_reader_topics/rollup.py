"""An issue's topics from its sections' labels, by summed section weight (research R5)."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Sequence

from .decode import Decoded

__all__ = ["rollup"]

SECOND_SHARE = 0.25


def rollup(sections: Sequence[tuple[Decoded, float]]) -> Decoded | None:
    """At most two topic paths: the heaviest, and a second whose weight is at least a quarter of
    the first's and whose top level differs (or whose level 2 differs under the same top level)."""
    weight: dict[tuple[str, ...], float] = defaultdict(float)
    for decoded, share in sections:
        for found, factor in ((decoded.main, 1.0), (decoded.second, 0.5)):
            if found:
                weight[tuple(found)] += share * factor
    if not weight:
        return None

    def key(path: tuple[str, ...]) -> tuple[str, ...]:
        return path[:2]

    # Merge paths sharing their first two levels, keeping the heaviest full path for each.
    groups: dict[tuple[str, ...], tuple[float, tuple[str, ...]]] = {}
    for path, w in weight.items():
        total, best = groups.get(key(path), (0.0, path))
        if w > weight.get(best, 0.0):
            best = path
        groups[key(path)] = (total + w, best)
    ranked = sorted(groups.values(), key=lambda g: -g[0])
    main_w, main = ranked[0]
    second = None
    for w, other in ranked[1:]:
        if w >= SECOND_SHARE * main_w:
            second = list(other)
            break
    return Decoded(list(main), second)
