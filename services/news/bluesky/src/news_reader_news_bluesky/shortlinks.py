"""Find where a short link leads by asking only the service (spec 018 research R5), and ask an
unknown address once whether it is a short-link service (spec 123 research R1 to R3).

Redirects are read from the `Location` header and never followed automatically. The first
address that is not a short link is returned and never requested. No page is ever read."""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable, Collection
from dataclasses import dataclass
from enum import StrEnum
from urllib.parse import urljoin

import httpx

from .links import host_of, is_shortener, site_of, storable
from .safe_http import PublicOnlyTransport

__all__ = ["MAX_HOPS", "Answer", "Outcome", "Resolver"]

MAX_HOPS = 5
TIMEOUT_SECONDS = 10.0
SPACING_SECONDS = 1.0


class Outcome(StrEnum):
    led = "led"  # it redirected; the answer's address is where to
    page = "page"  # it is an ordinary page, not a short link
    failed = "failed"  # an error, no answer in time, a refused address or a loop


@dataclass(frozen=True)
class Answer:
    outcome: Outcome
    url: str | None = None


_FAILED = Answer(Outcome.failed)


class Resolver:
    def __init__(
        self,
        user_agent: str,
        transport: httpx.AsyncBaseTransport | None = None,
        *,
        spacing: float = SPACING_SECONDS,
        limit: float = TIMEOUT_SECONDS,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self._client = httpx.AsyncClient(
            headers={"User-Agent": user_agent},
            timeout=TIMEOUT_SECONDS,
            follow_redirects=False,
            transport=transport or PublicOnlyTransport(),
        )
        self._spacing = spacing
        self._limit = limit
        self._clock = clock
        self._sleep = sleep
        self._next_allowed: dict[str, float] = {}

    async def _wait_turn(self, host: str) -> None:
        now = self._clock()
        start = max(now, self._next_allowed.get(host, now))
        self._next_allowed[host] = start + self._spacing
        if start > now:
            await self._sleep(start - now)

    async def _request(self, url: str, host: str) -> Answer:
        await self._wait_turn(host)
        try:
            # The client's own timeout covers each wait for data. This one covers the whole
            # request, so an answer sent a byte at a time cannot hold the pass.
            async with (
                asyncio.timeout(self._limit),
                self._client.stream("GET", url) as response,  # the body is never read
            ):
                location = response.headers.get("location")
                redirect = response.is_redirect
                page = response.is_success
        except (httpx.HTTPError, httpx.InvalidURL, TimeoutError):  # also a Location with no link
            return _FAILED
        finally:
            self._client.cookies.clear()  # shorteners set tracking cookies; none is ever sent
        if page:
            return Answer(Outcome.page)
        if not redirect or not location:
            return _FAILED
        try:
            target = urljoin(url, location)
        except ValueError:
            return _FAILED
        return Answer(Outcome.led, target) if storable(target) else _FAILED

    async def _follow(self, url: str, learned: Collection[str], unknown: str | None) -> Answer:
        """Ask known services, and the `unknown` site when one is given, until an address is
        neither. A page from the unknown site means it is not a short-link service."""
        current = url
        left = MAX_HOPS
        while True:
            host = host_of(current)
            if host is None:
                return _FAILED
            known = is_shortener(current, learned)
            if not known and site_of(current) != unknown:
                return Answer(Outcome.led, current)
            if left == 0:
                return _FAILED
            left -= 1
            answer = await self._request(current, host)
            if answer.url is None:
                return _FAILED if known else answer
            current = answer.url

    async def resolve(self, url: str, learned: Collection[str] = ()) -> str | None:
        """The first address off the known services the short link leads to, or None when a
        service fails, gives no redirect, or needs more than five requests."""
        return (await self._follow(url, learned, None)).url

    async def ask(self, url: str, learned: Collection[str] = ()) -> Answer:
        """Where an unknown address leads. Only its own site and known services are asked."""
        return await self._follow(url, learned, site_of(url))

    async def aclose(self) -> None:
        await self._client.aclose()
