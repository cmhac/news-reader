from __future__ import annotations

import asyncio
from pathlib import Path

import httpx
import pytest
from news_reader_enrichment.fetch import make_client
from news_reader_enrichment.robots import RobotsCache
from news_reader_enrichment.throttle import DomainThrottle
from news_reader_enrichment.types import TemporaryFetchError

FX = Path(__file__).parent / "fixtures"


def cache(handler, calls: list[str]) -> RobotsCache:  # type: ignore[no-untyped-def]
    def wrapped(request: httpx.Request) -> httpx.Response:
        calls.append(f"{request.url}|{request.headers['user-agent']}")
        return handler(request)

    client = make_client("NewsReaderBot/1.0 (contact: a@b.c)", httpx.MockTransport(wrapped))
    return RobotsCache(client, DomainThrottle(0.0), "NewsReaderBot/1.0 (contact: a@b.c)")


def test_disallow_and_allow_with_one_fetch_per_origin() -> None:
    calls: list[str] = []
    robots = cache(
        lambda r: httpx.Response(200, text=(FX / "robots_disallow.txt").read_text()), calls
    )

    async def go() -> list[bool]:
        return [
            await robots.allowed("https://a.com/private/x"),
            await robots.allowed("https://a.com/news/x"),
        ]

    assert asyncio.run(go()) == [False, True]
    assert calls == ["https://a.com/robots.txt|NewsReaderBot/1.0 (contact: a@b.c)"]


def test_missing_robots_allows_everything() -> None:
    robots = cache(lambda r: httpx.Response(404), [])
    assert asyncio.run(robots.allowed("https://a.com/private/x")) is True


def test_allow_all_file() -> None:
    robots = cache(lambda r: httpx.Response(200, text=(FX / "robots_allow.txt").read_text()), [])
    assert asyncio.run(robots.allowed("https://a.com/private/x")) is True


def test_server_error_is_temporary() -> None:
    robots = cache(lambda r: httpx.Response(503), [])
    with pytest.raises(TemporaryFetchError):
        asyncio.run(robots.allowed("https://a.com/x"))


def test_empty_agent_falls_back_to_star() -> None:
    client = make_client("x", httpx.MockTransport(lambda r: httpx.Response(404)))
    assert RobotsCache(client, DomainThrottle(0.0), "")._agent == "*"
