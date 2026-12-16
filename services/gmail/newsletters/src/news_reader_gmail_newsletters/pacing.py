"""Keep one reader's Gmail spending under a per-minute quota budget (spec 022, research D2-D4)."""

from __future__ import annotations

import asyncio
import time
from collections import deque
from collections.abc import Awaitable, Callable

__all__ = ["COSTS", "WINDOW_SECONDS", "Pacer", "PacingDeadline"]

# Google's published quota units per request (Gmail quota page, checked Dec 10 and 11, 2026).
COSTS: dict[str, int] = {
    "profile": 1,
    "history": 2,
    "list": 5,
    "message": 60,
    "message_labels": 20,  # format=minimal: labels only (spec 091; quota page, read Dec 16 2026)
    "attachment": 20,
    "labels": 1,
    "label_create": 5,
    "modify": 5,
    "batch_modify": 50,
}
WINDOW_SECONDS = 60.0


class PacingDeadline(Exception):
    """Waiting for quota would end after the run's deadline."""


class Pacer:
    """A rolling 60-second budget of quota units, for one reader in one run."""

    def __init__(
        self,
        budget: int,
        deadline: float,
        *,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self.budget = budget
        self.deadline = deadline
        self._clock = clock
        self._sleep = sleep
        self._window: deque[tuple[float, int]] = deque()
        self._used = 0
        self.units_spent = 0
        self.seconds_waited = 0.0

    def _forget_old(self, now: float) -> None:
        while self._window and self._window[0][0] <= now - WINDOW_SECONDS:
            self._used -= self._window.popleft()[1]

    async def pause(self, seconds: float) -> None:
        """Sleep, unless the sleep would end after the deadline."""
        if self._clock() + seconds > self.deadline:
            raise PacingDeadline(f"a {seconds:.0f}s wait would pass the run deadline")
        await self._sleep(seconds)
        self.seconds_waited += seconds

    async def charge(self, units: int) -> None:
        """Record a request's cost, first waiting until it fits in the budget."""
        self._forget_old(self._clock())
        while self._window and self._used + units > self.budget:
            await self.pause(self._window[0][0] + WINDOW_SECONDS - self._clock())
            self._forget_old(self._clock())
        self._window.append((self._clock(), units))
        self._used += units
        self.units_spent += units
