"""The `eval` command: hierarchical F1 of a model against reviewed paths (SC-002).

The packaged smoke set holds invented items only. A real gold file (Chris's reviewed items) stays
outside the repo and is passed with `--gold`; scores are printed, item text never is.
"""

from __future__ import annotations

import json
from collections.abc import Sequence
from dataclasses import dataclass
from importlib import resources
from pathlib import Path

from .models import Kind
from .run import Labeller

__all__ = ["EvalError", "GoldItem", "Scores", "evaluate", "hierarchical_f1", "read_gold"]


class EvalError(Exception):
    pass


@dataclass(frozen=True)
class GoldItem:
    text: str
    kind: Kind
    path: list[str]


@dataclass(frozen=True)
class Scores:
    items: int
    top: float
    second: float
    full: float

    def render(self, model: str) -> str:
        return (
            f"eval {model}: {self.items} items, hierarchical F1 top level {self.top:.3f}, "
            f"second level {self.second:.3f}, full path {self.full:.3f}"
        )


def read_gold(path: Path | None) -> list[GoldItem]:
    """JSON lines of `{"text", "kind": "news"|"newsletter", "path": [codes, top first]}`."""
    if path is None:
        raw = resources.files(__package__).joinpath("data/eval-smoke.jsonl").read_text("utf-8")
    else:
        try:
            raw = path.read_text(encoding="utf-8")
        except OSError as error:
            raise EvalError(f"cannot read the gold file ({type(error).__name__})") from None
    items = []
    for number, line in enumerate(raw.splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
            kind, gold = row["kind"], row["path"]
            if kind not in ("news", "newsletter") or not gold or not isinstance(row["text"], str):
                raise ValueError
            items.append(GoldItem(row["text"], kind, [str(c) for c in gold]))
        except (ValueError, KeyError, TypeError):
            raise EvalError(f"line {number} is not a gold item") from None
    if not items:
        raise EvalError("the gold file has no items")
    return items


def hierarchical_f1(
    pairs: Sequence[tuple[Sequence[str], Sequence[str]]], depth: int | None
) -> float:
    """Micro-averaged over (predicted, gold) paths, each cut to `depth` levels (None: whole)."""
    hit = predicted = expected = 0
    for guess, gold in pairs:
        p, g = set(guess[:depth]), set(gold[:depth])
        hit += len(p & g)
        predicted += len(p)
        expected += len(g)
    if not hit:
        return 0.0
    precision, recall = hit / predicted, hit / expected
    return 2 * precision * recall / (precision + recall)


def evaluate(model: Labeller, items: Sequence[GoldItem]) -> Scores:
    pairs: list[tuple[Sequence[str], Sequence[str]]] = []
    for kind in ("news", "newsletter"):
        group = [i for i in items if i.kind == kind]
        if group:
            labels = model.label([i.text for i in group], kind)
            pairs += [(lab.decoded.main, i.path) for lab, i in zip(labels, group, strict=True)]
    return Scores(
        len(pairs),
        hierarchical_f1(pairs, 1),
        hierarchical_f1(pairs, 2),
        hierarchical_f1(pairs, None),
    )
