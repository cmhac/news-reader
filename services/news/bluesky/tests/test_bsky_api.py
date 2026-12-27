"""The four Bluesky calls (research R1) against a recording transport."""

import json
from datetime import timedelta
from types import SimpleNamespace
from typing import Any

import httpx
import pytest
from bsky_fakes import IDENTITY, NOW, entry, moved, settings
from news_reader_news_bluesky import api
from news_reader_news_bluesky.api import BlueskyClient, BlueskyError, RateLimited, user_agent

DID = "did:plc:k5nskatzhyxersjilvtnz4lh"


class Server:
    def __init__(self, *answers: Any) -> None:
        self.answers = list(answers)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        answer = self.answers.pop(0)
        if isinstance(answer, BaseException):
            raise answer
        if isinstance(answer, httpx.Response):
            return answer
        return httpx.Response(200, json=answer)


def client(server: Server) -> BlueskyClient:
    return BlueskyClient(user_agent(settings()), transport=httpx.MockTransport(server))


async def test_author_feed_request_shape_and_identity() -> None:
    server = Server({"feed": [entry("plain_card")]})
    bluesky = client(server)
    feed = await bluesky.author_feed(DID, NOW - timedelta(hours=24))
    await bluesky.aclose()
    assert [e["post"]["uri"] for e in feed] == [entry("plain_card")["post"]["uri"]]
    request = server.requests[0]
    assert request.method == "GET"
    assert request.url.host == "public.api.bsky.app"
    assert request.url.path == "/xrpc/app.bsky.feed.getAuthorFeed"
    assert dict(request.url.params) == {
        "actor": DID,
        "limit": "100",
        "filter": "posts_and_author_threads",
    }
    assert request.headers["user-agent"] == "NewsReaderBot/1.0 (+ops@reader.test)"
    assert "authorization" not in request.headers  # keyless: no credential is ever sent


async def test_author_feed_pages_until_the_cut_off() -> None:
    new = moved(entry("plain_card"), minutes_ago=10, key="new")
    old = moved(entry("plain_card"), minutes_ago=600, key="old")
    repost = entry("repost")  # an old reposted post does not end the paging
    server = Server(
        {"feed": [new, repost, "junk", {"post": "junk"}], "cursor": "c1"},
        {"feed": [old], "cursor": "c2"},
    )
    feed = await client(server).author_feed(DID, NOW - timedelta(hours=1))
    assert len(feed) == 4  # whole pages come back; the caller filters by time
    assert [dict(r.url.params).get("cursor") for r in server.requests] == [None, "c1"]


async def test_author_feed_stops_without_cursor_on_empty_page_and_at_the_page_limit() -> None:
    new = moved(entry("plain_card"), minutes_ago=1)
    assert await client(Server({"feed": [new]})).author_feed(DID, NOW - timedelta(days=9)) == [new]
    assert await client(Server({"feed": "x", "cursor": "c"})).author_feed(DID, NOW) == []
    endless = Server(*[{"feed": [new], "cursor": "more"} for _ in range(api.MAX_PAGES + 5)])
    feed = await client(endless).author_feed(DID, NOW - timedelta(days=9))
    assert len(feed) == len(endless.requests) == api.MAX_PAGES


async def test_author_feed_stops_at_the_number_asked_for() -> None:
    new = moved(entry("plain_card"), minutes_ago=1)
    server = Server({"feed": [new, new], "cursor": "a"}, {"feed": [new, new], "cursor": "b"})
    assert len(await client(server).author_feed(DID, NOW - timedelta(days=9), 3)) == 3
    assert len(server.requests) == 2


async def test_get_posts_in_chunks_of_25_and_missing_posts_are_just_missing() -> None:
    uris = [f"at://{DID}/app.bsky.feed.post/{n}" for n in range(30)]
    server = Server(
        {"posts": [{"uri": uris[0], "likeCount": 4}, {"uri": 5}, "junk"]}, {"posts": None}
    )
    found = await client(server).get_posts(uris)
    assert found == {uris[0]: {"uri": uris[0], "likeCount": 4}}
    assert [len(r.url.params.get_list("uris")) for r in server.requests] == [25, 5]
    assert server.requests[0].url.path == "/xrpc/app.bsky.feed.getPosts"


