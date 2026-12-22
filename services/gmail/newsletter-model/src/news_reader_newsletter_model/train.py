"""Train the newsletter sender model, choose its cut-off and check the ship gate (spec 095 R3).

Training rows are emails, not senders: each of a sender's sampled emails (up to 3) is a row
with the sender's label, plus a copy with the body blanked (the app's first pass sees only the
subject and snippet). A sender with no email gets one name-only row. A sender counts as
suggested when any of its emails scores at or above the cut-off, which is what the worker does.

The labelled senders are private (FR-012): this module reads them from paths it is given and
writes the bundle wherever it is told, never into the repository. LightGBM, scikit-learn and
numpy are imported here only; the worker never imports this module.
"""

from __future__ import annotations

import csv
import html
import math
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Any

from .evaluate import Bundle, bundle_json, parse_bundle
from .featurize import Email, Featurizer, block_tokens, fit_block

__all__ = [
    "PARAMS",
    "GateResult",
    "Sender",
    "check_gate",
    "cutoff_for_recall",
    "fit_featurizer",
    "flatten_tree",
    "oof_sender_scores",
    "read_senders",
    "sender_scores",
    "train_bundle",
    "training_rows",
]

# The experiment's settings (exp-gbm v3, Dec 17), made deterministic.
PARAMS: dict[str, Any] = {
    "objective": "binary",
    "num_iterations": 200,
    "learning_rate": 0.05,
    "num_leaves": 4,
    "min_data_in_leaf": 5,
    "bagging_fraction": 0.8,
    "bagging_freq": 1,
    "feature_fraction": 0.3,
    "lambda_l2": 1.0,
    "seed": 0,
    "deterministic": True,
    "force_col_wise": True,
    "num_threads": 1,
    "verbose": -1,
}
TEXT_MAX_TERMS = 3000
SEP = " || "


@dataclass(frozen=True)
class Sender:
    address: str
    display_name: str
    newsletter: bool
    emails: tuple[Email, ...] = field(default=())
    # Senders with the same group stay in one fold; without one, the address is the group.
    group: str | None = None

    @property
    def fold_group(self) -> str:
        return (self.group or self.address).lower()

    def name_only(self) -> Email:
        return Email(self.display_name, self.address)

    def seen(self, blank_body: bool = False) -> tuple[Email, ...]:
        """The emails a run would score; a sender with none is scored on its name alone."""
        if not self.emails:
            return (self.name_only(),)
        return tuple(replace(e, body="") for e in self.emails) if blank_body else self.emails


def _parts(value: str) -> list[str]:
    return value.split(SEP) if value else []


def read_senders(path: Path) -> list[Sender]:
    """Senders from a split CSV (split-v2 columns)."""
    senders = []
    with path.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            name, address = row["display_name"], row["address"]
            subjects, snippets, bodies = (
                _parts(row["subjects"]),
                _parts(row["snippets"]),
                _parts(row["body_text"]),
            )
            count = max(len(subjects), len(snippets), len(bodies))

            def at(items: list[str], i: int) -> str:
                return items[i] if i < len(items) else ""

            emails = tuple(
                Email(name, address, at(subjects, i), html.unescape(at(snippets, i)), at(bodies, i))
                for i in range(count)
            )
            senders.append(Sender(address, name, row["gold_label"] == "newsletter", emails))
    return senders


def training_rows(senders: Iterable[Sender]) -> list[tuple[Email, int, str]]:
    """(email, label, group) rows: each email, its body-blanked copy, or a name-only row."""
    rows = []
    for s in senders:
        label, group = int(s.newsletter), s.address.lower()
        for e in s.seen():
            rows.append((e, label, group))
            if e.body:
                rows.append((replace(e, body=""), label, group))
    return rows


def _row_weights(senders: Sequence[Sender]) -> list[float]:
    """One weight per training row: each sender's rows add up to the same total, mean 1."""
    counts = [len(training_rows([s])) for s in senders]
    scale = sum(counts) / len(senders)
    return [scale / n for n in counts for _ in range(n)]


