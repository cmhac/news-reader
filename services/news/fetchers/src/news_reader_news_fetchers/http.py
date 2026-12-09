"""The one polite HTTP client every fetcher uses.

Plain identifiable user agent, no cookies or credentials, conditional requests, bounded retries
that honour Retry-After, per-host spacing and in-flight limits, size cap, and gzip within the cap.
"""

from __future__ import annotations

import asyncio
import random
import time
import zlib
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from http.cookiejar import DefaultCookiePolicy
from types import TracebackType
from typing import Self
from urllib.parse import urljoin, urlsplit

import httpx

from .errors import FailureClass, FetchFailure, host_of, safe_message
from .policy import FetchPolicy

_REDIRECTS = {301, 302, 303, 307, 308}
_RETRY_STATUSES = {429, 502, 503, 504}
_ACCEPT = (
    "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1"
)

Clock = Callable[[], float]
Sleep = Callable[[float], Awaitable[None]]


@dataclass(frozen=True)
class HttpResult:
    status: int
    body: bytes
    content_type: str | None
    etag: str | None
    last_modified: str | None
    final_url: str
    redirected: bool = False
    not_modified: bool = False
    truncated: bool = False


def _gunzip(body: bytes, cap: int) -> tuple[bytes, bool]:
    """Decompress a raw .gz body, never producing more than `cap` bytes. Returns (data, truncated)."""
    inflater = zlib.decompressobj(wbits=31)
    try:
        data = inflater.decompress(body, cap)
    except zlib.error:
        return body, False
    return data, bool(inflater.unconsumed_tail) or not inflater.eof


class _Host:
    def __init__(self, limit: int) -> None:
        self.slots = asyncio.Semaphore(limit)
        self.lock = asyncio.Lock()
        self.next_start = 0.0


def _retry_after(value: str | None) -> float | None:
    if value is None:
        return None
    text = value.strip()
    if text.isdigit():
        return float(text)
    try:
        moment = parsedate_to_datetime(text)
    except (TypeError, ValueError):
        return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return max(0.0, (moment - datetime.now(UTC)).total_seconds())


def _classify(status: int) -> FailureClass:
    if status == 429:
        return FailureClass.RATE_LIMITED
    if status >= 500:
        return FailureClass.SERVER_ERROR
    if status in (404, 410):
        return FailureClass.NOT_FOUND
    return FailureClass.BLOCKED


