"""The batch pass, the loop around it, and the process entry point (FR-001 to FR-003, FR-016)."""

from __future__ import annotations

import argparse
import asyncio
import logging
import signal
import sys
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import NoReturn
from uuid import UUID

from news_reader_contracts.generated.feed_run_schema import FeedRun
from news_reader_contracts.generated.feed_run_status_schema import FeedRunStatus
from news_reader_contracts.generated.item_schema import Item

from .backoff import next_poll_at
from .convert import ConversionError, ItemContext, to_item
from .errors import DbErrorHandler
from .http import FetchFailure
from .interfaces import (
    ErrorHandler,
    Fetcher,
    FetchResult,
    RunLogger,
    RunStatus,
    RunSummary,
    Service,
)
from .postgrest import PostgrestStorage
from .redact import RedactingFilter, redact
from .runs import DbRunLogger
from .settings import SettingsError, WorkerSettings
from .storage import ClaimedTarget, Storage, TargetUpdate

__all__ = ["PassResult", "main", "run_loop", "run_pass", "run_worker"]

log = logging.getLogger("news_reader_worker_core.runner")

AfterStore = Callable[[ClaimedTarget, list[Item]], Awaitable[None]]
FetcherFactory = Callable[[WorkerSettings], Fetcher]


@dataclass
class PassResult:
    status: RunStatus
    summary: RunSummary
    claimed: int = 0
    feeds_ok: int = 0
    feeds_not_modified: int = 0
    feeds_failed: int = 0
    items_skipped: int = 0
    exit_code: int = 0
    errors: list[str] = field(default_factory=list)


@dataclass
class _Outcome:
    status: FeedRunStatus
    seen: int = 0
    new: int = 0
    skipped: int = 0


def _stamp(moment: datetime) -> str:
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


async def run_pass(
    service: Service,
    fetcher: Fetcher,
    storage: Storage,
    settings: WorkerSettings,
    *,
    kinds: Sequence[str] = ("feed",),
    logger: RunLogger | None = None,
    handler: ErrorHandler | None = None,
    after_store: AfterStore | None = None,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
    stop: asyncio.Event | None = None,
) -> PassResult:
    """One claim-fetch-store-log cycle. Returns normally even when it fails (see `exit_code`)."""
    run_logger = logger or DbRunLogger(storage)
    errors = handler or DbErrorHandler(storage, settings, now=now)
    secrets = settings.secrets()
    result = PassResult(
        RunStatus.running, RunSummary(items_seen=0, items_written=0, error_summary=None)
    )

    async def attempt(claimed: ClaimedTarget, run_id: UUID, gate: asyncio.Semaphore) -> None:
        async with gate:
            if stop is not None and stop.is_set():
                return
            started = now()
            outcome = _Outcome(FeedRunStatus.error)
            failures = claimed.consecutive_failures + 1
            retry_after: float | None = None
            http_status: int | None = None
            message: str | None = None
            fetched: FetchResult | None = None
            items: list[Item] = []
            try:
                fetched = await fetcher.fetch(claimed.target)
                http_status = fetched.http_status
                items, outcome.skipped = _convert(fetched, claimed, now())
                outcome.seen = len(fetched.items)
                if fetched.not_modified:
                    outcome.status = FeedRunStatus.not_modified
                else:
                    # Success (and the saved etag and last-modified) only once the items are stored;
                    # if the insert raises, the old validators stay so the next poll fetches again.
                    outcome.new = await storage.insert_items(items) if items else 0
                    outcome.status = FeedRunStatus.success
                failures = 0
                if outcome.skipped and outcome.status is FeedRunStatus.success:
                    message = f"{outcome.skipped} invalid items skipped"
            except FetchFailure as failure:
                http_status, retry_after = failure.http_status, failure.retry_after_seconds
                message = str(failure)
                if failure.timed_out:
                    outcome.status = FeedRunStatus.timeout
            except Exception as error:  # noqa: BLE001 - one target must never stop the pass
                message = f"{type(error).__name__}: {error}"
                await errors.handle(service, error)
            finished = now()
            try:
                await _record(
                    claimed,
                    run_id,
                    fetched,
                    outcome,
                    failures,
                    retry_after,
                    http_status,
                    message,
                    started,
                    finished,
                )
                if after_store is not None and outcome.new:
                    await after_store(claimed, items)
            except Exception as error:  # noqa: BLE001 - recording one target must not stop the pass
                outcome.status = FeedRunStatus.error
                await errors.handle(service, error)
            _count(result, outcome)

    async def _record(
        claimed: ClaimedTarget,
        run_id: UUID,
        fetched: FetchResult | None,
        outcome: _Outcome,
        failures: int,
        retry_after: float | None,
        http_status: int | None,
        message: str | None,
        started: datetime,
        finished: datetime,
    ) -> None:
        ok = outcome.status in (FeedRunStatus.success, FeedRunStatus.not_modified)
        await storage.update_target(
            claimed,
            TargetUpdate(
                next_poll_at=next_poll_at(
                    finished, claimed.interval_seconds, failures, retry_after
                ),
                consecutive_failures=failures,
                etag=fetched.etag if fetched else None,
                last_modified=fetched.last_modified if fetched else None,
                save_validators=outcome.status is FeedRunStatus.success,
                last_success_at=finished if ok else None,
                last_item_at=finished if outcome.new else None,
            ),
        )
        if claimed.table == "feeds":
            await run_logger.log_feed_run(
                run_id,
                FeedRun(
                    feed_id=claimed.target.id,
                    started_at=_stamp(started),
                    finished_at=_stamp(finished),
                    status=outcome.status,
                    http_status=http_status,
                    item_count=outcome.seen,
                    new_item_count=outcome.new,
                    latency_ms=max(0, int((finished - started).total_seconds() * 1000)),
                    error_message=redact(message, secrets)[:2000] if message else None,
                ),
            )

    def _convert(
        fetched: FetchResult, claimed: ClaimedTarget, moment: datetime
    ) -> tuple[list[Item], int]:
        context = ItemContext(
            now=moment,
            source_id=claimed.source_id,
            feed_id=claimed.target.id if claimed.table == "feeds" else None,
        )
        items: list[Item] = []
        skipped = 0
        for raw in fetched.items:
            try:
                items.append(to_item(raw, context))
            except ConversionError:
                skipped += 1
        return items, skipped

    run_id: UUID | None = None
    try:
        run_id = await run_logger.start_run(service, settings.instance)
        gate = asyncio.Semaphore(settings.concurrency)
        targets: list[ClaimedTarget] = []
        for kind in kinds:
            targets.extend(await storage.claim(kind, settings.batch_size, settings.lease_seconds))
        result.claimed = len(targets)
        await asyncio.gather(*(attempt(target, run_id, gate) for target in targets))
        result.status = RunStatus.success
    except Exception as error:  # noqa: BLE001 - whole-pass failures end in a closed, failed run
        result.status, result.exit_code = RunStatus.error, 1
        result.summary.error_summary = redact(f"{type(error).__name__}: {error}", secrets)[:2000]
        await errors.handle(service, error)
    if run_id is not None:
        try:
            await run_logger.finish_run(run_id, result.status, result.summary)
        except Exception as error:  # noqa: BLE001 - the run could not be closed; report it
            result.exit_code = 1
            await errors.handle(service, error)
    return result


