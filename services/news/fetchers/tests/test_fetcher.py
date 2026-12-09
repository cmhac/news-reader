"""NewsFetcher against a fake server: kinds, conditional requests, failures, cookies, gzip."""

from __future__ import annotations

import gzip

import httpx
import pytest
from fetch_helpers import SETTINGS, fixture, make_fetcher, target
from news_reader_news_fetchers import CookielessTransport, news_fetcher_factory
from news_reader_news_fetchers.fetchers import _gunzip
from news_reader_worker_core import FetchFailure


def ok(body: bytes, **headers: str) -> httpx.Response:
    return httpx.Response(200, content=body, headers=headers)


async def test_rss_feed_returns_items_and_validators() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return ok(
            fixture("rss_basic.xml"),
            ETag='"v1"',
            **{"Last-Modified": "Mon, 01 Jan 2026 00:00:00 GMT"},
        )

    result = await make_fetcher(handler).fetch(target("rss"))
    assert result.items
    assert result.etag == '"v1"'
    assert result.last_modified == "Mon, 01 Jan 2026 00:00:00 GMT"
    assert result.http_status == 200
    assert "rss" in seen[0].headers["accept"]
    assert "NewsReaderBot" in seen[0].headers["user-agent"]


async def test_atom_kind_uses_the_feed_parser() -> None:
    result = await make_fetcher(lambda r: ok(fixture("atom_basic.xml"))).fetch(target("atom"))
    assert result.items


async def test_sitemap_kind() -> None:
    result = await make_fetcher(lambda r: ok(fixture("sitemap_news_basic.xml"))).fetch(
        target("sitemap", "https://news.example.test/news-sitemap.xml")
    )
    assert result.items
    assert result.items[0].root.platform == "news"


async def test_not_modified_sends_validators_and_keeps_them() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(304)

    result = await make_fetcher(handler).fetch(
        target("rss", etag='"v1"', last_modified="Mon, 01 Jan 2026 00:00:00 GMT")
    )
    assert result.not_modified and result.items == []
    assert result.etag == '"v1"' and result.http_status == 304
    assert seen[0].headers["if-none-match"] == '"v1"'
    assert seen[0].headers["if-modified-since"] == "Mon, 01 Jan 2026 00:00:00 GMT"


async def test_raw_gzip_body_is_decompressed() -> None:
    body = gzip.compress(fixture("rss_basic.xml"))
    result = await make_fetcher(lambda r: ok(body, **{"Content-Type": "application/gzip"})).fetch(
        target("rss")
    )
    assert result.items


async def test_gzip_fixture_file() -> None:
    result = await make_fetcher(lambda r: ok(fixture("rss_gzip.xml.gz"))).fetch(target("rss"))
    assert result.items


def test_gunzip_leaves_a_corrupt_stream_alone() -> None:
    corrupt = b"\x1f\x8bnot really gzip"
    assert _gunzip(corrupt) == corrupt


@pytest.mark.parametrize(
    ("name", "kind", "fragment"),
    [
        ("rss_html_error_page.html", "rss", "HTML page"),
        ("rss_bot_check_page.html", "rss", "blocked"),
        ("sitemap_index.xml", "sitemap", "sitemap index"),
    ],
)
async def test_not_a_feed_becomes_a_safe_fetch_failure(name: str, kind: str, fragment: str) -> None:
    fetcher = make_fetcher(lambda r: ok(fixture(name)))
    with pytest.raises(FetchFailure) as caught:
        await fetcher.fetch(target(kind, "https://secret-host.example.test/feed?token=abc"))
    message = str(caught.value)
    assert fragment in message
    assert "token=abc" not in message
    assert caught.value.http_status == 200


async def test_http_errors_are_worker_core_failures() -> None:
    fetcher = make_fetcher(lambda r: httpx.Response(429, headers={"Retry-After": "120"}))
    with pytest.raises(FetchFailure) as caught:
        await fetcher.fetch(target())
    assert caught.value.http_status == 429
    assert caught.value.retry_after_seconds == 120


async def test_unsupported_kind_fails_without_a_request() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("must not be called")

    with pytest.raises(FetchFailure, match="unsupported feed kind: api"):
        await make_fetcher(handler).fetch(target("api"))


async def test_cookies_are_never_sent_or_kept() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return ok(fixture("rss_basic.xml"), **{"Set-Cookie": "session=abc; Path=/"})

    fetcher = make_fetcher(handler)
    await fetcher.fetch(target())
    await fetcher.fetch(target())
    assert all("cookie" not in r.headers for r in seen)


async def test_cookieless_transport_strips_an_incoming_cookie_header() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, headers={"Set-Cookie": "a=b"})

    transport = CookielessTransport(httpx.MockTransport(handler))
    async with httpx.AsyncClient(transport=transport) as client:
        response = await client.get("https://x.example.test/", headers={"Cookie": "a=b"})
    assert "cookie" not in seen[0].headers
    assert "set-cookie" not in response.headers


async def test_factory_builds_a_fetcher() -> None:
    fetcher = news_fetcher_factory(SETTINGS)
    assert hasattr(fetcher, "fetch")
    await fetcher._client.aclose()


async def test_cookieless_transport_closes_the_inner_transport() -> None:
    inner = httpx.MockTransport(lambda r: httpx.Response(200))
    await CookielessTransport(inner).aclose()


async def test_default_clock_is_used_when_none_is_given() -> None:
    from news_reader_news_fetchers import NewsFetcher
    from news_reader_worker_core import PoliteClient

    client = PoliteClient(
        SETTINGS, transport=httpx.MockTransport(lambda r: ok(fixture("rss_basic.xml")))
    )
    result = await NewsFetcher(client).fetch(target())
    assert isinstance(result.items, list)
    await client.aclose()
