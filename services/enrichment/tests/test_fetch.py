from __future__ import annotations

import asyncio

import httpx
import pytest
from news_reader_enrichment.fetch import READ_CAP, PageFetcher, make_client, read_capped
from news_reader_enrichment.throttle import DomainThrottle
from news_reader_enrichment.types import PermanentFetchError, TemporaryFetchError

HTML = {"content-type": "text/html; charset=utf-8"}


def fetcher(handler: httpx.MockTransport) -> tuple[PageFetcher, list[httpx.Request]]:
    seen: list[httpx.Request] = []

    def wrapped(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return handler.handler(request)  # type: ignore[attr-defined,no-any-return]

    client = make_client("Bot/1 (contact: a@b.c)", httpx.MockTransport(wrapped))
    return PageFetcher(client, DomainThrottle(0.0)), seen


def run(coro):  # type: ignore[no-untyped-def]
    return asyncio.run(coro)


def test_success_sends_user_agent_and_no_credentials() -> None:
    f, seen = fetcher(
        httpx.MockTransport(lambda r: httpx.Response(200, headers=HTML, text="<html/>"))
    )
    page = run(f.get("https://a.com/x"))
    assert page.text == "<html/>" and page.status == 200
    req = seen[0]
    assert req.headers["user-agent"] == "Bot/1 (contact: a@b.c)"
    assert "authorization" not in req.headers and "cookie" not in req.headers


def test_cookies_are_not_kept() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, headers={**HTML, "set-cookie": "s=1"}, text="x")

    f, seen = fetcher(httpx.MockTransport(handler))
    run(f.get("https://a.com/1"))
    run(f.get("https://a.com/2"))
    assert all("cookie" not in r.headers for r in seen)


def test_body_capped() -> None:
    big = "x" * (READ_CAP * 2)
    f, _ = fetcher(httpx.MockTransport(lambda r: httpx.Response(200, headers=HTML, text=big)))
    assert len(run(f.get("https://a.com/x")).text) == READ_CAP


@pytest.mark.parametrize("status", [408, 429, 500, 503])
def test_temporary_statuses(status: int) -> None:
    f, _ = fetcher(
        httpx.MockTransport(lambda r: httpx.Response(status, headers={"retry-after": "90"}))
    )
    with pytest.raises(TemporaryFetchError) as info:
        run(f.get("https://a.com/x"))
    assert info.value.retry_after == 90.0


@pytest.mark.parametrize("status", [401, 403, 404, 410])
def test_permanent_statuses(status: int) -> None:
    f, _ = fetcher(httpx.MockTransport(lambda r: httpx.Response(status)))
    with pytest.raises(PermanentFetchError):
        run(f.get("https://a.com/x"))


def test_non_html_is_permanent() -> None:
    f, _ = fetcher(
        httpx.MockTransport(
            lambda r: httpx.Response(200, headers={"content-type": "application/pdf"})
        )
    )
    with pytest.raises(PermanentFetchError, match="not HTML"):
        run(f.get("https://a.com/x"))
    f, _ = fetcher(httpx.MockTransport(lambda r: httpx.Response(200)))
    with pytest.raises(PermanentFetchError, match="no content type"):
        run(f.get("https://a.com/x"))


def test_redirects_followed_and_limited() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/loop":
            return httpx.Response(302, headers={"location": "/loop"})
        if request.url.path == "/start":
            return httpx.Response(302, headers={"location": "https://b.com/end"})
        return httpx.Response(200, headers=HTML, text="ok")

    f, _ = fetcher(httpx.MockTransport(handler))
    assert run(f.get("https://a.com/start")).url == "https://b.com/end"
    with pytest.raises(PermanentFetchError, match="redirects"):
        run(f.get("https://a.com/loop"))


def test_transport_errors_are_temporary() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectTimeout("slow")

    f, _ = fetcher(httpx.MockTransport(handler))
    with pytest.raises(TemporaryFetchError, match="ConnectTimeout"):
        run(f.get("https://a.com/x"))


def test_unsupported_protocol_and_invalid_url_permanent() -> None:
    def proto(request: httpx.Request) -> httpx.Response:
        raise httpx.UnsupportedProtocol("ftp")

    def bad(request: httpx.Request) -> httpx.Response:
        raise httpx.InvalidURL("bad")

    f, _ = fetcher(httpx.MockTransport(proto))
    with pytest.raises(PermanentFetchError, match="unsupported"):
        run(f.get("https://a.com/x"))
    f, _ = fetcher(httpx.MockTransport(bad))
    with pytest.raises(PermanentFetchError, match="invalid"):
        run(f.get("https://a.com/x"))


def test_read_capped_returns_error_status_without_raising_for_robots() -> None:
    client = make_client("Bot", httpx.MockTransport(lambda r: httpx.Response(404)))
    page = run(read_capped(client, "https://a.com/robots.txt", require_html=False))
    assert page.status == 404
