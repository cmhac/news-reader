from __future__ import annotations

import json
from collections import Counter

import pytest
from news_reader_newsletter_model.featurize import Email
from news_reader_newsletter_training import testlist as t
from news_reader_newsletter_training.testlist import Labelled


def people(news: int, others: int) -> list[Labelled]:
    out = []
    for i in range(news + others):
        address = f"s{i}@s{i}.example"
        mail = Email(f"S{i}", address, "Hi", "Hi", "x" * 3000)
        out.append(Labelled(address, f"S{i}", i < news, (mail,) * 12))
    return out


def sizes(news: int, others: int) -> dict[str, Counter[bool]]:
    parts = t.parse(t.dump(people(news, others), 3, "2026-12-23"))
    return {k: Counter(s.newsletter for s in v) for k, v in parts.items()}


def test_planned_sizes_and_shrinking_in_proportion() -> None:
    assert sizes(140, 160) == {
        "tuning": {True: 40, False: 60},
        "final": {True: 100, False: 100},
    }
    assert sizes(70, 80) == {"tuning": {True: 20, False: 30}, "final": {True: 50, False: 50}}
    assert sizes(150, 160)["final"][True] == 110


def test_only_what_the_model_reads_is_kept_and_the_split_repeats() -> None:
    raw = t.dump(people(5, 5), 3, "2026-12-23")
    assert raw == t.dump(people(5, 5), 3, "2026-12-23")
    data = json.loads(raw)
    assert data["skipped"] == 3 and len(data["senders"][0]["emails"]) == 10
    assert len(data["senders"][0]["emails"][0]["body"]) == 2000


def test_two_names_on_one_address_share_a_set() -> None:
    crowd = people(30, 30)
    twins = [
        Labelled("s1@s1.example", "Another name", False, crowd[0].emails),
        Labelled("S2@s2.example", "A third", True, crowd[0].emails),
    ]
    parts = t.parse(t.dump([*crowd, *twins], 0, "2026-12-23"))
    tuning, final = ({s.address.lower() for s in parts[k]} for k in ("tuning", "final"))
    assert tuning.isdisjoint(final)


GOOD = {"address": "a@a.example", "display_name": "A", "newsletter": True, "set": "final", "emails": [{"subject": "s", "snippet": "", "body": ""}]}  # fmt: skip


@pytest.mark.parametrize(
    ("data", "message"),
    [
        ("nonsense", "unreadable test list: TypeError"),
        ({"format": "x"}, "not a newsletter test list"),
        ({"format": t.FORMAT, "senders": [{**GOOD, "emails": []}]}, "sender 1 is incomplete"),
        ({"format": t.FORMAT, "senders": [{**GOOD, "newsletter": "yes"}]}, "incomplete"),
        ({"format": t.FORMAT, "senders": [{**GOOD, "set": "x"}]}, "unreadable test list: KeyError"),
        ({"format": t.FORMAT, "senders": [GOOD, {**GOOD, "set": "tuning"}]}, "both sets"),
    ],
)
def test_a_bad_list_is_refused_without_naming_anyone(data: object, message: str) -> None:
    with pytest.raises(t.TestListError, match=message) as error:
        t.parse(json.dumps(data).encode())
    assert "a.example" not in str(error.value)


def test_the_score_log_counts_each_run_once() -> None:
    one = t.add_score(None, "r1", "v1", "now")
    assert t.times(one) == 1 and t.times(t.add_score(one, "r1", "v1", "later")) == 1
    assert t.times(t.add_score(one, "r2", "v2", "later")) == 2
