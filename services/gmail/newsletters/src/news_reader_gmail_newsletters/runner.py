"""One pass over every connected reader (research D5, D11)."""

from __future__ import annotations

import logging
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime

from news_reader_worker_core import (
    DbErrorHandler,
    DbRunLogger,
    RunStatus,
    RunSummary,
    Service,
    redact,
)

from .classifier import Classifier, load_classifier
from .featuring import Measurer
from .gmail import GoogleAccess, GoogleUnavailable, GrantRevoked
from .gmail_sync import SyncStats, clear_inbox, push_changes
from .measure import RemoteMeasurer, user_agent
from .pacing import PacingDeadline
from .settings import GmailSettings
from .store import Account, GmailStore
from .sync import MailClient, ReaderStats, sync_reader

__all__ = ["PassResult", "ReaderOutcome", "run_pass"]

log = logging.getLogger("news_reader_gmail_newsletters.runner")

GmailFactory = Callable[[str], MailClient]


@dataclass
class ReaderOutcome:
    reader: str  # short id, never an address
    status: str  # ok, revoked, skipped_marked, google_unavailable, out_of_time, error
    stats: ReaderStats = field(default_factory=ReaderStats)
    units: int = 0  # Gmail quota units spent (spec 022)
    waited: float = 0.0  # seconds waited for quota
    detail: str | None = None  # why the reader stopped, for the log (spec 019)
    sync: SyncStats = field(default_factory=SyncStats)  # Gmail label and read changes (spec 040)
    sync_enabled: bool = False


@dataclass
class PassResult:
    status: RunStatus
    summary: RunSummary
    outcomes: list[ReaderOutcome] = field(default_factory=list)
    exit_code: int = 0


async def _one_reader(
    account: Account,
    storage: GmailStore,
    settings: GmailSettings,
    google: GoogleAccess,
    gmail_factory: GmailFactory,
    handler: DbErrorHandler,
    now: Callable[[], datetime],
    out_of_time: Callable[[], bool],
    secrets: list[str],
    measurer: Measurer,
    classifier: Classifier | None = None,
) -> ReaderOutcome:
    outcome = ReaderOutcome(account.owner_id[:8], "ok", sync_enabled=account.sync_enabled)
    if account.needs_reconnect_since is not None:
        outcome.status = "skipped_marked"
        return outcome
    client: MailClient | None = None
    try:
        if not await storage.account_exists(account.owner_id):
            outcome.status = "skipped_marked"
            return outcome
        token = await google.access_token(account.owner_id)
        client = gmail_factory(token)
        await sync_reader(
            account,
            client,
            storage,
            settings,
            now=now,
            out_of_time=out_of_time,
            stats=outcome.stats,
            measurer=measurer,
            classifier=classifier,
        )
        if account.sync_enabled:
            await _push(account, client, storage, outcome, out_of_time, secrets)
    except GrantRevoked:
        outcome.status = "revoked"
        await storage.mark_needs_reconnect(account.owner_id, now())
    except PacingDeadline:
        outcome.status = "out_of_time"
    except GoogleUnavailable as error:
        outcome.status = "google_unavailable"
        outcome.detail = redact(str(error), secrets)[:500]
    except Exception as error:  # noqa: BLE001 - one reader must never stop the pass
        outcome.status = "error"
        outcome.detail = redact(f"{type(error).__name__}: {error}", secrets)[:500]
        await handler.handle(Service.gmail, error)
    finally:
        if client is not None:
            outcome.units, outcome.waited = client.units_spent, client.seconds_waited
            await client.close()
    return outcome


async def _push(
    account: Account,
    client: MailClient,
    storage: GmailStore,
    outcome: ReaderOutcome,
    out_of_time: Callable[[], bool],
    secrets: list[str],
) -> None:
    """Gmail changes in their own error boundary: a failure here never fails the ingest (FR-015);
    the rows stay queued for the next run."""
    try:
        await clear_inbox(account, client, storage)
    except PacingDeadline:
        outcome.sync.stopped = "out of time"
        return
    except Exception as error:  # noqa: BLE001 - tried again next run; the queued changes still go
        log.info(
            "reader %s inbox clear-out stopped: %s",
            outcome.reader,
            redact(f"{type(error).__name__}: {error}", secrets)[:500],
        )
    try:
        await push_changes(account, client, storage, outcome.sync, out_of_time=out_of_time)
    except PacingDeadline:
        outcome.sync.stopped = "out of time"
    except Exception as error:  # noqa: BLE001 - ingest already finished; keep it a success
        outcome.sync.stopped = redact(f"{type(error).__name__}: {error}", secrets)[:500]


