from __future__ import annotations

from collections.abc import Callable
from dataclasses import replace
from typing import Any

import pytest
from news_reader_gmail_newsletters.detect import detect
from news_reader_newsletter_training import grid
from news_reader_newsletter_training.check import problem
from news_reader_newsletter_training.claude import Ledger, Reply, Request
from news_reader_newsletter_training.fake import FakeClient
from news_reader_newsletter_training.grid import Slot
from news_reader_newsletter_training.recipe import Recipe, load_prompts
from news_reader_newsletter_training.write import Attempt, Writer, fill, units


class Scripted(FakeClient):
    """The stand-in, with chosen replies changed by ``edit``."""

    trouble = 0.0

    def __init__(self, recipe: Recipe, edit: Callable[[Request, Any], Reply | None]) -> None:
        super().__init__(recipe, Ledger(100.0))
        self.edit = edit
        self.asked: list[Request] = []

    def ask(self, request: Request) -> Reply:
        self.asked.append(request)
        reply = super().ask(request)
        return self.edit(request, reply.data) or reply


@pytest.fixture(scope="module")
def slots(recipe: Recipe) -> list[Slot]:
    return grid.build(recipe, "full")


def _writer(recipe: Recipe, client: FakeClient) -> Writer:
    return Writer(recipe, load_prompts(), client)


def _quiet(recipe: Recipe) -> Scripted:
    return Scripted(recipe, lambda r, d: None)


def test_units_keep_pairs_together(slots: list[Slot]) -> None:
    work = units(slots)
    assert sum(len(u) for u in work) == len(slots)
    assert sum(len(u) == 2 for u in work) == 55


def test_every_sender_trips_its_rule_and_no_platform(recipe: Recipe, slots: list[Slot]) -> None:
    writer = _writer(recipe, _quiet(recipe))
    for unit in units(slots)[:300]:
        for slot, attempt in zip(unit, writer.run(unit, 0), strict=True):
            assert attempt.status == "ok" and attempt.record is not None
            assert attempt.record.matches(slot) and problem(attempt.record) is None
            assert {detect(m).rule for m in attempt.record.messages()} == {slot.rule}


def test_the_prompt_gives_the_brief_and_the_label_prompt_hides_it(
    recipe: Recipe, slots: list[Slot]
) -> None:
    client = _quiet(recipe)
    slot = next(s for s in slots if s.edge == "store-letter" and s.emails == 1 and s.rule == 4)
    _writer(recipe, client).run([slot], 0)
    write, first, second = client.asked
    assert "NOT a newsletter" in write.prompt and "write 1 email from it" in write.prompt
    assert "Hard. At a glance" in write.prompt and 'Use the word "newsletter"' in write.prompt
    assert first.prompt == second.prompt and first.model != second.model
    for clue in ("store-letter", "Correct answer", recipe.edge("store-letter").about, slot.id):
        assert clue not in first.prompt
    easy = next(s for s in slots if s.difficulty == "easy" and not s.pair)
    client.asked.clear()
    _writer(recipe, client).run([easy], 0)
    assert len(client.asked) == 2 and "Easy." in client.asked[0].prompt


def test_a_pair_is_one_request_and_one_organization(recipe: Recipe, slots: list[Slot]) -> None:
    client = _quiet(recipe)
    unit = next(u for u in units(slots) if len(u) == 2)
    a, b = _writer(recipe, client).run(unit, 0)
    assert a.record and b.record and a.record.organization == b.record.organization
    assert a.record.domain.split(".")[-2:] == b.record.domain.split(".")[-2:]
    assert client.asked[0].kind == "pair" and "ARE a newsletter" in client.asked[0].prompt


def _first(recipe: Recipe, slot: Slot, edit: Callable[[Request, Any], Reply | None]) -> Attempt:
    return _writer(recipe, Scripted(recipe, edit)).run([slot], 0)[0]


def test_disagreement_and_failure(recipe: Recipe, slots: list[Slot]) -> None:
    hard = next(s for s in slots if s.edge and s.label == "newsletter")
    strong = recipe.models["second_labeller"]
    wrong = {"reason": "", "newsletter": False}

    def second(r: Request, d: Any) -> Reply | None:
        return Reply(wrong, None, 0.0) if r.model == strong else None

    out = _first(recipe, hard, second)
    assert (out.status, out.reason, out.labels) == ("disagreed", "second label", (True, False))
    out = _first(recipe, hard, lambda r, d: Reply(wrong, None, 0) if r.kind == "label" else None)
    assert (out.reason, out.labels) == ("first label", (False,))
    out = _first(
        recipe, hard, lambda r, d: Reply(None, "refusal", 1) if r.kind == "label" else None
    )
    assert (out.status, out.reason) == ("failed", "no label: refusal") and out.cost >= 2
    client = Scripted(recipe, lambda r, d: Reply(None, "refusal", 1.0))
    out = _writer(recipe, client).run([hard], 0)[0]
    assert (out.status, out.reason, out.cost) == ("failed", "refusal", 2.0)
    assert len(client.asked) == recipe.limits.tries


def test_extra_emails_are_dropped(recipe: Recipe, slots: list[Slot]) -> None:
    slot = next(s for s in slots if not s.pair and s.emails == 1)

    def more(r: Request, d: Any) -> Reply | None:
        extra = {**d["emails"][0], "subject": "One too many"} if r.kind == "write" else None
        return Reply({**d, "emails": [*d["emails"], extra]}, None, 0) if extra else None

    out = _first(recipe, slot, more)
    assert out.record and len(out.record.emails) == 1
    assert out.record.emails[0].subject != "One too many"


@pytest.mark.parametrize(
    ("change", "reason"),
    [({"domain": "not a domain"}, "unusable domain"), ({"emails": []}, "wrong number of emails")],
)
def test_unusable_replies(
    recipe: Recipe, slots: list[Slot], change: dict[str, Any], reason: str
) -> None:
    slot = next(s for s in slots if not s.pair)
    out = _first(
        recipe, slot, lambda r, d: Reply({**d, **change}, None, 0) if r.kind == "write" else None
    )
    assert (out.status, out.reason, out.record) == ("failed", reason, None)


def test_addresses_and_links_follow_the_brief(recipe: Recipe, slots: list[Slot]) -> None:
    writer = _writer(recipe, _quiet(recipe))
    records = [a.record for u in units(slots)[:400] for a in writer.run(u, 0) if a.record]
    assert any("(https://" in r.emails[0].body for r in records)
    assert any("https://" not in r.emails[0].body for r in records)
    locals_ = {r.address.split("@")[0] for r in records}
    assert {"no-reply", "newsletter", "newsletter-noreply", "news"} <= locals_
    assert all(len(r.emails[0].snippet) <= 200 for r in records)
    two = next(r for r in records if len(r.emails) > 2)
    assert two.emails[0].date < two.emails[1].date


def test_most_covers_the_real_cost(recipe: Recipe, slots: list[Slot]) -> None:
    writer = _writer(recipe, _quiet(recipe))
    for unit in (units(slots)[0], next(u for u in units(slots) if len(u) == 2)):
        assert writer.most(unit, 0) > sum(a.cost for a in writer.run(unit, 0)) > 0


def test_attempts_round_trip_and_templates_are_strict(recipe: Recipe, slots: list[Slot]) -> None:
    done = _writer(recipe, _quiet(recipe)).run([slots[0]], 0)[0]
    assert Attempt.from_json(done.to_json()) == done
    empty = replace(done, record=None)
    assert Attempt.from_json(empty.to_json()) == empty
    with pytest.raises(KeyError):
        fill("{{nothing}}", {})
