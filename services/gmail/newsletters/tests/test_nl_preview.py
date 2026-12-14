"""Spec 060: the newsletter preview rules, on anonymized real newsletters and unit cases."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from news_reader_gmail_newsletters.preview import (
    MAX_PREVIEW,
    PREHEADER_SCAN,
    choose_preview,
    clean,
    first_paragraph,
    preheader,
    trim,
)

CASES = json.loads(
    (Path(__file__).parent / "fixtures" / "previews" / "cases.json").read_text("utf-8")
)
JUNK = ("http", "view in browser", "view this post on the web", "view image", "\u034f", "\ufeff")


def test_fixture_set_covers_the_research_sample() -> None:
    assert len(CASES) >= 20
    assert len({case["sender"] for case in CASES}) >= 10


@pytest.mark.parametrize("case", CASES, ids=[f"{c['sender']}: {c['subject']}" for c in CASES])
def test_real_newsletters_get_their_expected_preview(case: dict[str, str]) -> None:
    got = choose_preview(case["html"], "", case["subject"], case["snippet"])
    assert got == case["expected"]
    assert got is not None and len(got) <= MAX_PREVIEW
    assert not any(junk in got.lower() for junk in JUNK)
    assert got.lower() != case["subject"].lower()


def test_clean_removes_padding_entities_and_addresses() -> None:
    padded = "Hello&#39;s\u00a0world \u034f \u200c \u200e\u200f \ufeff\u2800 end"
    assert clean(padded) == "Hello's world end"
    assert clean("See [ https://x.example/a?b=1 ] now (www.example.com)") == "See now"


def test_trim_keeps_short_text_and_cuts_at_sentence_or_word() -> None:
    assert trim("Short one.") == "Short one."
    sentence = "A" * 120 + ". " + "word " * 40
    assert trim(sentence) == "A" * 120 + "."
    words = "word, " * 60
    cut = trim(words)
    assert cut.endswith("word…") and len(cut) <= MAX_PREVIEW
    assert trim("x" * 300).endswith("…") and len(trim("x" * 300)) == MAX_PREVIEW


def hidden(text: str, style: str = "display:none") -> str:
    return f'<div style="{style}">{text}</div>'


BODY = "<p>This is the first real paragraph of the email with plenty of words.</p>"


@pytest.mark.parametrize(
    "markup",
    [
        hidden("The editors wrote this teaser line"),
        hidden("The editors wrote this teaser line", "max-height:0px;overflow:hidden"),
        hidden("The editors wrote this teaser line", "opacity: 0; color: transparent"),
        hidden("The editors wrote this teaser line", "mso-hide:all"),
        hidden("The editors wrote this teaser line", "font-size:0"),
        hidden("The editors wrote this teaser line", "visibility:hidden"),
        '<span class="preheader">The editors wrote this teaser line</span>',
    ],
)
def test_preheader_styles(markup: str) -> None:
    html = f"<html><body>{markup}{BODY}</body></html>"
    assert preheader(html) == "The editors wrote this teaser line"
    assert choose_preview(html, "", "Subject") == "The editors wrote this teaser line"


def test_preheader_drops_trailing_date_and_padding() -> None:
    html = hidden("Plus: Serious skepticism | Friday, December 11, 2026 \u034f\u00a0\u034f")
    assert preheader(html) == "Plus: Serious skepticism"


def test_visible_scaled_styles_are_not_hidden() -> None:
    html = hidden("The editors wrote this teaser line", "opacity:0.9;font-size:0.8em")
    assert preheader(html) is None


def test_preheader_equal_to_subject_or_too_short_falls_through() -> None:
    same = f"<body>{hidden('Weekly   Digest Issue')}{BODY}</body>"
    assert preheader(same, "weekly digest issue") is None
    assert choose_preview(same, "", "Weekly digest issue") == (
        "This is the first real paragraph of the email with plenty of words."
    )
    short = f"<body>{hidden('Hi there')}{BODY}</body>"
    assert (choose_preview(short, "", "S") or "").startswith("This is the first")


def test_hidden_text_far_down_is_not_a_preheader() -> None:
    filler = "<span>x</span>" * PREHEADER_SCAN
    html = f"<body>{filler}{hidden('Tracking text deep inside the body')}</body>"
    assert preheader(html) is None


def test_preheader_skips_style_and_survives_bad_html() -> None:
    html = "<body><style>.a{display:none}</style>" + hidden("Teaser line that is long") + "</body>"
    assert preheader(html) == "Teaser line that is long"
    assert preheader("") is None
    assert first_paragraph("", "") is None
    assert first_paragraph("   ", "") is None


def test_paragraph_skips_links_boilerplate_and_hidden_blocks() -> None:
    html = (
        "<body>"
        '<p><a href="#">View in browser</a> | nytimes.com and more and more words</p>'
        "<p>Presented by Shell and a lot of other sponsor words here today</p>"
        "<p>By Mark Selig, Mimi Montgomery and Anna Spiegel · Dec 11, 2026</p>"
        "<p>Friday, December 11, 2026 is the date of this very fine newsletter</p>"
        '<p><a href="#">one two three four five six</a> seven eight</p>'
        "<p>Read it at https://example.com/a which is a link heavy line of text</p>"
        "<p>Linda Xiao for The New York Times. Food Stylist: Someone Else Here.</p>"
        "<p>🔒 FREE PREVIEW: Don't miss out! Upgrade to unlock full access now.</p>"
        "<p>Too short to use.</p>"
        f'<div style="display:none"><p>{"hidden " * 10}</p></div>'
        "<table><tr><td><p>Good morning! Here is the opening paragraph of the issue.</p></td>"
        "</tr></table>"
        "</body>"
    )
    assert first_paragraph(html, "") == "Good morning! Here is the opening paragraph of the issue."


def test_paragraph_skips_subject_repeat() -> None:
    html = "<body><p>The Big Issue Of The Week, briefly</p>" + BODY + "</body>"
    assert first_paragraph(html, "", "The big issue of the week") == (
        "This is the first real paragraph of the email with plenty of words."
    )


def test_plain_text_only_uses_text_blocks() -> None:
    text = (
        "View this post on the web at https://example.com/p\n\n"
        "Welcome back, this is the opening paragraph of the plain text email.\r\n\r\nMore."
    )
    assert choose_preview(None, text, "Subject") == (
        "Welcome back, this is the opening paragraph of the plain text email."
    )


def test_snippet_is_the_last_resort_then_none() -> None:
    html = "<body><p>Short.</p></body>"
    snippet = "A snippet from Gmail \u034f \u034f | Friday, December 11, 2026"
    assert choose_preview(html, "", "Subject", snippet) == "A snippet from Gmail"
    assert choose_preview(html, "", "Subject", "") is None
    assert choose_preview(None, "", "Subject", "Subject") is None
