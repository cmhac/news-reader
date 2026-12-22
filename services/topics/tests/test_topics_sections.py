"""Splitting a newsletter into sections."""

from news_reader_topics.sections import split

WORDS = "word " * 40


def para(text: str) -> str:
    return f"<p>{text}</p>"


def test_empty_or_broken_html_has_no_sections() -> None:
    assert split(None) == []
    assert split("") == []
    assert split("<p>tiny</p>") == []


def test_headings_start_sections_and_weights_add_up() -> None:
    html = (
        "<html><head><style>p{}</style></head><body><script>x()</script>"
        f"<h2>First story here</h2>{para(WORDS)}"
        f"<h2>Second story here</h2>{para(WORDS + WORDS)}"
        "</body></html>"
    )
    sections = split(html)
    assert [s.anchor for s in sections] == ["First story here", "Second story here"]
    assert [s.index for s in sections] == [0, 1]
    assert abs(sum(s.weight for s in sections) - 1.0) < 1e-9
    assert sections[1].weight > sections[0].weight


def test_rules_leads_and_bold_lines_split_too() -> None:
    bold = "<p><strong>A bold lead about the city council</strong> " + WORDS + "</p>"
    html = (
        para("1. The first numbered story " + WORDS)
        + "<hr>"
        + para("\U0001f525 Hot take " + WORDS)
        + bold
        + para("Note: a sub label line that should not split " + WORDS)
    )
    anchors = [" ".join(s.anchor.split()[:3]) for s in split(html)]
    assert anchors == ["1. The first", "\U0001f525 Hot take", "A bold lead"]


def test_boilerplate_and_tiny_lines_are_dropped() -> None:
    html = para(WORDS) + para("Unsubscribe or manage your preferences") + para("ok then")
    [section] = split(html)
    assert "Unsubscribe" not in section.text


def test_short_pieces_merge_forward_and_long_ones_are_cut() -> None:
    html = (
        f"<h2>Short</h2>{para('only a few words in this piece for sure')}<h2>Next</h2>{para(WORDS)}"
    )
    [merged] = split(html)
    assert merged.text.startswith("Short only a few words") and "Next" in merged.text
    long = split(para("w " * 100) * 5, max_words=200)
    assert len(long) == 3 and all(len(s.text.split()) <= 200 for s in long)


def test_nested_blocks_are_read_once_and_bold_without_strong_counts() -> None:
    html = (
        f"<div><p>{WORDS}</p></div><div><p><b>Bold lead line for a story now</b> {WORDS}</p></div>"
    )
    sections = split(html)
    assert len(sections) == 2


def test_unparseable_markup_gives_no_sections() -> None:
    assert split("<?xml version='1.0' encoding='utf-8'?>") == []


def test_blank_blocks_are_skipped_and_a_short_piece_before_a_rule_merges_forward() -> None:
    html = "<p>   </p>" + para("a short lead of a few words") + "<hr>" + para(WORDS)
    [section] = split(html)
    assert section.text.startswith("a short lead") and section.text.endswith("word")
