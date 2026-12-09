"""Polite HTTP for fetcher authors (FR-015; constitution VIII)."""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit

import httpx

from .interfaces import FetchTarget
from .settings import WorkerSettings

__all__ = ["MAX_BODY_BYTES", "FetchFailure", "PoliteClient", "PoliteResponse"]

MAX_BODY_BYTES = 5 * 1024 * 1024
MAX_REDIRECTS = 5


class FetchFailure(Exception):
    """An HTTP-level problem a fetcher reports; the pass logs it and backs the target off."""

    def __init__(
        self,
        message: str,
        *,
        http_status: int | None = None,
        retry_after_seconds: float | None = None,
        timed_out: bool = False,
    ) -> None:
        super().__init__(message)
        self.http_status = http_status
        self.retry_after_seconds = retry_after_seconds
        self.timed_out = timed_out


@dataclass(frozen=True)
class PoliteResponse:
    status: int
    body: bytes
    etag: str | None
    last_modified: str | None
    not_modified: bool
    retry_after_seconds: float | None


def parse_retry_after(value: str | None, now: datetime) -> float | None:
    if not value:
        return None
    if value.strip().isdigit():
        return float(value.strip())
    try:
        moment = parsedate_to_datetime(value)
    except (TypeError, ValueError):
        return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return max(0.0, (moment - now).total_seconds())


class PoliteClient:
    def __init__(
        self,
        settings: WorkerSettings,
        transport: httpx.AsyncBaseTransport | None = None,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
        wall: Callable[[], datetime] = lambda: datetime.now(UTC),
    ) -> None:
        self._spacing = settings.min_host_interval_seconds
        self._clock = clock
        self._sleep = sleep
        self._wall = wall
        self._next_allowed: dict[str, float] = {}
        self._client = httpx.AsyncClient(
            headers={"User-Agent": f"{settings.user_agent_name} (+{settings.user_agent_contact})"},
            timeout=settings.fetch_timeout_seconds,
            follow_redirects=True,
            max_redirects=MAX_REDIRECTS,
            transport=transport,
        )

    async def _wait_turn(self, host: str) -> None:
        now = self._clock()
        start = max(now, self._next_allowed.get(host, now))
        self._next_allowed[host] = start + self._spacing
        if start > now:
            await self._sleep(start - now)

    async def get(
        self, target: FetchTarget, *, headers: Mapping[str, str] | None = None
    ) -> PoliteResponse:
        request_headers = dict(headers or {})
        if target.etag:
            request_headers["If-None-Match"] = target.etag
        if target.last_modified:
            request_headers["If-Modified-Since"] = target.last_modified
        await self._wait_turn(urlsplit(target.url).netloc)
        try:
            async with self._client.stream("GET", target.url, headers=request_headers) as response:
                retry_after = parse_retry_after(response.headers.get("Retry-After"), self._wall())
                if response.status_code == 304:
                    return PoliteResponse(
                        304, b"", target.etag, target.last_modified, True, retry_after
                    )
                if response.is_error:
                    raise FetchFailure(
                        f"HTTP {response.status_code}",
                        http_status=response.status_code,
                        retry_after_seconds=retry_after,
                    )
                body = bytearray()
                async for chunk in response.aiter_bytes():
                    body.extend(chunk)
                    if len(body) > MAX_BODY_BYTES:
                        raise FetchFailure("response too large", http_status=response.status_code)
                return PoliteResponse(
                    response.status_code,
                    bytes(body),
                    response.headers.get("ETag"),
                    response.headers.get("Last-Modified"),
                    False,
                    retry_after,
                )
        except httpx.TimeoutException:
            raise FetchFailure("request timed out", timed_out=True) from None
        except httpx.HTTPError as error:
            raise FetchFailure(f"request failed: {type(error).__name__}") from None

    async def aclose(self) -> None:
        await self._client.aclose()
