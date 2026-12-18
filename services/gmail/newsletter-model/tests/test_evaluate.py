from __future__ import annotations

import copy
import json
import math
from pathlib import Path
from typing import Any

import pytest
from news_reader_newsletter_model.evaluate import (
    FORMAT,
    BundleError,
    Tree,
    load_bundle,
    parse_bundle,
)
from news_reader_newsletter_model.featurize import Email

FIXTURES = Path(__file__).parent / "fixtures"
RAW = (FIXTURES / "tiny-bundle.json").read_text(encoding="utf-8")


def data() -> dict[str, Any]:
    return dict(json.loads(RAW))


def test_parity_fixture_scores_and_vectors() -> None:
    bundle = load_bundle(RAW)
    parity = json.loads((FIXTURES / "parity.json").read_text(encoding="utf-8"))
    assert parity["cases"]
    for case in parity["cases"]:
        email = Email(**case["email"])
        vector = bundle.featurizer.vector(email)
        assert {str(k): v for k, v in vector.items()} == pytest.approx(case["vector"], abs=1e-12)
        assert bundle.score(email).score == pytest.approx(case["score"], abs=1e-12)


def test_suggest_follows_the_cutoff() -> None:
    low = load_bundle(json.dumps({**data(), "cutoff": 0.0}))
    high = load_bundle(json.dumps({**data(), "cutoff": 1.0}))
    e = Email("Harbor Weekly", "newsletter@news.example.com", "Issue #3", "", "")
    assert low.score(e).suggest is True
    assert high.score(e).suggest is False


def test_pinned_version() -> None:
    assert load_bundle(RAW, "test-tiny").version == "test-tiny"
    with pytest.raises(BundleError, match="pinned"):
        load_bundle(RAW, "other")


def _tree(**over: Any) -> Tree:
    base: dict[str, Any] = {
        "feature": (0,),
        "threshold": (0.5,),
        "left": (-1,),
        "right": (-2,),
        "default_left": (True,),
        "missing": (0,),
        "leaf": (1.0, 2.0),
    }
    base.update(over)
    return Tree(**base)


def test_tree_walk_follows_lightgbm_missing_rules() -> None:
    assert _tree().value({}) == 1.0
    assert _tree().value({0: 0.7}) == 2.0
    assert _tree(missing=(1,), default_left=(False,)).value({}) == 2.0
    assert _tree(missing=(1,)).value({0: 0.7}) == 2.0
    assert _tree(missing=(2,), default_left=(False,)).value({0: math.nan}) == 2.0
    assert _tree(missing=(2,)).value({0: 0.0}) == 1.0
    assert _tree().value({0: math.nan}) == 1.0  # NaN reads as zero
    assert (
        _tree(
            feature=(), threshold=(), left=(), right=(), default_left=(), missing=(), leaf=(3.0,)
        ).value({})
        == 3.0
    )


BAD: list[tuple[str, Any]] = [
    ("not JSON", "{"),
    ("not a newsletter", "[]"),
    ("not a newsletter", {"format": "x"}),
    ("no version", {"version": ""}),
    ("cut-off", {"cutoff": 2}),
    ("cut-off", {"cutoff": "0.5"}),
    ("shape", {"shape": ["lp_len"]}),
    ("blocks are invalid", {"blocks": "x"}),
    ("blocks are invalid", {"blocks": []}),
    ("no trees", {"trees": []}),
    ("sigmoid", {"sigmoid": 0}),
]


@pytest.mark.parametrize(("message", "change"), BAD)
def test_bad_bundles(message: str, change: Any) -> None:
    raw = (
        change
        if isinstance(change, str)
        else json.dumps({**data(), **change} if "format" not in change else change)
    )
    with pytest.raises(BundleError, match=message):
        load_bundle(raw)


def test_bad_bundle_bytes() -> None:
    with pytest.raises(BundleError, match="not JSON"):
        load_bundle(b"\xff\xfe")


def _with_block(i: int, block: Any) -> dict[str, Any]:
    d = copy.deepcopy(data())
    d["blocks"][i] = block
    return d


def test_bad_blocks() -> None:
    good = data()["blocks"][0]
    with pytest.raises(BundleError, match="blocks are invalid"):
        parse_bundle(_with_block(0, {**good, "name": "other"}))
    with pytest.raises(BundleError, match="blocks are invalid"):
        parse_bundle(_with_block(0, "x"))
    with pytest.raises(BundleError, match="terms"):
        parse_bundle(_with_block(0, {**good, "terms": [1]}))
    with pytest.raises(BundleError, match="numbers"):
        parse_bundle(_with_block(0, {**good, "idf": ["x"]}))
    with pytest.raises(BundleError, match="length"):
        parse_bundle(_with_block(0, {**good, "idf": good["idf"][:-1]}))


def _with_tree(**over: Any) -> dict[str, Any]:
    d = copy.deepcopy(data())
    d["trees"][0] = {**d["trees"][0], **over} if over else "x"
    return d


def test_bad_trees() -> None:
    t = data()["trees"][0]
    n = len(t["feature"])
    cases: list[tuple[str, dict[str, Any]]] = [
        ("integers", {"feature": "x"}),
        ("integers", {"left": [0.5] * n}),
        ("length", {"left": t["left"][:-1]}),
        ("tree shape", {"leaf": t["leaf"][:-1]}),
        ("tree shape", {"feature": [10**9] * n}),
        ("tree shape", {"left": [n] * n}),
        ("tree shape", {"right": [-(n + 2)] * n}),
        ("tree shape", {"missing": [5] * n}),
    ]
    for message, over in cases:
        with pytest.raises(BundleError, match=message):
            parse_bundle(_with_tree(**over))
    with pytest.raises(BundleError, match="not an object"):
        parse_bundle(_with_tree())


def test_format_constant() -> None:
    assert data()["format"] == FORMAT