class PoliteClient:
    def __init__(
        self,
        policy: FetchPolicy | None = None,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
        clock: Clock = time.monotonic,
        sleep: Sleep = asyncio.sleep,
        rand: Callable[[], float] = random.random,
    ) -> None:
        self.policy = policy or FetchPolicy()
        self._transport = transport
        self._clock = clock
        self.clock: Clock = clock
        self._sleep = sleep
        self._rand = rand
        self._hosts: dict[str, _Host] = {}
        self._http: httpx.AsyncClient | None = None

    async def __aenter__(self) -> Self:
        p = self.policy
        self._http = httpx.AsyncClient(
            transport=self._transport,
            follow_redirects=False,
            timeout=httpx.Timeout(p.total_timeout_s, connect=p.connect_timeout_s),
            headers={"User-Agent": p.user_agent, "Accept": _ACCEPT, "Accept-Encoding": "gzip"},
        )
        self._http.cookies.jar.set_policy(DefaultCookiePolicy(allowed_domains=[]))
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: TracebackType | None,
    ) -> None:
        assert self._http is not None
        await self._http.aclose()
        self._http = None

    def _host(self, url: str) -> _Host:
        key = host_of(url)
        if key not in self._hosts:
            self._hosts[key] = _Host(self.policy.per_host_limit)
        return self._hosts[key]

    async def _read(self, url: str, headers: dict[str, str]) -> tuple[httpx.Response, bytes, bool]:
        assert self._http is not None
        cap = self.policy.max_body_bytes
        async with self._http.stream("GET", url, headers=headers) as response:
            if response.status_code in _REDIRECTS or response.status_code == 304:
                return response, b"", False
            chunks: list[bytes] = []
            size = 0
            truncated = False
            async for chunk in response.aiter_bytes():
                chunks.append(chunk)
                size += len(chunk)
                if size >= cap:
                    truncated = True
                    break
            return response, b"".join(chunks)[:cap] if truncated else b"".join(chunks), truncated

    async def _once(self, url: str, headers: dict[str, str]) -> tuple[httpx.Response, bytes, bool]:
        host = self._host(url)
        async with host.slots:
            async with host.lock:
                now = self._clock()
                start = max(now, host.next_start)
                host.next_start = start + self.policy.per_host_spacing_s
            if start > now:
                await self._sleep(start - now)
            try:
                return await asyncio.wait_for(self._read(url, headers), self.policy.total_timeout_s)
            except (httpx.TimeoutException, TimeoutError):
                raise FetchFailure(
                    FailureClass.TIMEOUT, safe_message(FailureClass.TIMEOUT, url), final_url=url
                ) from None
            except httpx.TransportError as error:
                raise FetchFailure(
                    FailureClass.CONNECTION,
                    safe_message(FailureClass.CONNECTION, url, detail=str(error)),
                    final_url=url,
                ) from None

    async def _backoff(self, url: str, attempt: int, wait: float | None) -> None:
        delays = self.policy.retry_delays_s
        base = delays[min(attempt, len(delays) - 1)]
        delay = max(base * (1 + 0.25 * self._rand()), wait or 0.0)
        host = self._host(url)
        async with host.lock:
            host.next_start = max(host.next_start, self._clock() + delay)
        await self._sleep(delay)

    async def _fetch_hop(
        self, url: str, headers: dict[str, str]
    ) -> tuple[httpx.Response, bytes, bool]:
        p = self.policy
        for attempt in range(p.max_retries + 1):
            last = attempt == p.max_retries
            try:
                response, body, truncated = await self._once(url, headers)
            except FetchFailure as failure:
                if last or failure.failure_class is FailureClass.TIMEOUT:
                    raise
                await self._backoff(url, attempt, None)
                continue
            status = response.status_code
            if status not in _RETRY_STATUSES:
                return response, body, truncated
            wait = _retry_after(response.headers.get("Retry-After"))
            if wait is not None and wait > p.retry_after_ceiling_s:
                raise FetchFailure(
                    FailureClass.RATE_LIMITED,
                    safe_message(FailureClass.RATE_LIMITED, url, status, "Retry-After too long"),
                    status,
                    url,
                )
            if last:
                raise FetchFailure(
                    _classify(status), safe_message(_classify(status), url, status), status, url
                )
            await self._backoff(url, attempt, wait)
        raise AssertionError("unreachable")  # pragma: no cover

    async def get(
        self, url: str, etag: str | None = None, last_modified: str | None = None
    ) -> HttpResult:
        if self._http is None:
            raise RuntimeError("PoliteClient must be used as an async context manager")
        headers: dict[str, str] = {}
        if etag:
            headers["If-None-Match"] = etag
        if last_modified:
            headers["If-Modified-Since"] = last_modified
        current = url
        for _ in range(self.policy.max_redirects + 1):
            response, body, truncated = await self._fetch_hop(current, headers)
            status = response.status_code
            if status in _REDIRECTS:
                location = response.headers.get("Location")
                target = urljoin(current, location) if location else ""
                if urlsplit(target).scheme not in ("http", "https"):
                    raise FetchFailure(
                        FailureClass.CONNECTION,
                        safe_message(FailureClass.CONNECTION, current, status, "bad redirect"),
                        status,
                        current,
                    )
                current = target
                continue
            if status == 304:
                return HttpResult(
                    status,
                    b"",
                    None,
                    etag,
                    last_modified,
                    current,
                    current != url,
                    not_modified=True,
                )
            if status >= 400:
                raise FetchFailure(
                    _classify(status),
                    safe_message(_classify(status), current, status),
                    status,
                    current,
                )
            if body[:2] == b"\x1f\x8b":
                body, cut = _gunzip(body, self.policy.max_body_bytes)
                truncated = truncated or cut
            return HttpResult(
                status=status,
                body=body,
                content_type=response.headers.get("Content-Type"),
                etag=response.headers.get("ETag"),
                last_modified=response.headers.get("Last-Modified"),
                final_url=current,
                redirected=current != url,
                truncated=truncated,
            )
        raise FetchFailure(
            FailureClass.CONNECTION,
            safe_message(FailureClass.CONNECTION, url, detail="too many redirects"),
            None,
            current,
        )
