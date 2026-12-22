"""Turn class probabilities from a flat head into topic paths (spike decoding, research R4).

Each class is a topic; a node's score is the summed probability of the classes at or under it.
The main path walks down from the top level, taking the best child while its score is at least
`tau` times its parent's. A second topic is the best node outside the main path's level-2
subtree whose score, relative to the main level-2 node, reaches `second_r`.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray

from .tree import TopicTree

__all__ = ["Decoded", "Decoder"]

Matrix = NDArray[np.float32]


@dataclass(frozen=True)
class Decoded:
    main: list[str]
    second: list[str] | None


class Decoder:
    def __init__(
        self, tree: TopicTree, classes: Sequence[str], tau: float = 0.4, second_r: float = 0.4
    ) -> None:
        unknown = [c for c in classes if c not in tree]
        if unknown:
            raise ValueError(f"head has codes not in the topic tree: {unknown[:5]}")
        self.tau = tau
        self.second_r = second_r
        paths = {c: tree.path(c) for c in classes}
        self.nodes = sorted({code for path in paths.values() for code in path})
        index = {code: i for i, code in enumerate(self.nodes)}
        self.ancestors = np.zeros((len(classes), len(self.nodes)), np.float32)
        for row, code in enumerate(classes):
            for node in paths[code]:
                self.ancestors[row, index[node]] = 1.0
        kids: dict[str, list[int]] = {}
        for path in paths.values():
            for parent, child in zip(["ROOT", *path[:-1]], path, strict=True):
                bucket = kids.setdefault(parent, [])
                if index[child] not in bucket:
                    bucket.append(index[child])
        self.kids = {k: np.array(v) for k, v in kids.items()}
        self.node_path = {code: tree.path(code) for code in self.nodes}
        self.depth = np.array([len(self.node_path[c]) for c in self.nodes])
        self.level2 = [
            p[1] if len(p) > 1 else None for p in (self.node_path[c] for c in self.nodes)
        ]
        self.index = index

    def _walk(self, scores: Matrix, start: str = "ROOT") -> list[str]:
        node = start
        path = [] if start == "ROOT" else list(self.node_path[start])
        while node in self.kids:
            children = self.kids[node]
            best = int(children[int(np.argmax(scores[children]))])
            code = self.nodes[best]
            if path and scores[best] < self.tau * scores[self.index[node]]:
                break
            path.append(code)
            node = code
        return path

    def decode(self, probabilities: Matrix) -> list[Decoded]:
        """One `Decoded` per row of class probabilities."""
        out: list[Decoded] = []
        for scores in probabilities @ self.ancestors:
            main = self._walk(scores)
            l2 = main[1] if len(main) > 1 else None
            base = scores[self.index[l2]] if l2 else scores[self.index[main[0]]]
            relative = scores / max(float(base), 1e-6)
            allowed = np.array(
                [self.depth[j] >= 2 and self.level2[j] != l2 for j in range(len(self.nodes))]
            )
            best = int(np.argmax(np.where(allowed, relative, -1.0)))
            second = None
            if allowed[best] and relative[best] >= self.second_r:
                second = self._walk(scores, start=self.nodes[best])
            out.append(Decoded(main, second))
        return out
