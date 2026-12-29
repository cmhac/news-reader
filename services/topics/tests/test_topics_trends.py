"""Matching a trend's articles, its topics and same-story trends (spec 141, research R5)."""

from datetime import timedelta
from typing import Any

import numpy as np
from news_reader_topics.trends import TrendArticle, TrendWork, match_trends
from topics_fakes import ECONOMY, ELECTION, NOW, POLITICS


def at(degrees: float) -> np.ndarray[Any, np.dtype[np.float32]]:
    """A direction on a circle. Two of them are as alike as the cosine of their angle: .88 is
    28 degrees, .86 is 30 and .93 is 21."""
    turn = np.deg2rad(degrees)
    return np.array([np.cos(turn), np.sin(turn)], np.float32)


def trend(key: str, *items: str, hours: float = 0, codes: tuple[str, ...] = ()) -> TrendWork:
    """Items are `outlet:number`."""
    rows = tuple(
        TrendArticle(i, i.split(":")[0], codes, codes[0] if codes else None) for i in items
    )
    return TrendWork(key, key, NOW - timedelta(hours=hours), True, rows)


def test_the_core_is_the_story_most_outlets_tell() -> None:
    vectors = {
        "a:1": at(0),
        "b:1": at(5),
        "c:1": at(10),
        "d:1": at(34),
        "e:1": at(90),
        "f:1": at(95),
    }
    [row] = match_trends([trend("t", *vectors, "g:none")], vectors)
    assert row["matching"] == ["a:1", "b:1", "c:1", "d:1"], "d is close to c, not to a"
    assert row["seen"] == [*vectors, "g:none"], "what has no vector is not asked for again"
    assert row["named_at"] == NOW.isoformat()


def test_one_outlets_articles_make_no_core() -> None:
    vectors = {"a:1": at(0), "a:2": at(1), "b:1": at(60)}
    [row] = match_trends([trend("t", *vectors)], vectors)
    assert (row["matching"], row["topics"], row["same_as"]) == ([], [], None)
    assert match_trends([trend("t", "a:1")], vectors)[0]["matching"] == []
    assert match_trends([], vectors) == []


def test_the_topics_of_a_trend() -> None:
    items = (
        TrendArticle("a", "a", (POLITICS, ELECTION), POLITICS),
        TrendArticle("b", "b", (POLITICS,), POLITICS),
        TrendArticle("c", "c", (ECONOMY,), ECONOMY),
        TrendArticle("d", "d"),
        TrendArticle("e", "e"),
    )
    vectors = {i.item_id: at(0) for i in items}
    work = TrendWork("t", "t", NOW, True, items)
    assert match_trends([work], vectors)[0]["topics"] == [POLITICS], "the commonest main topic"
    work = TrendWork("t", "t", NOW, True, items[:2])
    assert match_trends([work], vectors)[0]["topics"] == sorted([POLITICS, ELECTION])


def test_trends_about_the_same_story() -> None:
    vectors = {
        "a:1": at(0),
        "b:1": at(5),
        "c:1": at(10),
        "d:1": at(90),
        "e:1": at(95),
        "a:2": at(25),
        "b:2": at(27),
    }
    rows = match_trends(
        [
            trend("small", "a:1", "b:1", hours=9),
            trend("big", "a:1", "b:1", "c:1"),
            trend("other", "d:1", "e:1", hours=3),
            trend("alike", "a:2", "b:2", hours=1),
            trend("empty"),
        ],
        vectors,
    )
    assert {r["trend_id"]: r["same_as"] for r in rows} == {
        "big": None,
        "small": "big",
        "other": None,
        "alike": "big",
        "empty": None,
    }


def test_the_older_name_is_kept_when_both_have_as_many_outlets() -> None:
    vectors = {"a:1": at(0), "b:1": at(5)}
    rows = match_trends([trend("new", *vectors), trend("old", *vectors, hours=2)], vectors)
    assert {r["trend_id"]: r["same_as"] for r in rows} == {"old": None, "new": "old"}
