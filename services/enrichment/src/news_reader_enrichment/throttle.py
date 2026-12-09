"""Minimum spacing between requests to the same domain, with an injectable clock."""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable


class DomainThrottle:
    def __init__(
        self,
        interval: float,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self._interval = interval
        self._clock = clock
        self._sleep = sleep
        self._next_ok: dict[str, float] = {}

    def ready_in(self, domain: str) -> float:
        """Seconds until a request to `domain` is allowed (0 when allowed now)."""
        return max(self._next_ok.get(domain, 0.0) - self._clock(), 0.0)

    async def wait(self, domain: str) -> None:
        """Wait until allowed, then reserve the slot for this request."""
        delay = self.ready_in(domain)
        if delay > 0:
            await self._sleep(delay)
        self._next_ok[domain] = self._clock() + self._interval
