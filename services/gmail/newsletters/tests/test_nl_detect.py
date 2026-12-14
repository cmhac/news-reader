from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from gmail_fakes import make_raw
from news_reader_gmail_newsletters.detect import detect, html_to_text
from news_reader_gmail_newsletters.message import MessageParseError, parse_message


def check(**kwargs: Any) -> tuple[bool, str, int]:
    d = detect(parse_message(make_raw("m", **kwargs)))
    return d.is_candidate, d.detected_as, d.rule


@pytest.mark.parametrize(
    ("sender", "kind"),
    [
        ("Writer <w@mail.substack.com>", "substack"),
        ("Writer <w@beehiiv.com>", "beehiiv"),
        ("Writer <w@x.ghost.io>", "other"),
        ("Writer <w@buttondown.email>", "other"),
    ],
)
def test_platform_domains(sender: str, kind: str) -> None:
    assert check(sender=sender, text="hi") == (True, kind, 1)


def test_platform_in_return_path_or_sender_header() -> None:
    assert check(
        sender="W <w@custom.example.org>", headers={"Return-Path": "<bounce@mail.beehiiv.com>"}
    ) == (True, "beehiiv", 1)
    assert check(sender="W <w@custom.example.org>", headers={"Sender": "x@substack.com"})[1] == (
        "substack"
    )


def test_list_id_header() -> None:
    assert check(sender="W <w@example.org>", headers={"List-Id": "<weekly.example.org>"}) == (
        True,
        "other",
        3,
    )


@pytest.mark.parametrize(
    "kwargs",
    [
        {"sender": "The Newsletter Team <t@example.org>"},
        {"subject": "Our monthly Newsletter"},
        {"headers": {"X-Campaign": "newsletter-42"}},
    ],
)
def test_the_word_newsletter_in_sender_subject_or_headers(kwargs: dict[str, Any]) -> None:
    kwargs = {"sender": "W <w@example.org>", **kwargs}
    assert check(**kwargs) == (True, "keyword", 4)


def test_body_markers_in_text_and_html() -> None:
    base = {"sender": "W <w@example.org>"}
    assert check(**base, text="Trouble reading? View in browser: x") == (True, "keyword", 5)
    assert check(**base, text=None, html="<p>Please <a>view online</a></p>") == (True, "keyword", 5)
    assert (
        check(**base, text=None, html="<style>.a{}</style><script>newsletter()</script><p>x</p>")[0]
        is False
    )


def test_unsubscribe_header_and_categories_are_not_signals() -> None:
    headers = {
        "List-Unsubscribe": "<https://example.org/newsletter/unsubscribe>",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    }
    assert check(sender="Shop <s@example.org>", headers=headers, text="50% off today")[0] is False


def test_personal_mail_and_marker_free_receipt_are_not_candidates() -> None:
    assert check(sender="Friend <f@example.org>", text="Lunch tomorrow?")[0] is False
    assert check(sender="Shop <s@example.org>", subject="Your receipt", text="Total $5")[0] is False


def test_html_to_text_handles_garbage() -> None:
    assert html_to_text("") == ""
    assert html_to_text("<p>a  <b>b</b></p>") == "a b"


def test_newsletter_in_sender_address_beats_list_id() -> None:
    # Regression (spec 020): newsletter@headlineclub.org with a List-Id header was labelled "other".
    headers = {"List-Id": "<members.example.org>"}
    assert check(sender="Club <newsletter@example.org>", headers=headers, text="hi") == (
        True,
        "address",
        2,
    )


@pytest.mark.parametrize(
    "sender",
    [
        "E <editor@newsletter.example.com>",
        "W <weeklynewsletter@example.org>",
        "W <Newsletter@Example.org>",
        "newsletters@example.org",
    ],
)
def test_newsletter_anywhere_in_the_address(sender: str) -> None:
    assert check(sender=sender, subject="Hello", text="Plain words") == (True, "address", 2)


def test_platform_domain_still_wins_over_the_address() -> None:
    assert check(sender="W <newsletter@substack.com>", text="hi") == (True, "substack", 1)


def test_only_the_from_address_counts_for_the_address_rule() -> None:
    assert check(sender="Shop <news@example.org>", subject="Hi", text="Total $5")[0] is False
    headers = {"Return-Path": "<newsletter-bounces@example.org>"}
    assert check(sender="W <w@example.org>", headers=headers, text="hi") == (True, "keyword", 4)


# Spec 062: the app's first Gmail pass reads only headers and runs rules 1 to 4 in TypeScript
# (apps/client/src/gmail/firstPass/detect.ts). Both run this fixture so the two never drift.
_SHARED = Path(__file__).parent / "fixtures" / "detect-cases.json"


@pytest.mark.parametrize("case", json.loads(_SHARED.read_text()), ids=lambda case: case["name"])
def test_shared_header_cases(case: dict[str, Any]) -> None:
    expected = case["expect"]
    if expected.get("unreadable"):
        with pytest.raises(MessageParseError):
            parse_message(case["message"])
        return
    message = parse_message(case["message"])
    found = detect(message)
    assert {
        "from_address": message.from_address,
        "from_name": message.from_name,
        "subject": message.subject,
        "snippet": message.snippet,
        "received_at": message.received_at.isoformat().replace("+00:00", "Z"),
        "is_candidate": found.is_candidate,
        "detected_as": found.detected_as if found.is_candidate else None,
        "rule": found.rule,
    } == expected
