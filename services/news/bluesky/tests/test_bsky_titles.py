"""Link-preview titles that are no headline (spec 140): only an address, or a whole bot-check
page title. A real headline that merely contains such words is kept."""

import pytest
from news_reader_news_bluesky.titles import BOT_CHECK_TITLES, unusable_title, without_link_line

# The two real cards Longreads posted on Dec 28 and Dec 29, 2026.
NYT_ADDRESS = (
    "https://www.nytimes.com/2026/12/19/books/review/m-john-harrison-booker-prize-profile.html"
)


@pytest.mark.parametrize(
    "title",
    [
        NYT_ADDRESS,
        "  " + NYT_ADDRESS + "/  ",
        "www.nytimes.com/2026/12/19/books/review/m-john-harrison-booker-prize-profile.html",
        "http://example.com/story",
        "Client Challenge",
        "client   challenge",
        "Just a moment...",
        "Just a moment…",
        "Attention Required!",
        "ACCESS DENIED",
        "Pardon Our Interruption",
        "Are you a robot?",
        "Verify you are human",
        "Checking your browser",
    ],
)
def test_an_address_or_a_bot_check_title_is_unusable(title: str) -> None:
    assert unusable_title(title)


@pytest.mark.parametrize(
    "title",
    [
        "Access Denied: How a Town Lost Its Water",
        "Just a Moment in Time",
        "The Client Challenge Facing Small Law Firms",
        "Why Attention Required Tags Are Everywhere",
        NYT_ADDRESS + " is the story",
        "Why example.com went dark",
        "The New York Times",
        "Storm hits coast",
        "",
    ],
)
def test_a_real_headline_is_usable(title: str) -> None:
    assert not unusable_title(title)


def test_the_phrases_are_kept_in_one_plain_list() -> None:
    assert "client challenge" in BOT_CHECK_TITLES
    assert all(phrase == phrase.casefold() for phrase in BOT_CHECK_TITLES)


# Politico's previews hold the whole post: a headline, an empty line and a short link (spec 144).
@pytest.mark.parametrize(
    ("title", "headline"),
    [
        ("Storm hits the coast\n\npoliti.co/4Ab1cDe", "Storm hits the coast"),
        ("Storm hits the coast\r\n https://politi.co/4Ab1cDe \n", "Storm hits the coast"),
        ("Storm hits\nthe coast\n\nsho.rt/a\nsho.rt/b", "Storm hits\nthe coast"),
        ("politi.co/4Ab1cDe", "politi.co/4Ab1cDe"),
        ("\nsho.rt/a\nsho.rt/b", "\nsho.rt/a\nsho.rt/b"),
        ("Why developers love Node.js/React", "Why developers love Node.js/React"),
        (
            "Why developers love\nNode.js/React and more",
            "Why developers love\nNode.js/React and more",
        ),
        ("Storm hits the coast", "Storm hits the coast"),
        ("", ""),
    ],
)
def test_a_last_line_that_is_only_a_link_is_dropped(title: str, headline: str) -> None:
    assert without_link_line(title) == headline
