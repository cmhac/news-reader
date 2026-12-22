"""The `eval` scores (SC-002): hierarchical F1 and the gold file reader."""

import json
from pathlib import Path

import pytest
from news_reader_topics.evaluate import EvalError, GoldItem, evaluate, hierarchical_f1, read_gold
from topics_fakes import ELECTION, POLITICS, FakeLabeller


def test_hierarchical_f1_counts_shared_ancestors_per_depth() -> None:
    pairs = [(["a", "b", "c"], ["a", "b", "d"]), (["x"], ["a", "b"])]
    assert hierarchical_f1(pairs, 1) == pytest.approx(0.5)
    # depth 2: hits 2 of 3 predicted and 2 of 4 expected
    assert hierarchical_f1(pairs, 2) == pytest.approx(2 * (2 / 3) * (2 / 4) / (2 / 3 + 2 / 4))
    assert hierarchical_f1(pairs, None) == pytest.approx(2 * (2 / 4) * (2 / 5) / (2 / 4 + 2 / 5))
    assert hierarchical_f1([(["x"], ["y"])], None) == 0.0


def test_the_packaged_smoke_set_holds_news_and_newsletters() -> None:
    items = read_gold(None)
    assert len(items) >= 10 and {i.kind for i in items} == {"news", "newsletter"}


def test_evaluate_labels_each_kind_once_and_scores_the_main_path() -> None:
    model = FakeLabeller()
    items = [
        GoldItem("one", "news", [POLITICS, ELECTION]),
        GoldItem("two", "news", [POLITICS]),
        GoldItem("three", "newsletter", ["15000000"]),
    ]
    scores = evaluate(model, items)
    assert [kind for _, kind in model.calls] == ["news", "newsletter"]
    assert scores.items == 3
    assert scores.top == pytest.approx(2 / 3)
    assert "eval distilled: 3 items" in scores.render("distilled")


def test_evaluate_skips_a_kind_with_no_items() -> None:
    model = FakeLabeller()
    evaluate(model, [GoldItem("one", "newsletter", [POLITICS])])
    assert [kind for _, kind in model.calls] == ["newsletter"]


def test_read_gold_rejects_bad_files(tmp_path: Path) -> None:
    with pytest.raises(EvalError, match="cannot read"):
        read_gold(tmp_path / "missing.jsonl")
    empty = tmp_path / "empty.jsonl"
    empty.write_text("\n", encoding="utf-8")
    with pytest.raises(EvalError, match="no items"):
        read_gold(empty)
    for bad in [
        '{"text": "t", "kind": "tweet", "path": ["a"]}',
        '{"text": "t", "kind": "news"}',
        '{"text": 1, "kind": "news", "path": ["a"]}',
        "not json",
        '{"text": "t", "kind": "news", "path": []}',
    ]:
        f = tmp_path / "bad.jsonl"
        f.write_text(bad + "\n", encoding="utf-8")
        with pytest.raises(EvalError, match="line 1"):
            read_gold(f)


def test_read_gold_reads_a_file_outside_the_repo(tmp_path: Path) -> None:
    f = tmp_path / "gold.jsonl"
    f.write_text(json.dumps({"text": "t", "kind": "news", "path": [POLITICS]}) + "\n", "utf-8")
    assert read_gold(f) == [GoldItem("t", "news", [POLITICS])]
