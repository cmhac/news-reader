"""The two adapters. Both implement the worker-core Fetcher protocol and a richer per-feed outcome."""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, datetime

from news_reader_worker_core import FetchResult, FetchTarget

from . import feed, sitemap
from .errors import FailureClass, FetchFailure, safe_message
from .http import HttpResult, PoliteClient
from .outcome import FeedOutcome, FeedToFetch, OutcomeStatus
from .parsed import ParseResult
from .xmlsafe import NotAFeed


def _now() -> datetime:
    return datetime.now(UTC)


class _Adapter:
    def __init__(self, client: PoliteClient, now: Callable[[], datetime] = _now) -> None:
        self._client = client
        self._now = now

    def _parse(self, body: bytes, url: str, content_type: str | None) -> ParseResult:
        raise NotImplementedError  # pragma: no cover

    async def _read(self, feed_to_fetch: FeedToFetch) -> tuple[HttpResult, ParseResult | None]:
        http = await self._client.get(
            feed_to_fetch.url, feed_to_fetch.etag, feed_to_fetch.last_modified
        )
        if http.not_modified:
            return http, None
        try:
            return http, self._parse(http.body, http.final_url, http.content_type)
        except NotAFeed as error:
            raise FetchFailure(
                error.failure_class,
                safe_message(error.failure_class, http.final_url, http.status, error.detail),
                http.status,
                http.final_url,
            ) from None

    async def fetch(self, target: FetchTarget) -> FetchResult:
        """The worker-core protocol. Failures raise FetchFailure with a safe message."""
        http, parsed = await self._read(FeedToFetch.from_target(target))
        return FetchResult(
            items=parsed.items if parsed else [],
            not_modified=http.not_modified,
            etag=http.etag,
            last_modified=http.last_modified,
            http_status=http.status,
        )

    async def fetch_detailed(self, feed_to_fetch: FeedToFetch) -> FeedOutcome:
        """Never raises: every failure becomes a classified outcome."""
        started = self._client.clock()
        status: int | None = None
        try:
            http, parsed = await self._read(feed_to_fetch)
        except FetchFailure as failure:
            return self._failed(
                feed_to_fetch,
                started,
                failure.failure_class,
                failure.message,
                failure.http_status,
                failure.final_url,
            )
        except Exception as error:  # noqa: BLE001 - a bug in a parser must not take the pass down
            message = safe_message(
                FailureClass.PARSE_ERROR,
                feed_to_fetch.url,
                status,
                f"unexpected {type(error).__name__}",
            )
            return self._failed(
                feed_to_fetch, started, FailureClass.PARSE_ERROR, message, status, None
            )
        latency = round((self._client.clock() - started) * 1000)
        final = http.final_url if http.redirected else None
        if parsed is None:
            return FeedOutcome(
                feed_id=feed_to_fetch.id,
                status=OutcomeStatus.NOT_MODIFIED,
                etag=http.etag,
                last_modified=http.last_modified,
                http_status=http.status,
                latency_ms=latency,
                final_url=final,
            )
        return FeedOutcome(
            feed_id=feed_to_fetch.id,
            status=OutcomeStatus.SUCCESS,
            items=parsed.items,
            etag=http.etag,
            last_modified=http.last_modified,
            http_status=http.status,
            latency_ms=latency,
            final_url=final,
            partial=parsed.partial or http.truncated,
            skipped_entries=parsed.skipped,
        )

    def _failed(
        self,
        feed_to_fetch: FeedToFetch,
        started: float,
        failure_class: FailureClass,
        message: str,
        http_status: int | None,
        final_url: str | None,
    ) -> FeedOutcome:
        return FeedOutcome(
            feed_id=feed_to_fetch.id,
            status=OutcomeStatus.FAILED,
            http_status=http_status,
            latency_ms=round((self._client.clock() - started) * 1000),
            final_url=final_url if final_url and final_url != feed_to_fetch.url else None,
            failure_class=failure_class,
            message=message,
        )


class FeedFetcher(_Adapter):
    """RSS and Atom feeds."""

    def _parse(self, body: bytes, url: str, content_type: str | None) -> ParseResult:
        return feed.parse_feed_bytes(body, url, content_type, self._now())


class SitemapFetcher(_Adapter):
    """Google News sitemaps."""

    def _parse(self, body: bytes, url: str, content_type: str | None) -> ParseResult:
        return sitemap.parse_sitemap_bytes(body, url, content_type, self._now())
