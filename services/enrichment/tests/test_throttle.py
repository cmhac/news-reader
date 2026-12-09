from __future__ import annotations

import asyncio

from news_reader_enrichment.throttle import DomainThrottle


class Clock:
    def __init__(self) -> None:
        self.now = 100.0
        self.slept: list[float] = []

    def __call__(self) -> float:
        return self.now

    async def sleep(self, seconds: float) -> None:
        self.slept.append(seconds)
        self.now += seconds


def test_spaces_same_domain_not_others() -> None:
    clock = Clock()
    throttle = DomainThrottle(5.0, clock, clock.sleep)

    async def go() -> None:
        await throttle.wait("a.com")
        assert throttle.ready_in("a.com") == 5.0
        assert throttle.ready_in("b.com") == 0.0
        await throttle.wait("b.com")
        await throttle.wait("a.com")

    asyncio.run(go())
    assert clock.slept == [5.0]


def test_no_sleep_when_interval_already_passed() -> None:
    clock = Clock()
    throttle = DomainThrottle(5.0, clock, clock.sleep)

    async def go() -> None:
        await throttle.wait("a.com")
        clock.now += 6
        await throttle.wait("a.com")

    asyncio.run(go())
    assert clock.slept == []


def test_default_clock_and_sleep_are_usable() -> None:
    throttle = DomainThrottle(0.0)
    asyncio.run(throttle.wait("a.com"))
    assert throttle.ready_in("a.com") == 0.0
