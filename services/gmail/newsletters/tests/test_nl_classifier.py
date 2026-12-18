"""Spec 095: the newsletter sender model in the worker (FR-001 to FR-010).

Made-up senders only. The bundle here is a stub that scores by address, plus the repo's tiny
test bundle for the loading path; the real model never enters the repo (FR-012).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from datetime import timedelta
from pathlib import Path
from typing import Any, cast

import pytest
from gmail_fakes import NOW, OWNER, FakeMail, FakeStore, make_raw, make_settings
from news_reader_gmail_newsletters.classifier import (
    RULES,
    Classifier,
    Decision,
    email_of,
    load_classifier,
)
from news_reader_gmail_newsletters.detect import Detection
from news_reader_gmail_newsletters.message import parse_message
from news_reader_gmail_newsletters.sync import ReaderStats, sync_reader
from news_reader_newsletter_model.evaluate import Bundle, Score
from news_reader_newsletter_model.featurize import Email
from news_reader_newsletter_model.version import VERSION, object_path

TINY = (
    Path(__file__).resolve().parents[2]
    / "newsletter-model"
    / "tests"
    / "fixtures"
    / "tiny-bundle.json"
)
SUBSTACK = "Daily Letter <daily@news.substack.com>"
BRIEF = "Morning Brief <hello@brief.example.com>"  # rule 4: "newsletter" in the subject
SHOP = "Shop Deals <deals@shop.example.com>"


@dataclass
class StubBundle:
    """Scores by address: the addresses in ``high`` are above the cut-off."""

    high: set[str] = field(default_factory=set)
    broken: set[str] = field(default_factory=set)
    version: str = "test-1"
    seen: list[Email] = field(default_factory=list)

    def score(self, email: Email) -> Score:
        self.seen.append(email)
        if email.address in self.broken:
            raise ValueError("bad input")
        value = 0.9 if email.address in self.high else 0.01
        return Score(value, value >= 0.5)


def classifier(stub: StubBundle | None) -> Classifier:
    return Classifier(cast(Bundle, stub) if stub is not None else None)


def setup() -> tuple[FakeStore, FakeMail]:
    store = FakeStore()
    store.connect(OWNER, history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    return store, FakeMail()


async def run(store: FakeStore, mail: FakeMail, model: Classifier | None) -> ReaderStats:
    return await sync_reader(
        store.accounts[OWNER],
        mail,
        store,
        make_settings(),
        now=lambda: NOW,
        classifier=model,
    )


def letter(message_id: str, sender: str, subject: str = "This week's newsletter") -> dict[str, Any]:
    return make_raw(message_id, sender=sender, subject=subject, text="Read the issue online.")


# --- Decision ---------------------------------------------------------------------------------


def test_email_of_reads_text_or_html() -> None:
    plain = parse_message(letter("m1", BRIEF))
    assert email_of(plain) == Email(
        "Morning Brief", "hello@brief.example.com", "This week's newsletter", plain.snippet,
        "Read the issue online.",
    )  # fmt: skip
    html = parse_message(
        make_raw("m2", sender="<a@b.example>", text=None, html="<p>Hi <b>there</b></p>")
    )
    assert (email_of(html).display_name, email_of(html).body) == ("", "Hi there")
    empty = parse_message(make_raw("m3", sender=BRIEF, text=None))
    assert email_of(empty).body == ""


def test_decide() -> None:
    message = parse_message(letter("m1", BRIEF))
    rule4 = Detection(True, "keyword", 4)
    assert classifier(StubBundle()).decide(message, Detection(True, "substack", 1)) is RULES
    assert classifier(None).decide(message, rule4) == Decision("rules", fallback=True)
    broken = StubBundle(broken={"hello@brief.example.com"})
    assert classifier(broken).decide(message, rule4) == Decision("rules", fallback=True)
    assert classifier(StubBundle()).decide(message, rule4) == Decision("drop")
    high = StubBundle(high={"hello@brief.example.com"})
    assert classifier(high).decide(message, rule4) == Decision("model", False, "test-1", 0.9)


# --- In a sync ----------------------------------------------------------------------------------


async def test_below_the_cut_off_stores_nothing() -> None:
    """FR-003: no sender, no preview, no email; only counts."""
    store, mail = setup()
    mail.add(letter("m1", SHOP))
    stats = await run(store, mail, classifier(StubBundle()))
    assert store.senders == {} and store.previews == {} and store.news_items == {}
    assert (stats.scored, stats.dropped, stats.suggested, stats.fallbacks) == (1, 1, 0, 0)


async def test_above_the_cut_off_waits_for_review_with_the_model_recorded() -> None:
    store, mail = setup()
    mail.add(letter("m1", BRIEF))
    stats = await run(store, mail, classifier(StubBundle(high={"hello@brief.example.com"})))
    sender = store.by_address(OWNER, "hello@brief.example.com")
    assert sender.status == "pending" and sender.detected_as == "keyword"
    assert store.found_by[sender.id] == ("model", "test-1", 0.9)
    assert len(store.previews[sender.id]) == 1
    assert (stats.scored, stats.suggested, stats.pending_senders) == (1, 1, 1)


async def test_platform_senders_are_never_scored() -> None:
    """FR-002: rule 1 senders are suggested as today."""
    store, mail = setup()
    mail.add(letter("m1", SUBSTACK))
    stub = StubBundle()
    stats = await run(store, mail, classifier(stub))
    sender = store.by_address(OWNER, "daily@news.substack.com")
    assert store.found_by[sender.id] == ("rules", None, None)
    assert stub.seen == [] and stats.scored == 0


async def test_an_address_the_reader_has_follows_the_rules() -> None:
    """FR-005: waiting, approved or rejected senders are never re-scored, and a new name at a
    known address waits for review as today (spec 050)."""
    store, mail = setup()
    store.approve(OWNER, "hello@brief.example.com", decided_at=NOW - timedelta(days=3))
    mail.add(letter("m1", "Evening Brief <hello@brief.example.com>"))
    mail.add(letter("m2", "Other Name <hello@brief.example.com>"))
    stub = StubBundle()
    stats = await run(store, mail, classifier(stub))
    assert stub.seen == [] and stats.scored == 0
    assert store.address_checks == 1  # cached for the run
    names = {
        s.display_name: store.found_by[s.id][0]
        for s in store.senders.values()
        if s.id in store.found_by
    }
    assert names == {"Evening Brief": "rules", "Other Name": "rules"}


async def test_a_later_email_from_a_dropped_sender_is_scored_again() -> None:
    """FR-004: each email is scored; one above the cut-off is enough."""
    store, mail = setup()
    stub = StubBundle()
    mail.add(letter("m1", BRIEF))
    await run(store, mail, classifier(stub))
    assert store.senders == {}
    stub.high.add("hello@brief.example.com")
    mail.add(letter("m2", BRIEF, subject="Another newsletter"))
    stats = await run(store, mail, classifier(stub))
    sender = store.by_address(OWNER, "hello@brief.example.com")
    assert sender.status == "pending" and stats.suggested == 1


async def test_after_a_suggestion_the_run_treats_the_address_as_known() -> None:
    store, mail = setup()
    stub = StubBundle(high={"hello@brief.example.com"})
    mail.add(letter("m1", BRIEF))
    mail.add(letter("m2", "Brief Weekend <hello@brief.example.com>"))
    stats = await run(store, mail, classifier(stub))
    assert len(stub.seen) == 1 and stats.scored == 1
    assert store.address_checks == 1
    found = sorted(store.found_by[s.id][0] for s in store.senders.values())
    assert found == ["model", "rules"]


async def test_without_a_model_every_candidate_follows_the_rules() -> None:
    """FR-009: the rules alone, counted as fallbacks."""
    store, mail = setup()
    mail.add(letter("m1", BRIEF))
    mail.add(letter("m2", SHOP))
    stats = await run(store, mail, classifier(None))
    assert {s.address for s in store.senders.values()} == {
        "hello@brief.example.com",
        "deals@shop.example.com",
    }
    assert (stats.fallbacks, stats.scored) == (2, 0)
    assert all(v == ("rules", None, None) for v in store.found_by.values())


async def test_no_classifier_keeps_todays_path() -> None:
    store, mail = setup()
    mail.add(letter("m1", BRIEF))
    stats = await run(store, mail, None)
    assert store.address_checks == 0 and stats.pending_senders == 1


async def test_previews_and_backfill_pass_the_model_on() -> None:
    """A waiting sender's preview fill and an approved sender's backfill use the same decision."""
    store, mail = setup()
    waiting = store.wait(
        OWNER, "hello@brief.example.com", name="Morning Brief", first_seen=NOW - timedelta(days=1)
    )
    mail.add(letter("m1", BRIEF))
    stub = StubBundle()
    await run(store, mail, classifier(stub))
    assert store.filled.get(waiting.id) == NOW and stub.seen == []


# --- Loading --------------------------------------------------------------------------------


def tiny_as_pinned() -> bytes:
    return TINY.read_bytes().replace(b'"test-tiny"', f'"{VERSION}"'.encode())


async def test_load_reads_the_pinned_version() -> None:
    store = FakeStore()
    store.bundles[object_path(VERSION)] = tiny_as_pinned()
    model = await load_classifier(store)
    assert model.bundle is not None and model.bundle.version == VERSION


async def test_load_falls_back_without_naming_anyone(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.WARNING)
    missing = await load_classifier(FakeStore())
    assert missing.bundle is None
    wrong = FakeStore()
    wrong.bundles[object_path(VERSION)] = TINY.read_bytes()  # another version
    assert (await load_classifier(wrong)).bundle is None
    broken = FakeStore()
    broken.fail_on = {"model_bundle"}
    assert (await load_classifier(broken)).bundle is None
    text = caplog.text
    assert "not found" in text and "unusable" in text and "not loaded" in text
    assert "@" not in text
