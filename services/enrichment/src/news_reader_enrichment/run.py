"""One-shot drain: claim a bounded batch in rounds, process it, and stop at the limits."""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, timedelta

from .config import Settings
from .process import Deps, process_entry
from .store import QueueStore
from .types import Done, GiveUp, Retry, RunReport


def _now() -> datetime:
    return datetime.now(UTC)


async def drain(
    settings: Settings,
    store: QueueStore,
    deps: Deps,
    *,
    now: Callable[[], datetime] = _now,
    clock: Callable[[], float] = time.monotonic,
    sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
) -> RunReport:
    """Process due entries until the batch limit, the time budget, or nothing is due soon enough."""
    report = RunReport()
    started = clock()
    lease = timedelta(seconds=settings.lease_seconds)
    interval = timedelta(seconds=settings.min_domain_interval)

    def left() -> float:
        return settings.time_budget - (clock() - started)

    while report.seen < settings.batch_size and left() > 0:
        entries = await store.claim(settings.batch_size - report.seen, lease, now())
        if not entries:
            due = await store.next_due()
            if due is None:
                break
            wait = (due - now()).total_seconds()
            if wait <= 0 or wait >= left():
                break  # nothing we can wait for inside the budget
            await sleep(wait)
            continue
        for position, entry in enumerate(entries):
            if left() <= 0:
                for rest in entries[position:]:
                    await store.release(rest, now())
                break
            await store.delay_siblings(entry.domain, now() + interval, entry.id)
            outcome = await process_entry(entry, deps)
            report.seen += 1
            if isinstance(outcome, Done):
                await store.mark_done(entry, outcome.description, outcome.image_url)
                report.written += int(outcome.wrote)
            elif isinstance(outcome, Retry):
                await store.mark_retry(entry, now() + outcome.delay, outcome.error)
                report.retried += 1
            else:
                assert isinstance(outcome, GiveUp)
                await store.mark_failed(entry, outcome.error)
                report.gave_up += 1
    return report
