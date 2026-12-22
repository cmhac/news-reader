from __future__ import annotations

from dataclasses import replace

from news_reader_newsletter_model.train import sender_scores
from news_reader_newsletter_training import fit
from news_reader_newsletter_training.fit import Tally
from news_reader_newsletter_training.records import Record


def test_tally_and_auc() -> None:
    scores, labels = [0.9, 0.4, 0.5, 0.1], [True, True, False, False]
    assert fit.tally(scores, labels, 0.45) == Tally(2, 1, 2, 1)
    assert fit.auc(scores, labels) == 0.75
    assert fit.auc([0.5, 0.5], [True, False]) == 0.5


def _split(records: list[Record]) -> list[Record]:
    """Every fourth sender becomes test data, and the rest fall into two blocks."""
    out = []
    for i, r in enumerate(records):
        new = f"test-{i:04d}" if i % 4 == 0 and not r.pair else r.id
        out.append(replace(r, id=new, block=i % 2))
    return out


def test_without_real_mail_the_cutoff_comes_from_held_out_senders(records: list[Record]) -> None:
    data = _split(records)
    one, two = fit.fit(data, "v", [1, 2]), fit.fit(data, "v", [1, 2])
    assert one.data == two.data
    assert one.cutoff_from == "held-out synthetic senders"
    assert one.held_out["all"].kept >= 0.95 * one.held_out["all"].newsletters
    assert one.bundle.cutoff == one.data["cutoff"]
    assert {"edge short", "difficulty easy", "topic science", "all"} <= set(one.held_out)
    assert one.test["all"].newsletters > 0
    assert [s["senders"] for s in one.stages] == sorted(s["senders"] for s in one.stages)
    assert 0 <= one.stages[-1]["auc"] <= 1


def test_the_tuning_set_only_moves_the_cutoff(records: list[Record]) -> None:
    tuning = [r.sender() for r in records[:40]]
    plain, tuned = fit.fit(records, "v", [2]), fit.fit(records, "v", [2], tuning)
    assert tuned.cutoff_from == "tuning set" and tuned.test == {} and tuned.stages == []
    assert plain.data["trees"] == tuned.data["trees"]
    kept = [
        s >= tuned.bundle.cutoff
        for s, t in zip(sender_scores(fit.scorer(tuned.bundle), tuning), tuning, strict=True)
        if t.newsletter
    ]
    assert sum(kept) >= 0.95 * len(kept) - 1