async def test_resolve_handle_and_profile_from_recorded_answers() -> None:
    recorded = IDENTITY["washingtonpost.com"]
    missing = IDENTITY["no-such-handle-zzz.example.test"]["resolveHandle"]
    server = Server(
        recorded["resolveHandle"]["body"],
        httpx.Response(missing["status"], json=missing["body"]),
        {"did": ""},
        recorded["getProfile"]["body"],
    )
    bluesky = client(server)
    assert await bluesky.resolve_handle("washingtonpost.com") == DID
    assert await bluesky.resolve_handle("no-such-handle-zzz.example.test") is None
    assert await bluesky.resolve_handle("empty.example.test") is None
    assert (await bluesky.get_profile(DID))["handle"] == "washingtonpost.com"
    assert server.requests[0].url.path == "/xrpc/com.atproto.identity.resolveHandle"
    assert dict(server.requests[0].url.params) == {"handle": "washingtonpost.com"}
    assert server.requests[3].url.path == "/xrpc/app.bsky.actor.getProfile"
    assert dict(server.requests[3].url.params) == {"actor": DID}


async def test_resolve_handle_passes_other_failures_on() -> None:
    with pytest.raises(BlueskyError) as failure:
        await client(Server(httpx.Response(502))).resolve_handle("a.test")
    assert failure.value.status == 502
    with pytest.raises(RateLimited):
        await client(Server(httpx.Response(429))).resolve_handle("a.test")


@pytest.mark.parametrize(
    ("headers", "expected"),
    [
        ({"retry-after": "30"}, 30.0),
        ({"retry-after": "-5"}, 0.0),
        ({"retry-after": "soon"}, None),
        ({"ratelimit-reset": "1000060"}, 60.0),
        ({"ratelimit-reset": "5"}, 0.0),
        ({"ratelimit-reset": "later"}, None),
        ({}, None),
    ],
)
async def test_slow_down_carries_the_wait(
    headers: dict[str, str], expected: float | None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(api, "time", SimpleNamespace(time=lambda: 1_000_000.0))
    server = Server(httpx.Response(429, headers=headers, json={"error": "RateLimitExceeded"}))
    with pytest.raises(RateLimited) as limit:
        await client(server).get_profile(DID)
    assert limit.value.retry_after == expected
    assert limit.value.status == 429


@pytest.mark.parametrize(
    ("answer", "status", "words"),
    [
        (httpx.Response(500), 500, "500 from Bluesky"),
        (httpx.Response(404, json={"error": "x"}), 404, "404 from Bluesky"),
        (httpx.ReadTimeout("slow"), None, "timed out"),
        (httpx.ConnectError("down"), None, "failed: ConnectError"),
        (httpx.Response(200, content=b"<html>"), 200, "not a JSON object"),
        (httpx.Response(200, json=[1]), 200, "not a JSON object"),
    ],
)
async def test_failures_are_typed(answer: Any, status: int | None, words: str) -> None:
    with pytest.raises(BlueskyError) as failure:
        await client(Server(answer)).get_profile(DID)
    assert failure.value.status == status
    assert words in str(failure.value)


async def test_answer_size_cap(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(api, "MAX_BYTES", 20)
    server = Server(httpx.Response(200, content=json.dumps({"feed": ["x" * 50]}).encode()))
    with pytest.raises(BlueskyError, match="too large"):
        await client(server).get_profile(DID)


async def test_time_limit_and_no_automatic_redirects() -> None:
    bluesky = BlueskyClient("agent", 7, httpx.MockTransport(Server()))
    assert bluesky._client.timeout == httpx.Timeout(7)
    assert bluesky._client.follow_redirects is False
    server = Server(httpx.Response(302, headers={"location": "https://elsewhere.test/"}))
    with pytest.raises(BlueskyError):
        await client(server).get_profile(DID)
    assert len(server.requests) == 1
