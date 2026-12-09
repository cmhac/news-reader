"""One ingest run: budgeted passes over the due (or chosen) feeds, then the repair sweep."""

from __future__ import annotations

import asyncio
from dataclasses import replace

from news_reader_worker_core import (
    DbErrorHandler,
    Fetcher,
    PassResult,
    Service,
    Storage,
    WorkerSettings,
    redact,
    run_pass,
)

from .enqueue import Enqueuer
from .report import IngestReport
from .rest import Rest
from .scoped import ScopedStorage, Selection

__all__ = ["DEFAULT_BUDGET_SECONDS", "run_ingest"]

DEFAULT_BUDGET_SECONDS = 420


def _add(report: IngestReport, result: PassResult) -> None:
    report.feeds_claimed += result.claimed
    report.feeds_ok += result.feeds_ok
    report.feeds_not_modified += result.feeds_not_modified
    report.feeds_failed += result.feeds_failed
    report.items_seen += result.summary.items_seen
    report.items_new += result.summary.items_written
    report.skipped_items += result.items_skipped


async def run_ingest(
    settings: WorkerSettings,
    selection: Selection,
    *,
    storage: Storage,
    fetcher: Fetcher,
    rest: Rest,
    budget: float = DEFAULT_BUDGET_SECONDS,
) -> IngestReport:
    """Raises `SelectionError` before anything is fetched; every other failure ends in the report."""
    scoped = ScopedStorage(storage, rest, selection)
    await scoped.resolve()
    enqueuer = Enqueuer(rest, dry_run=selection.dry_run)
    # A dry run must never fire the Claude Code routine.
    quiet = replace(settings, routine_enabled=False) if selection.dry_run else settings
    handler = DbErrorHandler(scoped, quiet)
    report = IngestReport(dry_run=selection.dry_run)
    stop = asyncio.Event()
    timer = asyncio.get_running_loop().call_later(budget, stop.set)
    try:
        while True:
            result = await run_pass(
                Service.news,
                fetcher,
                scoped,
                settings,
                kinds=("feed",),
                handler=handler,
                after_store=enqueuer.after_store,
                stop=stop,
            )
            _add(report, result)
            if result.exit_code:
                report.aborted = result.summary.error_summary or "the pass failed"
                break
            if stop.is_set() or result.claimed < settings.batch_size:
                break
        report.stopped_by_budget = stop.is_set()
        if not report.aborted:
            await enqueuer.repair()
    except Exception as error:  # noqa: BLE001 - recorded, then reported; never raised to the cron job
        report.aborted = redact(f"{type(error).__name__}: {error}", settings.secrets())[:500]
        await handler.handle(Service.news, error)
    finally:
        timer.cancel()
    report.queued_by_hook = enqueuer.queued_by_hook
    report.queued_by_repair = enqueuer.queued_by_repair
    report.failures = scoped.failures
    return report
