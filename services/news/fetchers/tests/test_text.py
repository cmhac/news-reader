from __future__ import annotations

from news_reader_news_fetchers.text import plain_summary, plain_title, trim


def test_strips_html_and_entities() -> None:
    raw = "<p>Fish &amp; chips <b>win</b></p><script>bad()</script><style>p{}</style>"
    assert plain_summary(raw) == "Fish & chips win"


def test_collapses_whitespace_and_decodes_numeric_entities() -> None:
    assert plain_summary("a\n\n  b\t&#8217;c&nbsp;d") == "a b \u2019c d"


def test_plain_text_passes_through() -> None:
    assert plain_summary("Just text") == "Just text"


def test_empty_becomes_none() -> None:
    assert plain_summary(None) is None
    assert plain_summary("  ") is None
    assert plain_summary("<p></p>") is None
    assert plain_summary("<!-- only a comment -->") is None


def test_trims_at_word_boundary_with_ellipsis() -> None:
    text = "word " * 400
    result = plain_summary(text)
    assert result is not None
    assert len(result) <= 1000
    assert result.endswith("\u2026")
    assert not result.endswith(" \u2026")


def test_trim_without_spaces_cuts_hard() -> None:
    assert trim("x" * 50, 10) == "x" * 9 + "\u2026"


def test_trim_short_text_unchanged() -> None:
    assert trim("short", 10) == "short"


def test_title_is_plain_and_limited() -> None:
    assert plain_title("  <b>Big</b> news &amp; more ") == "Big news & more"
    assert plain_title("") is None
    long = plain_title("t " * 3000)
    assert long is not None and len(long) <= 3000