async def run_pass(
    settings: GmailSettings,
    storage: GmailStore,
    google: GoogleAccess,
    gmail_factory: GmailFactory,
    *,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
    monotonic: Callable[[], float] = time.monotonic,
    measurer: Measurer | None = None,
) -> PassResult:
    worker = settings.worker
    logger = DbRunLogger(storage)
    handler = DbErrorHandler(storage, worker, now=now)
    secrets = worker.secrets()
    summary = RunSummary(items_seen=0, items_written=0, error_summary=None)
    result = PassResult(RunStatus.running, summary)
    run_id = None
    started = monotonic()

    def out_of_time() -> bool:
        return monotonic() - started >= settings.run_deadline_seconds

    owned = RemoteMeasurer(user_agent(settings)) if measurer is None else None
    pictures: Measurer = owned if owned is not None else measurer  # type: ignore[assignment]
    try:
        run_id = await logger.start_run(Service.gmail, worker.instance)
        classifier = await load_classifier(storage)
        for account in await storage.list_accounts():
            if out_of_time():
                break
            outcome = await _one_reader(
                account,
                storage,
                settings,
                google,
                gmail_factory,
                handler,
                now,
                out_of_time,
                secrets,
                pictures,
                classifier,
            )
            result.outcomes.append(outcome)
            summary.items_seen += outcome.stats.seen
            summary.items_written += outcome.stats.stored
        result.status = RunStatus.success
    except Exception as error:  # noqa: BLE001 - a whole-pass failure ends in a closed, failed run
        result.status, result.exit_code = RunStatus.error, 1
        summary.error_summary = redact(f"{type(error).__name__}", secrets)
        await handler.handle(Service.gmail, error)
    finally:
        if owned is not None:
            await owned.close()
    lines = [f"reader {o.reader}: {o.status}" for o in result.outcomes if o.status != "ok"]
    if lines:
        text = "; ".join(lines)[:2000]
        summary.error_summary = (
            f"{summary.error_summary}; {text}"[:2000] if summary.error_summary else text
        )
    for outcome in result.outcomes:
        log.info(
            "reader %s: %s seen=%d stored=%d pending=%d skipped=%d skipped_errors=%d"
            " featured=%d/%d previews=%d scored=%d suggested=%d dropped=%d fallbacks=%d"
            " units=%d waited=%ds",
            outcome.reader,
            outcome.status,
            outcome.stats.seen,
            outcome.stats.stored,
            outcome.stats.pending_senders,
            outcome.stats.skipped,
            outcome.stats.skipped_errors,
            outcome.stats.featured,
            outcome.stats.featured_checked,
            outcome.stats.previews_redone,
            outcome.stats.scored,
            outcome.stats.suggested,
            outcome.stats.dropped,
            outcome.stats.fallbacks,
            outcome.units,
            round(outcome.waited),
        )
        if outcome.sync_enabled:
            log.info(
                "reader %s gmail: labelled=%d marked_read=%d marked_unread=%d moved=%d dropped=%d "
                "failed=%d",
                outcome.reader,
                outcome.sync.labelled,
                outcome.sync.read,
                outcome.sync.unread,
                outcome.sync.moved,
                outcome.sync.dropped,
                outcome.sync.failed,
            )
        if outcome.detail:
            log.info("reader %s stopped: %s", outcome.reader, outcome.detail)
        if outcome.sync.stopped:
            log.info("reader %s gmail changes stopped: %s", outcome.reader, outcome.sync.stopped)
    if run_id is not None:
        try:
            await logger.finish_run(run_id, result.status, summary)
        except Exception as error:  # noqa: BLE001 - the run could not be closed; report it
            result.exit_code = 1
            await handler.handle(Service.gmail, error)
    return result