def fit_featurizer(senders: Sequence[Sender], equal_senders: bool = False) -> Featurizer:
    """Name and domain blocks from one document per sender; the text block from every email.

    With ``equal_senders`` the text block sees one document per sender holding each of its terms
    once, so a sender with ten emails shapes the vocabulary no more than a sender with one.
    """
    unique = {(s.address.lower(), s.display_name): s.name_only() for s in senders}
    ids = [block_tokens(e) for e in unique.values()]
    if equal_senders:
        texts = [
            list({t for e in s.emails for t in block_tokens(e)["text"]})
            for s in senders
            if s.emails
        ]
    else:
        texts = [block_tokens(e)["text"] for s in senders for e in s.emails]
    return Featurizer(
        (
            fit_block("name", (t["name"] for t in ids)),
            fit_block("domain", (t["domain"] for t in ids)),
            fit_block("text", texts, max_terms=TEXT_MAX_TERMS),
        )
    )


def flatten_tree(node: Mapping[str, Any]) -> dict[str, list[Any]]:
    """One ``dump_model()`` tree as the bundle's arrays (contracts/model-bundle.md)."""
    out: dict[str, list[Any]] = {
        k: [] for k in ("feature", "threshold", "left", "right", "default_left", "missing", "leaf")
    }
    kinds = {"None": 0, "Zero": 1, "NaN": 2}

    def walk(n: Mapping[str, Any]) -> int:
        if "leaf_value" in n:
            out["leaf"].append(float(n["leaf_value"]))
            return ~(len(out["leaf"]) - 1)
        if n.get("decision_type") != "<=":
            raise ValueError("only numerical splits are supported")
        i = len(out["feature"])
        out["feature"].append(int(n["split_feature"]))
        out["threshold"].append(float(n["threshold"]))
        out["default_left"].append(int(bool(n["default_left"])))
        out["missing"].append(kinds[str(n["missing_type"])])
        out["left"].append(0)
        out["right"].append(0)
        out["left"][i] = walk(n["left_child"])
        out["right"][i] = walk(n["right_child"])
        return i

    walk(node)
    return out


def _matrix(featurizer: Featurizer, emails: Sequence[Email]) -> Any:
    from scipy import sparse  # type: ignore[import-untyped]

    rows, cols, vals = [], [], []
    for r, e in enumerate(emails):
        for c, v in featurizer.vector(e).items():
            rows.append(r)
            cols.append(c)
            vals.append(v)
    return sparse.csr_matrix((vals, (rows, cols)), shape=(len(emails), featurizer.width))


def train_bundle(
    senders: Sequence[Sender],
    version: str,
    cutoff: float = 0.5,
    report: Mapping[str, Any] = {},
    equal_senders: bool = False,
) -> tuple[Bundle, dict[str, Any]]:
    """Fit the featurizer and trees on ``senders``; return the bundle and its JSON.

    ``equal_senders`` (spec 117) makes every sender count the same, however many emails it has.
    """
    import lightgbm as lgb

    featurizer = fit_featurizer(senders, equal_senders)
    rows = training_rows(senders)
    x = _matrix(featurizer, [e for e, _, _ in rows])
    weight = _row_weights(senders) if equal_senders else None
    booster = lgb.train(PARAMS, lgb.Dataset(x, label=[y for _, y, _ in rows], weight=weight))
    trees = [flatten_tree(t["tree_structure"]) for t in booster.dump_model()["tree_info"]]
    data = bundle_json(version, cutoff, featurizer, trees, report)
    bundle = parse_bundle(data)
    expected = booster.predict(x)
    for (e, _, _), p in zip(rows, expected, strict=True):
        if abs(bundle.score(e).score - float(p)) > 1e-9:
            raise AssertionError("bundle evaluator disagrees with LightGBM")
    return bundle, data


