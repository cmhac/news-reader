"""Bluesky's list of trends and the calls that read it (spec 141, research R1, R2)."""

from typing import Any

import httpx
import pytest
from bsky_fakes import settings
from news_reader_news_bluesky.api import BlueskyClient, BlueskyError, user_agent
from news_reader_news_bluesky.trends import TrendsError, error_kind, list_mark, parse_list
from test_bsky_api import Server
from trends_fakes import TRENDING, listed


def client(server: Server) -> BlueskyClient:
    return BlueskyClient(user_agent(settings()), transport=httpx.MockTransport(server))


def test_a_trend_has_its_name_and_feed() -> None:
    [trend] = parse_list({"trends": [listed("7", "  Harbor \n storm ")]})
    assert trend.key == f"{TRENDING}/7"
    assert trend.name == "Harbor storm"
    assert trend.feed == f"at://{TRENDING}/app.bsky.feed.generator/7"


def test_a_trend_listed_twice_counts_once() -> None:
    assert len(parse_list({"trends": [listed("7"), listed("7")]})) == 1


@pytest.mark.parametrize(
    "row",
    [
        "text",
        {},
        listed(topic=None),
        listed(displayName=" "),
        listed(displayName=5),
        listed(link=None),
        listed(link="/profile/someone/feed/7"),
        listed(startedAt="soon"),
    ],
)
def test_half_the_list_may_be_unreadable_but_not_more(row: Any) -> None:
    assert len(parse_list({"trends": [listed("1"), row]})) == 1
    with pytest.raises(TrendsError) as caught:
        parse_list({"trends": [listed("1"), row, row]})
    assert caught.value.kind == "changed"


@pytest.mark.parametrize("body", [{}, {"trends": {}}, {"topics": []}])
def test_an_answer_without_a_list_has_changed(body: dict[str, Any]) -> None:
    with pytest.raises(TrendsError) as caught:
        parse_list(body)
    assert caught.value.kind == "changed"


def test_an_empty_list_is_a_failure() -> None:
    with pytest.raises(TrendsError) as caught:
        parse_list({"trends": []})
    assert caught.value.kind == "other"


def test_the_mark_changes_with_names_and_order() -> None:
    one = parse_list({"trends": [listed("1"), listed("2")]})
    assert list_mark(one) == list_mark(list(one))
    assert list_mark(one) != list_mark(one[::-1])
    assert list_mark(one) != list_mark(parse_list({"trends": [listed("1", "Other"), listed("2")]}))


def test_a_method_that_is_gone() -> None:
    assert error_kind(BlueskyError("501 from Bluesky", 501)) == "gone"
    assert error_kind(BlueskyError("404 from Bluesky", 404)) == "gone"
    assert error_kind(BlueskyError("502 from Bluesky", 502)) == "other"


async def test_the_list_is_read_without_a_login() -> None:
    server = Server({"trends": []})
    assert await client(server).trends() == {"trends": []}
    request = server.requests[0]
    assert request.url.path == "/xrpc/app.bsky.unspecced.getTrends"
    assert dict(request.url.params) == {"limit": "25"}
    assert "authorization" not in request.headers


async def test_a_feed_is_read_page_by_page() -> None:
    server = Server(
        {"feed": [{"post": 1}, "junk"], "cursor": "c"}, {"feed": [{"post": 2}], "cursor": "d"}
    )
    assert await client(server).feed("at://f", 2) == [{"post": 1}, {"post": 2}]
    assert [dict(r.url.params) for r in server.requests] == [
        {"feed": "at://f", "limit": "100"},
        {"feed": "at://f", "limit": "100", "cursor": "c"},
    ]
    assert await client(Server({"feed": [{"post": 1}]})).feed("at://f", 2) == [{"post": 1}]
    with pytest.raises(BlueskyError):
        await client(Server({"posts": []})).feed("at://f", 2)


async def test_an_accounts_newest_posts() -> None:
    server = Server(
        {"feed": [{"post": {"a": 1}}, {"post": {"b": 1}, "reason": {}}, {"post": 3}, 4]}
    )
    assert await client(server).recent_posts("did:plc:o", 50) == [{"a": 1}]
    assert dict(server.requests[0].url.params)["limit"] == "50"
    assert await client(Server({})).recent_posts("did:plc:o", 50) == []
