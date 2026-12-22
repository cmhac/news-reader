from __future__ import annotations

import json
from dataclasses import replace
from typing import Any

import pytest
from news_reader_newsletter_training import fit, report
from news_reader_newsletter_training.check import Giveaway
from news_reader_newsletter_training.fit import Fitted, Tally
from news_reader_newsletter_training.recipe import Recipe
from news_reader_newsletter_training.records import Record

OK = Tally(40, 38, 60, 40)
FACTS = {
    "run": "full-1", "mode": "full", "version": "v1", "dataset": "d1", "fingerprint": "f", "recipe": "r",
    "code": "c", "models": {"writer": "m"}, "senders": 120, "emails": 300, "cost": 1.5, "times": 2,
}  # fmt: skip


def test_wilson() -> None:
    low, high = report.wilson(95, 100)
    assert (round(low, 3), round(high, 3)) == (0.888, 0.978)
    assert report.wilson(0, 0) == (0.0, 1.0)


@pytest.mark.parametrize(
    ("tuning", "final", "cleared", "why"),
    [
        (OK, Tally(100, 95, 100, 50), True, "kept 95 of 100"),
        (OK, Tally(100, 94, 100, 90), False, "kept 94 of 100"),
        (OK, Tally(100, 100, 100, 49), False, "screened out 49 of 100"),
        (OK, Tally(101, 95, 100, 60), False, "kept 95 of 101"),
        (OK, Tally(49, 49, 100, 100), False, "needs at least 50 newsletters"),
        (OK, Tally(60, 60, 0, 0), False, "some others"),
        (OK, None, False, "under half"),
        (Tally(0, 0, 5, 5), None, False, "no newsletters"),
        (None, None, False, "skipped"),
    ],
)
def test_the_bar(tuning: Tally | None, final: Tally | None, cleared: bool, why: str) -> None:
    v = report.verdict(tuning, final)
    assert v.cleared is cleared and why in v.why


@pytest.fixture(scope="module")
def fitted(records: list[Record]) -> Fitted:
    return fit.fit(records, "v1", [2], [r.sender() for r in records])


def _tests(records: list[Record]) -> dict[str, Any]:
    named = [replace(r, display_name=f"Private Person {i}") for i, r in enumerate(records)]
    return {"tuning": [r.sender() for r in named[:60]], "final": [r.sender() for r in named[60:]]}


def test_real_results_and_the_records(fitted: Fitted, records: list[Record]) -> None:
    real = report.real_results(fitted.bundle, _tests(records))
    assert set(real["final"]) == {"all emails", "one email", "no message body", "fixed rules"}
    rules = real["final"]["fixed rules"]
    assert rules.kept == rules.newsletters and rules.screened == 0
    v = report.verdict(real["tuning"]["all emails"], real["final"]["all emails"])
    public = report.release_record(FACTS, fitted, real, v)
    assert public["real"]["final"]["all emails"]["newsletters"] == rules.newsletters
    assert "Private Person" not in json.dumps(public) and "tuning_mistakes" not in public
    text = report.markdown(FACTS, fitted, real, v, {"short": {"written": 10, "disagreed": 3}}, [Giveaway("sale", "other", 9, 0)])  # fmt: skip
    assert text.startswith("# This model can") and "### Final set" in text
    assert "more than a fifth were thrown out. short" in text and '"sale": 9 other senders' in text
    assert text.count("Private Person") == len(real["tuning_mistakes"]) > 0


def test_a_weak_model_never_sees_the_final_set(fitted: Fitted, records: list[Record]) -> None:
    lenient = replace(fitted.bundle, cutoff=0.0)
    real = report.real_results(lenient, _tests(records))
    assert real["final"] is None
    v = report.verdict(real["tuning"]["all emails"], None)
    public = report.release_record(FACTS, fitted, real, v)
    assert public["real"]["final"] is None and public["cleared"] is False
    assert "### Final set" not in report.markdown(FACTS, fitted, real, v, {}, [])


def test_the_report_without_real_mail(fitted: Fitted) -> None:
    v = report.verdict(None, None)
    more = replace(fitted, test={"all": Tally(1, 1, 0, 0)}, stages=[{"senders": 400.0, "auc": 0.9}])
    text = report.markdown(FACTS, more, None, v, {}, [])
    assert "Skipped: there is no private test list." in text and "| 400.0 | 0.900 |" in text
    assert "None found." in text and "| none |" in text
    assert report.release_record(FACTS, more, None, v)["real"] is None
    perfect: dict[str, Any] = {"tuning": {"all emails": OK}, "final": None, "tuning_mistakes": []}
    assert "None." in report.markdown(FACTS, fitted, perfect, v, {}, [])


def test_the_page_to_read(recipe: Recipe, records: list[Record]) -> None:
    risky = replace(records[0], display_name="<script>alert(1)</script>")
    page = report.review_page(recipe, [risky, *records[1:]])
    assert page.count("<article>") == 50 and "<script>" not in page
    assert all(e.name in page.replace("&#x27;", "'") for e in recipe.edges)
    assert 'name="viewport"' in page
    assert report.review_page(recipe, records[:3]).count("<article>") == 3
