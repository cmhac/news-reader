"""Shared test helpers: a fake HTTP transport and a fetcher wired to it. No test uses the network."""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path

import httpx
from news_reader_news_fetchers import CookielessTransport, NewsFetcher
from news_reader_worker_core import FetchTarget, PoliteClient, WorkerSettings

FIXTURES = Path(__file__).parent / "fixtures"
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
SETTINGS = WorkerSettings.from_env(
    {
        "SUPABASE_URL": "http://localhost:54321",
        "SUPABASE_SERVICE_ROLE_KEY": "test-key",
        "WORKER_CONTACT": "ops@example.test",
    }
)


def fixture(name: str) -> bytes:
    return (FIXTURES / name).read_bytes()


async def _no_sleep(_seconds: float) -> None:
    return None


def make_fetcher(handler: Callable[[httpx.Request], httpx.Response]) -> NewsFetcher:
    transport = CookielessTransport(httpx.MockTransport(handler))
    client = PoliteClient(SETTINGS, transport=transport, sleep=_no_sleep)
    return NewsFetcher(client, now=lambda: NOW)


def target(
    kind: str = "rss", url: str = "https://news.example.test/feed.xml", **kw: str
) -> FetchTarget:
    return FetchTarget(id="feed-1", url=url, kind=kind, **kw)
