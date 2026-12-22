"""Read and check ``recipe.toml``, the reviewed description of a dataset (spec 117 FR-001)."""

from __future__ import annotations

import hashlib
import json
import tomllib
from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

__all__ = [
    "LABELS",
    "PACKAGE",
    "Edge",
    "Limits",
    "Price",
    "Recipe",
    "RecipeError",
    "RecipeTopic",
    "SenderType",
    "load_recipe",
    "parse_recipe",
]

PACKAGE = Path(__file__).resolve().parents[2]
LABELS = ("newsletter", "other")
BLOCK, TRIAL = 200, 120
EDGE_PER_BLOCK, EDGE_PER_TRIAL = 5, 3


class RecipeError(ValueError):
    """The recipe does not add up. The message says where."""


@dataclass(frozen=True)
class RecipeTopic:
    id: str
    name: str


@dataclass(frozen=True)
class SenderType:
    id: str
    name: str
    label: str
    per_block: int
    trial: int
    about: str


@dataclass(frozen=True)
class Edge:
    id: str
    name: str
    label: str
    types: tuple[str, ...]
    about: str


@dataclass(frozen=True)
class Price:
    """Dollars per million tokens."""

    input: float
    output: float


@dataclass(frozen=True)
class Limits:
    dollars: float
    rounds: int
    tries: int
    workers: int
    batch: int


@dataclass(frozen=True)
class Recipe:
    seed: int
    models: Mapping[str, str]
    prices: Mapping[str, Price]
    limits: Limits
    train_blocks: int
    test_blocks: int
    stages: tuple[int, ...]
    difficulty: Mapping[str, int]
    difficulty_trial: Mapping[str, int]
    email_counts: tuple[tuple[float, tuple[int, ...]], ...]
    rules: Mapping[int, float]
    pairs: tuple[tuple[str, str], ...]
    topics: tuple[RecipeTopic, ...]
    types: tuple[SenderType, ...]
    edges: tuple[Edge, ...]
    styles: Mapping[str, Any]
    hash: str

    def type(self, id: str) -> SenderType:
        return next(t for t in self.types if t.id == id)

    def topic(self, id: str) -> RecipeTopic:
        return next(t for t in self.topics if t.id == id)

    def edge(self, id: str) -> Edge:
        return next(e for e in self.edges if e.id == id)


def _need(ok: bool, message: str) -> None:
    if not ok:
        raise RecipeError(message)


def _check(r: Recipe) -> None:
    for kind, ids in (
        ("topic", [t.id for t in r.topics]),
        ("type", [t.id for t in r.types]),
        ("edge case", [e.id for e in r.edges]),
    ):
        _need(len(ids) == len(set(ids)), f"two {kind}s share an id")
    for size, name in ((BLOCK, "block"), (TRIAL, "trial")):
        difficulty = r.difficulty if size == BLOCK else r.difficulty_trial
        edge_size = EDGE_PER_BLOCK if size == BLOCK else EDGE_PER_TRIAL
        half = size // 2
        _need(half % len(r.topics) == 0, f"a {name} does not divide evenly over the topics")
        _need(sum(difficulty.values()) == half, f"{name} difficulty must add up to {half}")
        for label in LABELS:
            types = [t for t in r.types if t.label == label]
            total = sum(t.per_block if size == BLOCK else t.trial for t in types)
            _need(total == half, f"{label} types must add up to {half} in a {name}")
            edges = [e for e in r.edges if e.label == label]
            _need(
                len(edges) * edge_size == difficulty["hard"],
                f"{label} edge cases must fill the hard senders in a {name}",
            )
            used = Counter(t for e in edges for t in e.types[:edge_size])
            for t in types:
                room = t.per_block if size == BLOCK else t.trial
                _need(used[t.id] <= room, f"edge cases use too many {t.id} senders in a {name}")
    labels = {t.id: t.label for t in r.types}
    for e in r.edges:
        _need(len(e.types) == EDGE_PER_BLOCK, f"edge case {e.id} needs {EDGE_PER_BLOCK} types")
        _need(all(labels.get(t) == e.label for t in e.types), f"edge case {e.id} has a wrong type")
    for a, b in r.pairs:
        _need(
            labels.get(a) == LABELS[0] and labels.get(b) == LABELS[1],
            f"pair {a} and {b} must be a newsletter type and another type",
        )
    _need(abs(sum(s for s, _ in r.email_counts) - 1) < 1e-9, "email count shares must add up to 1")
    _need(abs(sum(r.rules.values()) - 1) < 1e-9, "rule shares must add up to 1")
    _need(set(r.rules) == {2, 3, 4, 5}, "rules must be 2, 3, 4 and 5")
    _need(all(m in r.prices for m in r.models.values()), "every model needs a price")
    _need(r.stages[-1] == r.train_blocks, "the last stage must be the whole training set")


def recipe_hash(data: Mapping[str, Any], prompts: Mapping[str, str]) -> str:
    """Everything that shapes the mail, so not the limits: raising one continues the same run."""
    kept = {k: v for k, v in data.items() if k not in ("limits", "prices")}
    raw = json.dumps([kept, dict(prompts)], sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()[:16]


def parse_recipe(data: Mapping[str, Any], prompts: Mapping[str, str]) -> Recipe:
    def difficulty(key: str) -> dict[str, int]:
        return {k: int(data[key][k]) for k in ("easy", "medium", "hard")}

    recipe = Recipe(
        seed=int(data["seed"]),
        models=dict(data["models"]),
        prices={k: Price(float(v["input"]), float(v["output"])) for k, v in data["prices"].items()},
        limits=Limits(**data["limits"]),
        train_blocks=int(data["blocks"]["train"]),
        test_blocks=int(data["blocks"]["test"]),
        stages=tuple(data["blocks"]["stages"]),
        difficulty=difficulty("difficulty"),
        difficulty_trial=difficulty("difficulty_trial"),
        email_counts=tuple((float(c["share"]), tuple(c["values"])) for c in data["email_counts"]),
        rules={int(k): float(v) for k, v in data["rules"].items()},
        pairs=tuple((a, b) for a, b in data["pairs"]["types"]),
        topics=tuple(RecipeTopic(**t) for t in data["topics"]),
        types=tuple(SenderType(**t) for t in data["types"]),
        edges=tuple(Edge(**{**e, "types": tuple(e["types"])}) for e in data["edges"]),
        styles=dict(data["styles"]),
        hash=recipe_hash(data, prompts),
    )
    _check(recipe)
    return recipe


def load_prompts(folder: Path = PACKAGE / "prompts") -> dict[str, str]:
    return {p.stem: p.read_text(encoding="utf-8") for p in sorted(folder.glob("*.md"))}


def load_recipe(path: Path = PACKAGE / "recipe.toml") -> Recipe:
    return parse_recipe(tomllib.loads(path.read_text(encoding="utf-8")), load_prompts())


def deal(shares: Sequence[float], dealt: list[int]) -> int:
    """The bucket furthest behind its share; ``dealt`` is updated. Exact at every full cycle."""
    n = sum(dealt) + 1
    best = max(range(len(shares)), key=lambda i: (round(shares[i] * n - dealt[i], 9), -i))
    dealt[best] += 1
    return best
