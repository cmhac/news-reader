from __future__ import annotations

from pathlib import Path

from news_reader_enrichment.extract import clean_description, extract_preview
from news_reader_enrichment.types import Preview

FX = Path(__file__).parent / "fixtures"
PAGE = "https://news.example.com/2026/story"


def load(name: str) -> str:
    return (FX / name).read_text()


def test_open_graph_wins() -> None:
    p = extract_preview(load("full_og.html"), PAGE)
    assert p == Preview(
        "The council voted 7-2 on Tuesday to approve the budget.",
        "https://cdn.example.com/budget.jpg",
    )


def test_twitter_fallback() -> None:
    p = extract_preview(load("twitter_only.html"), PAGE)
    assert p == Preview("Twitter text", "https://cdn.example.com/tw.jpg")


def test_meta_description_fallback() -> None:
    assert extract_preview(load("meta_only.html"), PAGE) == Preview("Plain description", None)


def test_no_tags_and_never_body_text() -> None:
    assert extract_preview(load("no_tags.html"), PAGE) == Preview()
    assert "Secret article body" not in str(extract_preview(load("full_og.html"), PAGE))


def test_relative_and_protocol_relative_images() -> None:
    assert extract_preview(load("relative_image.html"), PAGE).image_url == (
        "https://news.example.com/img/lead.jpg"
    )
    assert extract_preview(load("protocol_relative_image.html"), PAGE).image_url == (
        "https://cdn.example.com/lead.jpg"
    )


def test_bad_images_and_blank_description_ignored() -> None:
    assert extract_preview(load("bad_image.html"), PAGE) == Preview()


def test_markup_stripped_and_truncated() -> None:
    d = extract_preview(load("long_markup.html"), PAGE).description
    assert d is not None
    assert d.startswith("Bold claim & more spaces and a very long")
    assert len(d) <= 300
    assert d.endswith("…")
    assert "<" not in d


def test_huge_head_still_parsed_and_body_ignored() -> None:
    assert extract_preview(load("huge_head.html"), PAGE).description == "Found"
    html = "<html><head></head><body><meta property='og:description' content='late'></body></html>"
    assert extract_preview(html, PAGE) == Preview()


def test_body_tag_without_head_stops_parsing() -> None:
    html = "<body><meta name='description' content='late'>"
    assert extract_preview(html, PAGE) == Preview()


def test_first_tag_wins_and_attribute_edge_cases() -> None:
    html = (
        "<head><meta property='og:image' content='https://a/1.jpg'>"
        "<meta property='og:image' content='https://a/2.jpg'>"
        "<meta content='x'><meta name='description'><meta name='x' content='y'></head>"
    )
    assert extract_preview(html, PAGE) == Preview(None, "https://a/1.jpg")


def test_unusable_og_falls_through_to_next_key() -> None:
    html = (
        "<head><meta property='og:description' content='  '>"
        "<meta name='description' content='Fallback'>"
        "<meta property='og:image' content='data:x'>"
        "<meta name='twitter:image' content='https://a/t.jpg'></head>"
    )
    assert extract_preview(html, PAGE) == Preview("Fallback", "https://a/t.jpg")


def test_image_with_space_or_too_long_rejected() -> None:
    long = "https://a/" + "x" * 2000
    html = f"<head><meta property='og:image' content='{long}'></head>"
    assert extract_preview(html, PAGE).image_url is None
    html = "<head><meta property='og:image' content='https://a/b c.jpg'></head>"
    assert extract_preview(html, PAGE).image_url is None


def test_clean_description_short_and_unbroken() -> None:
    assert clean_description("  hi   there ") == "hi there"
    assert clean_description("") is None
    assert clean_description("x" * 400) == "x" * 299 + "…"


def test_unterminated_head_is_still_read() -> None:
    assert (
        extract_preview("<meta name='description' content='Only this'>", PAGE).description
        == "Only this"
    )
