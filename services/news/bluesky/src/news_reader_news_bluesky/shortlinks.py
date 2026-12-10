"""Find where a short link leads by asking only the shortener (research R5).

Redirects are read from the `Location` header and never followed automatically. The first
address that is not a known shortener is returned and never requested."""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable
from urllib.parse import urljoin

import httpx

from .links import host_of, is_shortener

__all__ = ["MAX_HOPS", "Resolver"]

MAX_HOPS = 5
TIMEOUT_SECONDS = 10.0
SPACING_SECONDS = 1.0


class Resolver:
    def __init__(
        self,
        user_agent: str,
        transport: httpx.AsyncBaseTransport | None = None,
        *,
        spacing: float = SPACING_SECONDS,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self._client = httpx.AsyncClient(
            headers={"User-Agent": user_agent},
            timeout=TIMEOUT_SECONDS,
            follow_redirects=False,
            transport=transport,
        )
        self._spacing = spacing
        self._clock = clock
        self._sleep = sleep
        self._next_allowed: dict[str, float] = {}

    async def _wait_turn(self, host: str) -> None:
        now = self._clock()
        start = max(now, self._next_allowed.get(host, now))
        self._next_allowed[host] = start + self._spacing
        if start > now:
            await self._sleep(start - now)

    async def _location(self, url: str, host: str) -> str | None:
        await self._wait_turn(host)
        try:
            async with self._client.stream("GET", url) as response:  # the body is never read
                location = response.headers.get("location")
                redirect = response.is_redirect
        except (httpx.HTTPError, httpx.InvalidURL):  # also a Location that is not a link
            return None
        finally:
            self._client.cookies.clear()  # shorteners set tracking cookies; none is ever sent
        return urljoin(url, location) if redirect and location else None

    async def resolve(self, url: str) -> str | None:
        """The first non-shortener address the short link leads to, or None when the shortener
        fails, gives no redirect, or needs more than five requests."""
        current = url
        for _ in range(MAX_HOPS):
            host = host_of(current)
            if host is None:
                return None
            if not is_shortener(current):
                return current
            target = await self._location(current, host)
            if target is None:
                return None
            current = target
        return current if host_of(current) and not is_shortener(current) else None

    async def aclose(self) -> None:
        await self._client.aclose()
