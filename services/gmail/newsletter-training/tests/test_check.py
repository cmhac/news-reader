from __future__ import annotations

from dataclasses import replace

import pytest
from news_reader_newsletter_training import check, grid
from news_reader_newsletter_training.claude import Ledger
from news_reader_newsletter_training.fake import FakeClient
from news_reader_newsletter_training.grid import Slot
from news_reader_newsletter_training.recipe import Recipe, load_prompts
from news_reader_newsletter_training.records import Mail, Record
from news_reader_newsletter_training.write import Attempt, Writer, units

TEXT = "A long look at how the river town rebuilt its bridge after the flood"
MAIL = Mail("Bridge", "A long look", TEXT, "2026-03-04", {"list-id": "<a>"})
A = Record("train-0001", "newsletter", "science", "solo", "easy", None, None, 0, "Alder Post", "Ann", "ann@mail.alderpost.com", (MAIL,))  # fmt: skip


def _mail(**changes: object) -> Record:
    return replace(A, emails=(replace(MAIL, **changes),))  # type: ignore[arg-type]


@pytest.mark.parametrize(
    ("record", "reason"),
    [
        (A, None),
        (replace(A, address="ann@news.nytimes.com"), "well-known site"),
        (replace(A, address="ann@telegraph.co.uk"), "well-known site"),
        (replace(A, address="ann@alder.substack.com"), "newsletter platform address"),
        (replace(A, display_name=""), "no name"),
        (_mail(subject=""), "empty email"),
        (_mail(body="Too short"), "empty email"),
        (_mail(body=TEXT + " [insert name]"), "unfinished text"),
        (_mail(headers={}), "not flagged by the app's rules"),
    ],
)
def test_problems_with_one_sender(record: Record, reason: str | None) -> None:
    assert check.problem(record) == reason


def test_clashes_drop_the_newcomer() -> None:
    other = "Nine recipes for the last tomatoes of the year and a word about salt"
    b = replace(A, id="train-0002", organization="Birch", address="b@birch.com", emails=(replace(MAIL, body=other),))  # fmt: skip
    same_site = replace(b, id="train-0003", organization="Cedar", emails=(replace(MAIL, body="Quite another text about chess openings and how to teach them"),))  # fmt: skip
    copy = replace(A, id="test-0001", organization="Dogwood", address="d@dogwood.com", emails=(replace(MAIL, body=TEXT + " again"),))  # fmt: skip
    copy_of_copy = replace(copy, id="test-0002", organization="Elm", address="e@elm.com")
    assert check.clashes([A, b, same_site, copy, copy_of_copy]) == {
        "train-0003": "organization already used",
        "test-0001": "nearly the same as another email",
        "test-0002": "nearly the same as another email",
    }
    inside = replace(A, emails=(MAIL, MAIL))
    assert check.clashes([inside]) == {"train-0001": "nearly the same as another email"}
    pair = [replace(A, pair="p"), replace(b, organization="Alder Post", address="x@alderpost.com", pair="p")]  # fmt: skip
    assert check.clashes(pair) == {}


def test_giveaways() -> None:
    news = [_mail(body=f"{TEXT} zebra word{i} shared") for i in range(10)]
    other = [replace(_mail(body=f"shared text number{i} coupon"), label="other") for i in range(10)]
    found = {(g.term, g.label) for g in check.giveaways([*news, *other])}
    assert ("zebra", "newsletter") in found and ("coupon", "other") in found
    assert not any(term == "shared" or term.startswith("word1") for term, _ in found)
    assert len(found) <= check.GIVEAWAY_MOST


@pytest.fixture(scope="module")
def made(recipe: Recipe) -> tuple[list[Slot], list[Attempt]]:
    slots = grid.build(recipe, "trial")
    client = FakeClient(recipe, Ledger(5.0))
    client.trouble = 0.0
    writer = Writer(recipe, load_prompts(), client)
    return slots, [a for u in units(slots) for a in writer.run(u, 0)]


def test_shortages_name_every_group(made: tuple[list[Slot], list[Attempt]]) -> None:
    slots, attempts = made
    records = {a.slot: a.record for a in attempts if a.record}
    assert check.shortages(slots, records) == {}
    gone = next(s for s in slots if s.edge == "short")
    short = check.shortages(slots, {k: v for k, v in records.items() if k != gone.id})
    assert short["edge train/short"] == 1 and short["label train/newsletter"] == 1
    no_rule = {
        k: v for k, v in records.items() if not (check.rule_of(v) == 2 and v.label == "other")
    }
    assert check.shortages(slots, no_rule)["rule 2 other"] == 1


def test_lost_counts_disagreements_by_kind(made: tuple[list[Slot], list[Attempt]]) -> None:
    slots, attempts = made
    by_id = {s.id: s for s in slots}
    hard = next(a for a in attempts if by_id[a.slot].edge == "short")
    more = [*attempts, replace(hard, status="disagreed"), replace(hard, record=None)]
    lost = check.lost(more, by_id)
    assert lost["short"] == {"written": 4, "disagreed": 1}
    assert lost["easy newsletter"]["disagreed"] == 0
