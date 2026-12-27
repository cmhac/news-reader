"""Headlines from strangers' previews (spec 124, research R8)."""

import pytest
from news_reader_news_bluesky.headline import clean_headline, headline_key


@pytest.mark.parametrize(
    ("title", "outlet", "expected"),
    [
        ("Storm hits coast (Gift Article)", "The New York Times", "Storm hits coast"),
        ("Storm hits coast [gift link]", "The New York Times", "Storm hits coast"),
        ("(Free Gift Link) Storm hits coast", "The New York Times", "Storm hits coast"),
        ("Storm hits coast - The Boston Globe", "The Boston Globe", "Storm hits coast"),
        ("Storm hits coast | Boston Globe", "The Boston Globe", "Storm hits coast"),
        ("Storm hits coast — Slate.com", "Slate", "Storm hits coast"),
        ("Storm - the big one - hits coast", "Slate", "Storm - the big one - hits coast"),
        ("  Storm   hits\ncoast ", "Slate", "Storm hits coast"),
        ("The gift article of the year", "Slate", "The gift article of the year"),
        ("Slate", "Slate", "Slate"),
    ],
)
def test_what_apps_add_is_removed(title: str, outlet: str, expected: str) -> None:
    assert clean_headline(title, outlet) == expected


def test_headlines_that_differ_only_in_case_quotes_and_dashes_agree() -> None:
    assert headline_key("‘It’s over’ – Mayor") == headline_key("'It's Over'  - mayor")
    assert headline_key("Mayor resigns") != headline_key("Mayor refuses to resign")
