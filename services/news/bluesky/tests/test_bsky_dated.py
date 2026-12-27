"""The date in a story's address (spec 124, research R8)."""

from datetime import date

import pytest
from news_reader_news_bluesky.dated import story_date

DAY = date(2026, 12, 26)


@pytest.mark.parametrize(
    ("path", "expected"),
    [
        ("/2026/12/26/us/politics/story.html", DAY),
        ("/athletic/123/2026/12/26/game-recap/", DAY),
        ("/world/2026/dec/26/story", DAY),
        ("/world/2026/december/26/story", DAY),
        ("/world/us/some-story-2026-12-26/", DAY),
        ("/news/20261226-some-story", DAY),
        ("/2026/1/5/story", date(2026, 1, 5)),
        ("/2026/12/story", None),
        ("/news/local/article318468759.html", None),
        ("/id/1202612261", None),
        ("/2026/13/45/story", None),
        ("/2026/02/30/story-2026-12-26", DAY),
        ("/2026/12-26/story", None),
        ("/", None),
    ],
)
def test_story_date(path: str, expected: date | None) -> None:
    assert story_date("https://example.com" + path) == expected


def test_a_date_after_the_path_does_not_count() -> None:
    assert story_date("https://example.com/story?published=2026-12-26") is None
