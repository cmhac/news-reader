"""US5: each failure kind yields exactly one class and a message without secrets."""

from __future__ import annotations

import httpx
import pytest
from fetch_helpers import FakeClock, make_transport
from news_reader_news_fetchers.errors import FailureClass
from news_reader_news_fetchers.fetchers import FeedFetcher
from news_reader_news_fetchers.http import PoliteClient
from news_reader_news_fetchers.outcome import FeedToFetch, OutcomeStatus
from news_reader_news_fetchers.policy import FetchPolicy

SECRET_URL = "https://user:hunter2@news.example.test/feed.xml?token=abc123"


def respond(kind: str):  # type: ignore[no-untyped-def]
    def handler(request: httpx.Request) -> httpx.Response:
        if kind == "timeout":
            raise httpx.ReadTimeout("slow " + SECRET_URL)
        if kind == "connection":
            raise httpx.ConnectError("refused " + SECRET_URL)
        if kind == "html":
            return httpx.Response(200, content=b"<html><body>hi</body></html>")
        if kind == "garbage":
            return httpx.Response(200, content=b"<<<<>>>>")
        return httpx.Response(int(kind), headers={"Retry-After": "9999"})

    return handler


@pytest.mark.parametrize(
    ("kind", "expected"),
    [
        ("timeout", FailureClass.TIMEOUT),
        ("connection", FailureClass.CONNECTION),
        ("403", FailureClass.BLOCKED),
        ("429", FailureClass.RATE_LIMITED),
        ("500", FailureClass.SERVER_ERROR),
        ("404", FailureClass.NOT_FOUND),
        ("html", FailureClass.NOT_A_FEED),
        ("garbage", FailureClass.PARSE_ERROR),
    ],
)
async def test_each_kind_has_one_class_and_a_safe_message(
    kind: str, expected: FailureClass
) -> None:
    clock = FakeClock()
    policy = FetchPolicy(max_retries=0)
    client = PoliteClient(
        policy, transport=make_transport(respond(kind)), clock=clock.now, sleep=clock.sleep
    )
    async with client:
        outcome = await FeedFetcher(client).fetch_detailed(
            FeedToFetch(id="f", url=SECRET_URL, kind="rss")
        )
    assert outcome.status is OutcomeStatus.FAILED and outcome.failure_class is expected
    message = outcome.message or ""
    assert "news.example.test" in message
    for secret in ("hunter2", "abc123", "token=", "user:"):
        assert secret not in message
    assert len(message) <= 2000


async def test_a_403_names_status_and_host_only() -> None:
    clock = FakeClock()
    client = PoliteClient(
        FetchPolicy(), transport=make_transport(respond("403")), clock=clock.now, sleep=clock.sleep
    )
    async with client:
        outcome = await FeedFetcher(client).fetch_detailed(
            FeedToFetch(id="f", url=SECRET_URL, kind="rss")
        )
    assert outcome.message == "news.example.test blocked (HTTP 403)"
