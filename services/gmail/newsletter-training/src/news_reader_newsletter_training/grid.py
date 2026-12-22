"""Turn the recipe into the exact list of senders to write (spec 117 FR-006 to FR-013).

Everything a sender must be is decided here, by code, before Claude writes a word: label, topic,
type, difficulty, edge case, number of emails, detection rule and matched partner. Senders come in
balanced blocks, so the first 2, 5 or 10 blocks all have the same mix.
"""

from __future__ import annotations

import random
from collections import defaultdict
from dataclasses import dataclass, replace
from datetime import date
from typing import Any

from .recipe import BLOCK, EDGE_PER_BLOCK, EDGE_PER_TRIAL, LABELS, TRIAL, Recipe, deal

__all__ = ["MODES", "Brief", "Slot", "brief", "build", "summary"]

MODES = ("trial", "full")


@dataclass(frozen=True)
class Slot:
    """One sender to write. ``pair`` is shared by the two senders of a matched pair."""

    id: str
    split: str
    block: int
    label: str
    topic: str
    type: str
    difficulty: str
    edge: str | None
    emails: int
    rule: int
    pair: str | None


@dataclass
class _Draft:
    type: str
    difficulty: str
    edge: str | None
    topic: str = ""
    pair: str | None = None


def _drafts(recipe: Recipe, label: str, block: int, trial: bool, rng: random.Random) -> list[Any]:
    """One label's half of a block: types, difficulty, edge cases and topics."""
    topics = [t.id for t in recipe.topics]
    room = {t: (TRIAL if trial else BLOCK) // 2 // len(topics) for t in topics}
    left = {t.id: t.trial if trial else t.per_block for t in recipe.types if t.label == label}
    size = EDGE_PER_TRIAL if trial else EDGE_PER_BLOCK
    drafts = []
    for k, edge in enumerate(e for e in recipe.edges if e.label == label):
        for i, type_ in enumerate(edge.types[:size]):
            # Each edge case moves along the topics from block to block, so it meets all of them.
            topic = topics[((k + block) * EDGE_PER_BLOCK + i) % len(topics)]
            room[topic] -= 1
            left[type_] -= 1
            drafts.append(_Draft(type_, "hard", edge.id, topic))
    types = [t for t, n in left.items() for _ in range(n)]
    levels = recipe.difficulty_trial if trial else recipe.difficulty
    rest = [d for d in ("easy", "medium") for _ in range(levels[d])]
    places = [t for t, n in room.items() for _ in range(n)]
    rng.shuffle(places)
    drafts += [_Draft(t, d, None, p) for t, d, p in zip(types, _spread(rest), places, strict=True)]
    return drafts


def _spread(levels: list[str]) -> list[str]:
    """Mix easy and medium evenly, so every sender type gets both."""
    easy = levels.count("easy")
    out: list[str] = []
    dealt = [0, 0]
    for _ in levels:
        out.append(("easy", "medium")[deal([easy / len(levels), 1 - easy / len(levels)], dealt)])
    return out


def _match(recipe: Recipe, halves: dict[str, list[_Draft]], trial: bool, prefix: str) -> None:
    """Pick the matched pairs, moving topics between ordinary senders so both sides agree."""
    news, other = ([d for d in halves[label] if d.edge is None] for label in LABELS)
    used: set[str] = set()
    for n, (a, b) in enumerate(recipe.pairs[:EDGE_PER_TRIAL] if trial else recipe.pairs):
        first = next(d for d in news if d.type == a and d.pair is None and d.topic not in used)
        used.add(first.topic)
        second = next(d for d in other if d.type == b and d.pair is None)
        swap = next(d for d in other if d.topic == first.topic and d.pair is None)
        second.topic, swap.topic = swap.topic, second.topic
        first.pair = second.pair = f"{prefix}-pair-{n + 1}"


def build(recipe: Recipe, mode: str) -> list[Slot]:
    """Every sender of a run, in block order: the training blocks, then the synthetic test."""
    trial = mode == "trial"
    plan = [("train", b) for b in range(1 if trial else recipe.train_blocks)]
    plan += [("test", b) for b in range(0 if trial else recipe.test_blocks)]
    counts: dict[Any, list[int]] = defaultdict(lambda: [0] * len(recipe.email_counts))
    turns: dict[Any, int] = defaultdict(int)
    slots: list[Slot] = []
    for split, block in plan:
        rng = random.Random(f"{recipe.seed}/{split}/{block}")
        halves = {label: _drafts(recipe, label, block, trial, rng) for label in LABELS}
        _match(recipe, halves, trial, f"{split}-{block}")
        rows = [(label, d) for label in LABELS for d in halves[label]]
        rng.shuffle(rows)
        rules: dict[str, list[int]] = defaultdict(lambda: [0] * len(recipe.rules))
        for label, d in rows:
            bucket = deal(
                [s for s, _ in recipe.email_counts], counts[split, label, d.edge or d.difficulty]
            )
            values = recipe.email_counts[bucket][1]
            turn = turns[split, label, bucket]
            turns[split, label, bucket] += 1
            slots.append(
                Slot(
                    id="",
                    split=split,
                    block=block,
                    label=label,
                    topic=d.topic,
                    type=d.type,
                    difficulty=d.difficulty,
                    edge=d.edge,
                    emails=values[turn % len(values)],
                    rule=list(recipe.rules)[deal(list(recipe.rules.values()), rules[label])],
                    pair=d.pair,
                )
            )
    numbers: dict[str, int] = defaultdict(int)
    out = []
    for slot in slots:
        numbers[slot.split] += 1
        out.append(replace(slot, id=f"{slot.split}-{numbers[slot.split]:04d}"))
    return out


@dataclass(frozen=True)
class Brief:
    """Style choices for one attempt at one sender. A new attempt draws again."""

    tone: str
    name: str
    format: str
    footer: str
    place: str
    angle: str
    words: tuple[int, int]
    local: str
    subdomain: str
    initial: str
    plain: bool
    start: date
    gap: int


def brief(recipe: Recipe, slot: Slot, attempt: int) -> Brief:
    """The two senders of a pair draw the same style; only their addresses differ."""
    styles = recipe.styles
    shared = random.Random(f"{recipe.seed}/{slot.pair or slot.id}/{attempt}")
    own = random.Random(f"{recipe.seed}/{slot.id}/{attempt}/address")
    tone, name, format_, footer, place, angle = (
        shared.choice(styles[k])
        for k in ("tones", "names", "formats", "footers", "places", "angles")
    )
    low, high = styles["short_length"] if slot.edge == "short" else shared.choice(styles["lengths"])

    def draw(weights: dict[str, int]) -> str:
        return own.choices(list(weights), list(weights.values()))[0]

    local = "no-reply" if slot.edge == "no-reply" else draw(styles["addresses"][slot.label])
    return Brief(
        tone,
        name,
        format_,
        footer,
        place,
        angle,
        (low, high),
        local,
        draw(styles["subdomains"]),
        shared.choice("ABCDEFGHIJKLMNOPQRSTUVW"),
        shared.random() < styles["plain_text"],
        date(shared.choice((2023, 2024, 2025)), shared.randint(1, 12), shared.randint(1, 28)),
        shared.choice((1, 7, 7, 14, 30)),
    )


def summary(slots: list[Slot]) -> dict[str, dict[str, int]]:
    """Counts by every dimension, for the plan command, the checks and the report."""
    out: dict[str, dict[str, int]] = {
        k: {}
        for k in ("split", "label", "topic", "type", "difficulty", "edge", "emails", "rule", "pair")
    }

    def add(key: str, value: str) -> None:
        out[key][value] = out[key].get(value, 0) + 1

    for s in slots:
        add("split", s.split)
        add("label", f"{s.split}/{s.label}")
        add("topic", f"{s.split}/{s.topic}/{s.label}")
        add("type", f"{s.split}/{s.type}")
        add("difficulty", f"{s.split}/{s.label}/{s.difficulty}")
        add("emails", f"{s.split}/{s.label}/{s.emails}")
        add("rule", f"{s.split}/{s.label}/{s.rule}")
        if s.edge:
            add("edge", f"{s.split}/{s.edge}")
        if s.pair:
            add("pair", s.split)
    return {k: dict(sorted(v.items())) for k, v in out.items()}
