"""Train on a dataset, choose the cut-off and count results (spec 117 FR-009, FR-028, FR-029)."""

from __future__ import annotations

import bisect
from collections import defaultdict
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass
from typing import Any

from news_reader_newsletter_model.evaluate import Bundle, parse_bundle
from news_reader_newsletter_model.featurize import Email
from news_reader_newsletter_model.train import (
    Sender,
    cutoff_for_recall,
    oof_sender_scores,
    sender_scores,
    train_bundle,
)

from .records import Record, senders

__all__ = ["RECALL", "Fitted", "Tally", "auc", "fit", "groups", "scorer", "tally"]

RECALL = 0.95
FOLDS = 5


@dataclass(frozen=True)
class Tally:
    """Newsletters kept and other senders screened out, at one cut-off."""

    newsletters: int
    kept: int
    others: int
    screened: int


def tally(scores: Sequence[float], labels: Sequence[bool], cutoff: float) -> Tally:
    pairs = list(zip(scores, labels, strict=True))
    return Tally(
        sum(y for _, y in pairs),
        sum(y and s >= cutoff for s, y in pairs),
        sum(not y for _, y in pairs),
        sum(not y and s < cutoff for s, y in pairs),
    )


def auc(scores: Sequence[float], labels: Sequence[bool]) -> float:
    """How often a newsletter outscores another sender. It needs no cut-off; 1 is perfect."""
    others = sorted(s for s, y in zip(scores, labels, strict=True) if not y)
    news = [s for s, y in zip(scores, labels, strict=True) if y]
    wins = sum(bisect.bisect_left(others, s) + bisect.bisect_right(others, s) for s in news)
    return wins / (2 * len(news) * len(others))


def groups(records: Sequence[Record], scores: Sequence[float], cutoff: float) -> dict[str, Tally]:
    """Results for each edge case, difficulty level and topic, and overall."""
    parts: dict[str, list[tuple[float, bool]]] = defaultdict(list)
    for r, s in zip(records, scores, strict=True):
        names = ["all", f"difficulty {r.difficulty}", f"topic {r.topic}"]
        names += [f"edge {r.edge}"] if r.edge else []
        for name in names:
            parts[name].append((s, r.label == "newsletter"))
    return {
        name: tally([s for s, _ in part], [y for _, y in part], cutoff)
        for name, part in sorted(parts.items())
    }


def scorer(bundle: Bundle) -> Callable[[Email], float]:
    return lambda e: bundle.score(e).score


@dataclass(frozen=True)
class Fitted:
    bundle: Bundle
    data: dict[str, Any]
    cutoff_from: str  # "tuning set" or "held-out synthetic senders"
    held_out: dict[str, Tally]
    test: dict[str, Tally]
    stages: list[dict[str, float]]


def fit(
    records: Sequence[Record],
    version: str,
    stages: Iterable[int],
    tuning: Sequence[Sender] = (),
) -> Fitted:
    """Train the model. The tuning set only moves the cut-off: no real mail is trained on."""
    train, test = senders(records, "train"), senders(records, "test")
    data_in = [r.sender() for r in train]
    labels = [s.newsletter for s in data_in]
    held_out = oof_sender_scores(data_in, FOLDS, seeds=1, equal_senders=True)
    bundle, data = train_bundle(data_in, version, equal_senders=True)
    if any(s.newsletter for s in tuning):
        source = "tuning set"
        scores = sender_scores(scorer(bundle), tuning)
        cutoff = cutoff_for_recall(scores, [s.newsletter for s in tuning], RECALL)
    else:
        source = "held-out synthetic senders"
        cutoff = cutoff_for_recall(held_out, labels, RECALL)
    data["cutoff"] = cutoff
    data["report"] = {"recall_target": RECALL, "cutoff_from": source, "senders": len(train)}
    bundle = parse_bundle(data)
    test_in = [r.sender() for r in test]
    curve = []
    if test:
        for blocks in stages:
            part = [r.sender() for r in train if r.block < blocks]
            stage, _ = train_bundle(part, version, equal_senders=True)
            got = sender_scores(scorer(stage), test_in)
            curve.append({"senders": len(part), "auc": auc(got, [s.newsletter for s in test_in])})
    return Fitted(
        bundle,
        data,
        source,
        groups(train, held_out, cutoff),
        groups(test, sender_scores(scorer(bundle), test_in), cutoff),
        curve,
    )