def sender_scores(
    score: Callable[[Email], float], senders: Sequence[Sender], blank_body: bool = False
) -> list[float]:
    """Each sender's highest email score (what decides suggestion in the worker)."""
    return [max(score(e) for e in s.seen(blank_body)) for s in senders]


def _scorer(bundle: Bundle) -> Callable[[Email], float]:
    return lambda e: bundle.score(e).score


def cutoff_for_recall(scores: Sequence[float], labels: Sequence[bool], recall: float) -> float:
    """The highest cut-off that keeps at least ``recall`` of the newsletters."""
    positives = sorted((s for s, y in zip(scores, labels, strict=True) if y), reverse=True)
    if not positives:
        raise ValueError("no newsletters to keep")
    return positives[math.ceil(recall * len(positives)) - 1]


def oof_sender_scores(
    senders: Sequence[Sender], folds: int = 5, seeds: int = 3, equal_senders: bool = False
) -> list[float]:
    """Out-of-fold sender scores, grouped by address (or ``Sender.group``), averaged over ``seeds`` shuffles."""
    from sklearn.model_selection import (  # type: ignore[import-untyped]
        StratifiedGroupKFold,
    )

    labels = [int(s.newsletter) for s in senders]
    groups = [s.fold_group for s in senders]
    out = [0.0] * len(senders)
    for seed in range(seeds):
        split = StratifiedGroupKFold(folds, shuffle=True, random_state=seed)
        for train, valid in split.split(senders, labels, groups):
            bundle, _ = train_bundle(
                [senders[i] for i in train], "oof", equal_senders=equal_senders
            )
            scores = sender_scores(_scorer(bundle), [senders[i] for i in valid])
            for i, s in zip(valid, scores, strict=True):
                out[int(i)] += s / seeds
    return out


@dataclass(frozen=True)
class GateResult:
    passed: bool
    report: dict[str, Any]


def _counts(scores: Sequence[float], labels: Sequence[bool], cutoff: float) -> dict[str, int]:
    tp = sum(1 for s, y in zip(scores, labels, strict=True) if y and s >= cutoff)
    fp = sum(1 for s, y in zip(scores, labels, strict=True) if not y and s >= cutoff)
    pos = sum(labels)
    return {
        "newsletters": pos,
        "kept": tp,
        "others": len(labels) - pos,
        "dropped": len(labels) - pos - fp,
    }


def check_gate(
    dev: Sequence[Sender],
    test: Sequence[Sender],
    min_kept: int,
    min_dropped: int,
    recall: float = 0.95,
    folds: int = 5,
    seeds: int = 3,
) -> GateResult:
    """Train on dev, pick the cut-off on dev folds, score test once (full and body-blanked)."""
    labels = [s.newsletter for s in dev]
    cutoff = cutoff_for_recall(oof_sender_scores(dev, folds, seeds), labels, recall)
    bundle, _ = train_bundle(dev, "gate", cutoff)
    test_labels = [s.newsletter for s in test]
    report: dict[str, Any] = {"cutoff": cutoff, "min_kept": min_kept, "min_dropped": min_dropped}
    passed = True
    for name, blank in (("full", False), ("body_blanked", True)):
        c = _counts(sender_scores(_scorer(bundle), test, blank), test_labels, cutoff)
        report[name] = c
        passed = passed and c["kept"] >= min_kept and c["dropped"] >= min_dropped
    report["passed"] = passed
    return GateResult(passed, report)


def final_bundle(
    senders: Sequence[Sender], version: str, recall: float = 0.95, folds: int = 5, seeds: int = 3
) -> dict[str, Any]:
    """The shipped bundle: trained on every labelled sender, cut-off from grouped folds."""
    labels = [s.newsletter for s in senders]
    oof = oof_sender_scores(senders, folds, seeds)
    cutoff = cutoff_for_recall(oof, labels, recall)
    report = {"recall_target": recall, "oof": _counts(oof, labels, cutoff), "senders": len(senders)}
    _, data = train_bundle(senders, version, cutoff, report)
    return data
