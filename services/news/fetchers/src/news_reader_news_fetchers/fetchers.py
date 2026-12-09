"""The news fetcher: one worker-core `Fetcher` that reads RSS, Atom and news sitemaps.

worker-core owns the claim loop, concurrency, per-host spacing, conditional requests, size cap,
backoff and run logging. This module only turns a response body into raw items.
"""

from __future__ import annotations

import zlib
from collections.abc import Callable
from datetime import UTC, datetime

import httpx
from news_reader_worker_core import (
    FetchFailure,
    FetchResult,
    FetchTarget,
    PoliteClient,
    WorkerSettings,
)
from news_reader_worker_core.http import MAX_BODY_BYTES

from . import feed, sitemap
from .errors import safe_message
from .parsed import ParseResult
from .xmlsafe import NotAFeed

FEED_ACCEPT = (
    "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1"
)
SITEMAP_ACCEPT = "application/xml, text/xml;q=0.9, */*;q=0.1"
_GZIP_MAGIC = b"\x1f\x8b"


class CookielessTransport(httpx.AsyncBaseTransport):
    """Wraps a transport so no cookie is ever sent or kept (constitution VIII: no sessions)."""

    def __init__(self, inner: httpx.AsyncBaseTransport) -> None:
        self._inner = inner

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        request.headers.pop("cookie", None)
        response = await self._inner.handle_async_request(request)
        response.headers.pop("set-cookie", None)
        return response

    async def aclose(self) -> None:
        await self._inner.aclose()


def _now() -> datetime:
    return datetime.now(UTC)


def _gunzip(body: bytes) -> bytes:
    """Decompress a raw .gz body (a sitemap.xml.gz), never beyond the body cap."""
    try:
        out = zlib.decompressobj(16 + zlib.MAX_WBITS).decompress(body, MAX_BODY_BYTES + 1)
    except (zlib.error, EOFError, OSError):
        return body
    return out[:MAX_BODY_BYTES]


class NewsFetcher:
    """Implements the worker-core `Fetcher` protocol for feed kind `feed` and `sitemap`."""

    def __init__(self, client: PoliteClient, now: Callable[[], datetime] = _now) -> None:
        self._client = client
        self._now = now

    async def fetch(self, target: FetchTarget) -> FetchResult:
        parse, accept = self._parser(target)
        response = await self._client.get(target, headers={"Accept": accept})
        if response.not_modified:
            return FetchResult(
                not_modified=True,
                etag=response.etag,
                last_modified=response.last_modified,
                http_status=response.status,
            )
        body = response.body
        if body.startswith(_GZIP_MAGIC):
            body = _gunzip(body)
        try:
            parsed = parse(body, target.url)
        except NotAFeed as error:
            raise FetchFailure(
                safe_message(error.failure_class, target.url, response.status, error.detail),
                http_status=response.status,
            ) from None
        return FetchResult(
            items=parsed.items,
            etag=response.etag,
            last_modified=response.last_modified,
            http_status=response.status,
        )

    def _parser(self, target: FetchTarget) -> tuple[Callable[[bytes, str], ParseResult], str]:
        """The parser and Accept header for a feeds.kind: rss and atom, or sitemap."""
        if target.kind in ("rss", "atom"):
            return lambda body, url: feed.parse_feed_bytes(body, url, now=self._now()), FEED_ACCEPT
        if target.kind == "sitemap":
            return (
                lambda body, url: sitemap.parse_sitemap_bytes(body, url, now=self._now()),
                SITEMAP_ACCEPT,
            )
        raise FetchFailure(f"unsupported feed kind: {target.kind}"[:200])


def news_fetcher_factory(settings: WorkerSettings) -> NewsFetcher:
    """For `run_worker(service, news_fetcher_factory)`: a polite, cookie-free fetcher."""
    transport = CookielessTransport(httpx.AsyncHTTPTransport())
    return NewsFetcher(PoliteClient(settings, transport=transport))
