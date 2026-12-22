from __future__ import annotations

import csv
from dataclasses import replace
from pathlib import Path

import lightgbm as lgb
import pytest
from news_reader_newsletter_model import train
from news_reader_newsletter_model.featurize import Email
from news_reader_newsletter_model.train import Sender


def _write(path: Path, senders: list[Sender]) -> Path:
    with path.open("w", newline="", encoding="utf-8") as handle:
        w = csv.DictWriter(
            handle, ["display_name", "address", "gold_label", "subjects", "snippets", "body_text"]
        )
        w.writeheader()
        for s in senders:
            w.writerow(
                {
                    "display_name": s.display_name,
                    "address": s.address,
                    "gold_label": "newsletter" if s.newsletter else "not_newsletter",
                    "subjects": train.SEP.join(e.subject for e in s.emails),
                    "snippets": train.SEP.join(e.snippet.replace("&", "&amp;") for e in s.emails),
                    "body_text": train.SEP.join(e.body for e in s.emails),
                }
            )
    return path


def test_read_senders_splits_emails_and_unescapes(tmp_path: Path) -> None:
    path = tmp_path / "s.csv"
    with path.open("w", newline="", encoding="utf-8") as handle:
        w = csv.writer(handle)
        w.writerow(["display_name", "address", "gold_label", "subjects", "snippets", "body_text"])
        w.writerow(["A", "a@x.org", "newsletter", "s1 || s2", "it&#39;s", ""])
        w.writerow(["B", "b@x.org", "not_newsletter", "", "", ""])
    a, b = train.read_senders(path)
    assert a.newsletter and not b.newsletter
    assert [e.subject for e in a.emails] == ["s1", "s2"]
    assert a.emails[0].snippet == "it's" and a.emails[1].snippet == ""
    assert b.emails == ()
    assert b.seen() == (Email("B", "b@x.org"),)


def test_training_rows_add_body_blanked_copies() -> None:
    s = Sender(
        "A@x.org", "A", True, (Email("A", "A@x.org", "s", "", "body"), Email("A", "A@x.org", "t"))
    )
    rows = train.training_rows([s, Sender("b@y.org", "B", False)])
    assert [(e.subject, e.body, y, g) for e, y, g in rows] == [
        ("s", "body", 1, "a@x.org"),
        ("s", "", 1, "a@x.org"),
        ("t", "", 1, "a@x.org"),
        ("", "", 0, "b@y.org"),
    ]
    assert [e.body for e in s.seen(blank_body=True)] == ["", ""]


def test_flatten_tree_rejects_categorical() -> None:
    with pytest.raises(ValueError, match="numerical"):
        train.flatten_tree({"decision_type": "==", "split_feature": 0})


def test_bundle_matches_lightgbm(senders: list[Sender]) -> None:
    bundle, data = train.train_bundle(senders, "v", 0.4, {"note": 1})
    assert data["version"] == "v" and data["cutoff"] == 0.4 and data["report"] == {"note": 1}
    assert len(bundle.trees) == train.PARAMS["num_iterations"]
    assert isinstance(lgb.__version__, str)


def test_bundle_check_catches_disagreement(
    senders: list[Sender], monkeypatch: pytest.MonkeyPatch
) -> None:
    original = train.flatten_tree

    def broken(node: dict[str, object]) -> dict[str, list[object]]:
        out = original(node)
        out["leaf"] = [v + 1.0 for v in out["leaf"]]
        return out

    monkeypatch.setattr(train, "flatten_tree", broken)
    with pytest.raises(AssertionError, match="disagrees"):
        train.train_bundle(senders, "v")


def test_training_is_deterministic(senders: list[Sender]) -> None:
    assert train.train_bundle(senders, "v")[1] == train.train_bundle(senders, "v")[1]


def test_cutoff_for_recall() -> None:
    scores, labels = [0.9, 0.8, 0.1, 0.5, 0.05], [True, True, True, False, False]
    assert train.cutoff_for_recall(scores, labels, 1.0) == 0.1
    assert train.cutoff_for_recall(scores, labels, 0.6) == 0.8
    with pytest.raises(ValueError, match="no newsletters"):
        train.cutoff_for_recall([0.1], [False], 0.95)


def test_sender_scores_take_the_best_email() -> None:
    s = Sender("a@x.org", "A", True, (Email("A", "a@x.org", "low"), Email("A", "a@x.org", "high")))
    assert train.sender_scores(lambda e: 0.9 if e.subject == "high" else 0.1, [s]) == [0.9]


def test_gate_and_final_bundle(senders: list[Sender], tmp_path: Path) -> None:
    dev, test = senders[:30], senders[30:]
    passed = train.check_gate(dev, test, 0, 0, folds=2, seeds=1)
    assert passed.passed and passed.report["passed"]
    assert set(passed.report) >= {"cutoff", "full", "body_blanked"}
    failed = train.check_gate(dev, test, 100, 0, folds=2, seeds=1)
    assert not failed.passed
    final = train.final_bundle(senders, "v9", folds=2, seeds=1)
    assert final["version"] == "v9" and final["report"]["senders"] == len(senders)
    assert 0 < final["cutoff"] < 1
    assert (
        train.read_senders(_write(tmp_path / "x.csv", senders[:3]))[0].address == senders[0].address
    )


def _sender(name: str, newsletter: bool, texts: list[str], group: str | None = None) -> Sender:
    address = f"{name}@{name}.example"
    emails = tuple(Email(name, address, t, "", t) for t in texts)
    return Sender(address, name, newsletter, emails, group)


def test_equal_senders_share_the_weight() -> None:
    senders = [_sender("a", True, ["one"] * 3), _sender("b", False, ["two"])]
    weights = train._row_weights(senders)
    assert len(weights) == 8 and sum(weights) == pytest.approx(8)
    assert sum(weights[:6]) == pytest.approx(sum(weights[6:]))


def test_equal_senders_count_once_in_the_vocabulary() -> None:
    senders = [_sender("a", True, ["loud"] * 5), _sender("b", False, ["shared"]), _sender("c", False, ["shared"]), Sender("d@d.example", "d", False)]  # fmt: skip
    assert "loud" in train.fit_featurizer(senders).blocks[2].terms
    assert train.fit_featurizer(senders, equal_senders=True).blocks[2].terms == (
        "shared",
        "shared shared",
    )


def test_equal_senders_changes_the_model_and_stays_repeatable(senders: list[Sender]) -> None:
    more = [*senders, _sender("zed", True, ["the weekly essay"] * 8)]
    plain, equal = train.train_bundle(more, "v")[1], train.train_bundle(more, "v", equal_senders=True)[1]  # fmt: skip
    assert plain != equal
    assert equal == train.train_bundle(more, "v", equal_senders=True)[1]


def test_a_group_stays_in_one_fold(senders: list[Sender], monkeypatch: pytest.MonkeyPatch) -> None:
    paired = [replace(s, group=f"pair-{i // 2}") for i, s in enumerate(senders)]
    seen: list[set[str]] = []
    original = train.train_bundle

    def spy(part: list[Sender], *args: object, **kwargs: object) -> object:
        seen.append({s.fold_group for s in part})
        return original(part, "v")

    monkeypatch.setattr(train, "train_bundle", spy)
    train.oof_sender_scores(paired, folds=2, seeds=1)
    assert seen[0].isdisjoint(seen[1])
