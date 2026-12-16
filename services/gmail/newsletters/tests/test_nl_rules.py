"""Spec 091: the out-of-bounds rule matches the shared fixture."""

from __future__ import annotations

import json
from pathlib import Path

from news_reader_gmail_newsletters.rules import BASE_QUERY, OUT_OF_BOUNDS_LABELS, in_bounds

FIXTURE = json.loads((Path(__file__).parent / "fixtures" / "out-of-bounds.json").read_text())


def test_rule_matches_the_shared_fixture() -> None:
    assert sorted(OUT_OF_BOUNDS_LABELS) == FIXTURE["labels"]
    assert FIXTURE["query"] == BASE_QUERY


def test_spam_trash_and_sent_are_out_of_bounds() -> None:
    for label in FIXTURE["labels"]:
        assert not in_bounds(["INBOX", label])


def test_other_labels_and_no_labels_are_in_bounds() -> None:
    assert in_bounds(["INBOX", "UNREAD", "CATEGORY_PROMOTIONS", "Label_33"])
    assert in_bounds([])
