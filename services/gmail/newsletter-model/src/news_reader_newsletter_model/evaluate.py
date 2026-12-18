"""Read a model bundle and score one email (spec 095, contracts/model-bundle.md). No ML library.

The bundle is JSON: the featurizer's blocks, the trees LightGBM trained (flattened from
``dump_model()``), the cut-off and the version. Scoring walks each tree the way LightGBM's
``NumericalDecision`` does, sums the leaves and applies the sigmoid. The TypeScript twin is
``packages/gmail-edge/src/classifier/evaluate.ts``.
"""

from __future__ import annotations

import json
import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from .featurize import SHAPE_NAMES, Block, Email, Featurizer

__all__ = [
    "FORMAT",
    "Bundle",
    "BundleError",
    "Score",
    "Tree",
    "bundle_json",
    "load_bundle",
    "parse_bundle",
]

FORMAT = "newsletter-sender-bundle/1"

MISSING_NONE, MISSING_ZERO, MISSING_NAN = 0, 1, 2
_ZERO = 1e-35  # LightGBM kZeroThreshold


class BundleError(ValueError):
    """The bundle can't be used. The message never holds bundle content."""


@dataclass(frozen=True)
class Tree:
    """Internal nodes in arrays; a child below zero is leaf ``~child``."""

    feature: tuple[int, ...]
    threshold: tuple[float, ...]
    left: tuple[int, ...]
    right: tuple[int, ...]
    default_left: tuple[bool, ...]
    missing: tuple[int, ...]
    leaf: tuple[float, ...]

    def value(self, x: Mapping[int, float]) -> float:
        if not self.feature:
            return self.leaf[0]
        node = 0
        while node >= 0:
            v = x.get(self.feature[node], 0.0)
            if math.isnan(v) and self.missing[node] != MISSING_NAN:
                v = 0.0
            kind = self.missing[node]
            if (kind == MISSING_ZERO and abs(v) <= _ZERO) or (
                kind == MISSING_NAN and math.isnan(v)
            ):
                node = self.left[node] if self.default_left[node] else self.right[node]
            else:
                node = self.left[node] if v <= self.threshold[node] else self.right[node]
        return self.leaf[~node]


@dataclass(frozen=True)
class Score:
    score: float
    suggest: bool


@dataclass(frozen=True)
class Bundle:
    version: str
    cutoff: float
    featurizer: Featurizer
    trees: tuple[Tree, ...]
    sigmoid: float = 1.0

    def raw(self, x: Mapping[int, float]) -> float:
        total = 0.0
        for tree in self.trees:
            total += tree.value(x)
        return total

    def score(self, email: Email) -> Score:
        p = 1.0 / (1.0 + math.exp(-self.sigmoid * self.raw(self.featurizer.vector(email))))
        return Score(p, p >= self.cutoff)


def _ints(v: Any, n: int | None = None) -> tuple[int, ...]:
    if not isinstance(v, list) or not all(isinstance(i, int) for i in v):
        raise BundleError("expected a list of integers")
    if n is not None and len(v) != n:
        raise BundleError("tree arrays differ in length")
    return tuple(v)


def _floats(v: Any, n: int | None = None) -> tuple[float, ...]:
    if not isinstance(v, list) or not all(isinstance(i, (int, float)) for i in v):
        raise BundleError("expected a list of numbers")
    if n is not None and len(v) != n:
        raise BundleError("tree arrays differ in length")
    return tuple(float(i) for i in v)


def _tree(raw: Any, width: int) -> Tree:
    if not isinstance(raw, dict):
        raise BundleError("tree is not an object")
    feature = _ints(raw.get("feature"))
    n = len(feature)
    tree = Tree(
        feature,
        _floats(raw.get("threshold"), n),
        _ints(raw.get("left"), n),
        _ints(raw.get("right"), n),
        tuple(bool(b) for b in _ints(raw.get("default_left"), n)),
        _ints(raw.get("missing"), n),
        _floats(raw.get("leaf")),
    )
    if len(tree.leaf) != n + 1 or any(not 0 <= f < width for f in feature):
        raise BundleError("tree shape is invalid")
    children = tree.left + tree.right
    if any(c >= n or ~c >= n + 1 for c in children) or any(
        m not in (0, 1, 2) for m in tree.missing
    ):
        raise BundleError("tree shape is invalid")
    return tree


def _block(raw: dict[str, Any]) -> Block:
    terms = raw.get("terms")
    if not isinstance(terms, list) or not all(isinstance(t, str) for t in terms):
        raise BundleError("block terms are invalid")
    return Block(str(raw["name"]), tuple(terms), _floats(raw.get("idf"), len(terms)))


def parse_bundle(data: Any) -> Bundle:
    """Validate and build a bundle from parsed JSON."""
    if not isinstance(data, dict) or data.get("format") != FORMAT:
        raise BundleError("not a newsletter sender bundle")
    version, cutoff = data.get("version"), data.get("cutoff")
    if not isinstance(version, str) or not version:
        raise BundleError("bundle has no version")
    if not isinstance(cutoff, (int, float)) or not 0.0 <= cutoff <= 1.0:
        raise BundleError("bundle cut-off is invalid")
    if data.get("shape") != list(SHAPE_NAMES):
        raise BundleError("bundle shape features differ from this code")
    blocks = data.get("blocks")
    if not isinstance(blocks, list) or [b.get("name") for b in blocks if isinstance(b, dict)] != [
        "name",
        "domain",
        "text",
    ]:
        raise BundleError("bundle blocks are invalid")
    featurizer = Featurizer(tuple(_block(b) for b in blocks))
    trees = data.get("trees")
    if not isinstance(trees, list) or not trees:
        raise BundleError("bundle has no trees")
    sigmoid = data.get("sigmoid", 1.0)
    if not isinstance(sigmoid, (int, float)) or sigmoid <= 0:
        raise BundleError("bundle sigmoid is invalid")
    return Bundle(
        version,
        float(cutoff),
        featurizer,
        tuple(_tree(t, featurizer.width) for t in trees),
        float(sigmoid),
    )


def load_bundle(raw: bytes | str, expected_version: str | None = None) -> Bundle:
    """Parse bundle bytes; with ``expected_version``, refuse any other version."""
    try:
        data = json.loads(raw)
    except (ValueError, UnicodeDecodeError) as error:
        raise BundleError("bundle is not JSON") from error
    bundle = parse_bundle(data)
    if expected_version is not None and bundle.version != expected_version:
        raise BundleError("bundle version differs from the pinned version")
    return bundle


def bundle_json(
    version: str,
    cutoff: float,
    featurizer: Featurizer,
    trees: Sequence[Mapping[str, Any]],
    report: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """The JSON object for a bundle (used by training and tests)."""
    return {
        "format": FORMAT,
        "version": version,
        "cutoff": cutoff,
        "sigmoid": 1.0,
        "shape": list(SHAPE_NAMES),
        "blocks": [
            {"name": b.name, "terms": list(b.terms), "idf": list(b.idf)} for b in featurizer.blocks
        ],
        "trees": [dict(t) for t in trees],
        "report": dict(report or {}),
    }