def _count(result: PassResult, outcome: _Outcome) -> None:
    result.summary.items_seen += outcome.seen
    result.summary.items_written += outcome.new
    result.items_skipped += outcome.skipped
    if outcome.status is FeedRunStatus.success:
        result.feeds_ok += 1
    elif outcome.status is FeedRunStatus.not_modified:
        result.feeds_not_modified += 1
    else:
        result.feeds_failed += 1


async def run_loop(
    service: Service,
    fetcher: Fetcher,
    storage: Storage,
    settings: WorkerSettings,
    stop: asyncio.Event,
    *,
    kinds: Sequence[str] = ("feed",),
    logger: RunLogger | None = None,
    handler: ErrorHandler | None = None,
    after_store: AfterStore | None = None,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
) -> int:
    """Repeat the pass until `stop` is set. Returns the exit code of the last pass."""
    code = 0
    while not stop.is_set():
        result = await run_pass(
            service,
            fetcher,
            storage,
            settings,
            kinds=kinds,
            logger=logger,
            handler=handler,
            after_store=after_store,
            now=now,
            stop=stop,
        )
        code = result.exit_code
        if result.claimed >= settings.batch_size or stop.is_set():
            continue
        try:
            await asyncio.wait_for(stop.wait(), settings.loop_interval_seconds)
        except TimeoutError:
            pass
    return code


async def _amain(
    service: Service,
    factory: FetcherFactory,
    settings: WorkerSettings,
    storage: Storage,
    loop: bool,
) -> int:
    fetcher = factory(settings)
    stop = asyncio.Event()
    running = asyncio.get_running_loop()
    for number in (signal.SIGTERM, signal.SIGINT):
        running.add_signal_handler(number, stop.set)
    try:
        if loop:
            return await run_loop(service, fetcher, storage, settings, stop)
        return (await run_pass(service, fetcher, storage, settings, stop=stop)).exit_code
    finally:
        await storage.close()


def run_worker(
    service: Service,
    fetcher_factory: FetcherFactory,
    argv: Sequence[str] | None = None,
    env: dict[str, str] | None = None,
    storage_factory: Callable[[WorkerSettings], Storage] = PostgrestStorage,
) -> int:
    """Exit codes: 0 pass completed, 1 pass aborted, 2 invalid configuration."""
    parser = argparse.ArgumentParser(description=f"{service.value} worker")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--once", action="store_true", help="one pass, then exit (default)")
    mode.add_argument("--loop", action="store_true", help="repeat the pass until terminated")
    args = parser.parse_args(argv)
    try:
        settings = WorkerSettings.from_env(env)
    except SettingsError as error:
        print(str(error), file=sys.stderr)
        return 2
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    for handler in logging.getLogger().handlers:
        handler.addFilter(RedactingFilter(settings.secrets()))
    return asyncio.run(
        _amain(service, fetcher_factory, settings, storage_factory(settings), args.loop)
    )


def main(service: Service, fetcher_factory: FetcherFactory) -> NoReturn:
    """Process entry point for a worker module: `main(Service.news, make_fetcher)`."""
    sys.exit(run_worker(service, fetcher_factory))
