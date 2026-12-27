"""Domain rules, with the cases the app shares (spec 124, FR-001 to FR-004)."""

import json
from pathlib import Path
from typing import Any

import pytest
from news_reader_news_bluesky.rules import Rule, Rules

SHARED: dict[str, Any] = json.loads(
    (Path(__file__).parents[4] / "packages/contracts/fixtures/domain-rule-cases.json").read_text()
)


def shared_rules(reverse: bool = False) -> Rules:
    rules = [Rule(r["source"], r["host"], r["section"], r["belongs"]) for r in SHARED["rules"]]
    return Rules(reversed(rules) if reverse else rules)


@pytest.mark.parametrize("case", SHARED["cases"], ids=lambda case: case["name"])
@pytest.mark.parametrize("reverse", [False, True])
def test_the_most_specific_rule_decides(case: dict[str, Any], reverse: bool) -> None:
    assert shared_rules(reverse).owner(case["url"]) == case["owner"]


def test_left_out_reads_only_the_sources_own_rules() -> None:
    rules = shared_rules()
    assert rules.left_out("https://give.propublica.org/donate", "propublica")
    assert not rules.left_out("https://propublica.org/article/x", "propublica")
    assert not rules.left_out("https://give.propublica.org/donate", "hcn")
    assert not rules.left_out("https://unknown.test/", "propublica")
