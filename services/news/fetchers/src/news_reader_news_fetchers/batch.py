"""One-shot pass over every active feed: bounded concurrency, a time budget, one outcome per feed."""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import replace
from datetime import UTC, datetime

import httpx

from .errors import FailureClass
from .fetchers import FeedFetcher, SitemapFetcher
from .http import PoliteClient
from .outcome import BatchResult, FeedOutcome, FeedToFetch, OutcomeStatus
from .policy import FetchPolicy


def _skipped(feed: FeedToFetch, message: str) -> FeedOutcome:
    return FeedOutcome(feed_id=feed.id, status=OutcomeStatus.SKIPPED, message=message)


async def run_batch(
    feeds: Sequence[FeedToFetch],
    *,
    policy: FetchPolicy | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
    clock: Callable[[], float] = time.monotonic,
    sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
) -> BatchResult:
    """Fetch every feed once. Never raises for a per-feed failure; returns outcomes in input order.

    The time budget gates the start of each feed; a request already running is bounded by the
    per-request timeout. On cancellation the feeds not finished come back as skipped.
    """
    config = policy or FetchPolicy.from_env()
    started = clock()
    slots = asyncio.Semaphore(config.max_concurrency)
    unique: dict[tuple[str, str], FeedToFetch] = {}
    for feed in feeds:
        unique.setdefault((feed.url, feed.kind), feed)

    async with PoliteClient(config, transport=transport, clock=clock, sleep=sleep) as client:
        adapters = {
            "rss": FeedFetcher(client, now),
            "atom": FeedFetcher(client, now),
            "sitemap": SitemapFetcher(client, now),
        }

        async def one(feed: FeedToFetch) -> FeedOutcome:
            async with slots:
                if clock() - started >= config.batch_budget_s:
                    return _skipped(feed, "time budget reached before this feed started")
                adapter = adapters.get(feed.kind)
                if adapter is None:
                    return FeedOutcome(
                        feed_id=feed.id,
                        status=OutcomeStatus.FAILED,
                        failure_class=FailureClass.NOT_A_FEED,
                        message=f"{feed.kind} feeds are not supported by the news fetchers",
                    )
                return await adapter.fetch_detailed(feed)

        tasks = {key: asyncio.ensure_future(one(feed)) for key, feed in unique.items()}
        try:
            await asyncio.gather(*tasks.values())
        except asyncio.CancelledError:
            for task in tasks.values():
                task.cancel()
            await asyncio.gather(*tasks.values(), return_exceptions=True)

    results: dict[tuple[str, str], FeedOutcome] = {}
    for key, task in tasks.items():
        if task.done() and not task.cancelled() and task.exception() is None:
            results[key] = task.result()
        else:
            results[key] = _skipped(unique[key], "cancelled before this feed finished")
    outcomes = [replace(results[(f.url, f.kind)], feed_id=f.id) for f in feeds]
    return BatchResult(outcomes=outcomes, elapsed_ms=round((clock() - started) * 1000))
