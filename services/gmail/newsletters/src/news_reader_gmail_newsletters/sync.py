"""One reader's sync: first run, history, expiry recovery, approved-sender backfill (research D2, D4, D10)."""

from __future__ import annotations

import logging
import re
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Protocol

from news_reader_contracts.generated.item_schema import Item
from news_reader_worker_core import ConversionError, ItemContext, to_item
from pydantic import ValidationError

from .build import body_html, build_raw
from .detect import detect
from .featuring import Measurer, catch_up, feature_letter
from .gmail import GmailRequestError, HistoryChanges, HistoryExpired
from .gmail_sync import LabelMail
from .imagesize import image_size
from .message import MessageParseError, ParsedMessage, parse_message
from .pacing import PacingDeadline
from .previewing import catch_up_previews
from .settings import GmailSettings
from .store import Account, GmailStore, Sender, StoredImage

__all__ = ["MailClient", "MailSource", "ReaderStats", "SkipLimitReached", "sync_reader"]

log = logging.getLogger("news_reader_gmail_newsletters.sync")

_ADDRESS = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
BASE_QUERY = "-in:spam -in:trash -in:sent -from:me"
SLACK = timedelta(minutes=1)


class MailSource(Protocol):
    async def profile(self) -> dict[str, str]: ...
    async def list_messages(self, query: str) -> list[str]: ...
    async def list_history(self, start_history_id: str) -> tuple[list[str], str]: ...
    async def list_changes(self, start_history_id: str) -> HistoryChanges: ...
    async def get_message(self, message_id: str) -> dict[str, object] | None: ...
    async def get_attachment(self, message_id: str, attachment_id: str) -> bytes: ...


class MailClient(MailSource, LabelMail, Protocol):
    @property
    def units_spent(self) -> int: ...
    @property
    def seconds_waited(self) -> float: ...
    async def close(self) -> None: ...


@dataclass
class ReaderStats:
    seen: int = 0
    stored: int = 0
    pending_senders: int = 0
    skipped: int = 0
    images_skipped: int = 0
    skipped_errors: int = 0  # messages or images Gmail refused, skipped for good
    capped: bool = False
    from_gmail: int = 0  # read changes made in Gmail and applied in the app (spec 040)
    from_gmail_skipped: int = 0  # Gmail read changes left alone: app change pending, or not stored
    featured_checked: int = 0  # letters checked for a featured picture (spec 044)
    featured: int = 0  # of those, letters that got one
    previews_redone: int = 0  # older letters whose feed preview was picked again (spec 060)
    # This run's senders by (address, From name as received); the database matches names
    # loosely (spec 050), so two spellings of one name only cost one more lookup.
    senders: dict[tuple[str, str | None], Sender] = field(default_factory=dict, repr=False)
    # Senders this run created; their previews are filled from the next run on (spec 052).
    created: set[str] = field(default_factory=set, repr=False)


class SkipLimitReached(Exception):
    """More refusals in one run than GMAIL_MAX_SKIPPED_ERRORS allows (research D5)."""


def _count_refusal(error: GmailRequestError, settings: GmailSettings, stats: ReaderStats) -> None:
    if stats.skipped_errors >= settings.max_skipped_errors:
        raise SkipLimitReached(
            f"more than {settings.max_skipped_errors} refusals in one run; last: {error}"
        )
    stats.skipped_errors += 1


def _query_after(moment: datetime) -> str:
    return f"{BASE_QUERY} after:{int(moment.timestamp())}"


async def _store_message(
    message: ParsedMessage,
    sender: Sender,
    mail: MailSource,
    storage: GmailStore,
    settings: GmailSettings,
    stats: ReaderStats,
    now: datetime,
    measurer: Measurer | None = None,
) -> None:
    html = body_html(message, settings.max_html_bytes)
    try:
        raw = build_raw(message, html)
        item: Item = to_item(
            raw, ItemContext(now=now, owner_id=sender.owner_id, sender_id=sender.id)
        )
    except (ConversionError, ValidationError):
        stats.skipped += 1
        return
    item_id = await storage.insert_newsletter_item(item)
    if item_id is None:
        return
    stats.stored += 1
    await storage.insert_body(item_id, sender.owner_id, html)
    total = 0
    number = 0
    stored: list[StoredImage] = []
    for attachment in message.attachments:
        if attachment.size > settings.max_image_bytes or (
            total + attachment.size > settings.max_images_bytes_per_mail
        ):
            stats.images_skipped += 1
            continue
        if attachment.data is not None:
            data = attachment.data
        else:
            assert attachment.attachment_id is not None  # parse_message keeps one or the other
            try:
                data = await mail.get_attachment(message.gmail_id, attachment.attachment_id)
            except PacingDeadline:
                stats.capped = True  # out of time while waiting for quota (spec 022)
                break
            except GmailRequestError as error:
                _count_refusal(error, settings, stats)
                stats.images_skipped += 1
                log.warning(
                    "skipped an image in message %s for reader %s: %s; message stored without it",
                    message.gmail_id,
                    sender.owner_id[:8],
                    error,
                )
                continue
        if len(data) > settings.max_image_bytes:
            stats.images_skipped += 1
            continue
        total += len(data)
        number += 1
        stored.append(
            await storage.store_image(
                item_id,
                sender.owner_id,
                number,
                data,
                attachment.content_type,
                attachment.content_id,
                size=image_size(data),
            )
        )
    if measurer is not None and sender.always_load_remote_images:
        stats.featured_checked += 1
        stats.featured += await feature_letter(
            storage, measurer, item_id, sender.owner_id, html, stored, now
        )


def _millis(raw: dict[str, object]) -> int | None:
    value = raw.get("internalDate")
    return int(str(value)) if value is not None else None


async def process_message(
    account: Account,
    message_id: str,
    mail: MailSource,
    storage: GmailStore,
    settings: GmailSettings,
    stats: ReaderStats,
    now: datetime,
    measurer: Measurer | None = None,
) -> int | None:
    """Decide and store one message. Returns its received time in milliseconds, or None if gone."""
    raw = await mail.get_message(message_id)
    if raw is None:
        return None
    stats.seen += 1
    received = _millis(raw)
    try:
        message = parse_message(raw)
    except MessageParseError as error:
        stats.skipped += 1
        log.warning("skipped one message: %s", error)
        return received
    detection = detect(message)
    if not detection.is_candidate:
        return received
    address = message.from_address
    if not _ADDRESS.match(address):
        stats.skipped += 1
        return received
    key = (address, message.from_name)
    sender = stats.senders.get(key)
    if sender is None:
        # One sender per address and From name: a new name from a known address is a new
        # newsletter waiting for review (spec 050).
        sender, created = await storage.note_sender(
            account.owner_id, address, message.from_name, detection.detected_as
        )
        stats.pending_senders += created
        if created:
            stats.created.add(sender.id)
        stats.senders[key] = sender
    if message.message_id:
        await storage.note_latest_message(sender.id, message.message_id, message.received_at)
    if sender.status == "pending":
        # A text-only glimpse for the reader's review; deleted on any decision (spec 052).
        await storage.note_preview(
            sender.id, message.gmail_id, message.subject, message.snippet, message.received_at
        )
    if sender.status == "approved":
        await _store_message(message, sender, mail, storage, settings, stats, now, measurer)
    return received


PREVIEW_SENDERS_PER_RUN = 10
PREVIEW_READS_PER_SENDER = 10


async def _fill_previews(
    account: Account,
    mail: MailSource,
    storage: GmailStore,
    settings: GmailSettings,
    stats: ReaderStats,
    started: datetime,
    out_of_time: Callable[[], bool],
    measurer: Measurer | None,
) -> None:
    """Give waiting senders from earlier runs their recent emails' previews, once (spec 052 R3).

    A sender stays unfilled when it runs out of time or Gmail refuses one of its messages, so a
    later run tries again. Each message goes through the normal path, so mail from another name
    on the same address files under its own sender (spec 050).
    """
    short = account.owner_id[:8]
    for sender in await storage.senders_needing_previews(
        account.owner_id, started, PREVIEW_SENDERS_PER_RUN
    ):
        if sender.id in stats.created:
            continue
        if out_of_time():
            return
        query = f"from:{sender.address} newer_than:{settings.lookback_days}d {BASE_QUERY}"
        try:
            newest = (await mail.list_messages(query))[:PREVIEW_READS_PER_SENDER]
            for message_id in reversed(newest):
                await process_message(
                    account, message_id, mail, storage, settings, stats, started, measurer
                )
        except PacingDeadline:
            return
        except GmailRequestError as error:
            _count_refusal(error, settings, stats)
            log.warning("previews for reader %s left for the next run: %s", short, error)
            continue
        await storage.mark_previews_filled(sender.id, started)


def _watermark(history_id: str | None) -> datetime | None:
    if history_id and history_id.startswith("w:"):
        return datetime.fromtimestamp(int(history_id[2:]) / 1000, UTC)
    return None


def _marker(moment: datetime) -> str:
    return f"w:{int(moment.timestamp() * 1000)}"


async def sync_reader(
    account: Account,
    mail: MailSource,
    storage: GmailStore,
    settings: GmailSettings,
    *,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
    out_of_time: Callable[[], bool] = lambda: False,
    stats: ReaderStats | None = None,
    measurer: Measurer | None = None,
) -> ReaderStats:
    """Sync one reader. The position is saved only after the messages it covers are stored.

    The position is a Gmail history id, or `w:<milliseconds>` while a backlog is worked through
    (research D2, D4): the next run then continues from that received time. When the reader
    stops part-way, the messages already handled are kept as a `w:` position (spec 019 D3).
    """
    started = now()
    stats = stats if stats is not None else ReaderStats()
    short = account.owner_id[:8]
    cap = settings.max_messages_per_reader
    default_floor = started - timedelta(days=settings.lookback_days)
    previous = account.last_sync_at
    position = account.history_id
    synced_at = previous or started  # kept on a stop, so the approved-sender backfill still runs
    last_ms: int | None = None
    try:
        latest = (await mail.profile())["history_id"]  # read before listing, so nothing is missed
        steady: list[str] | None = None
        changes: HistoryChanges | None = None
        floor = _watermark(position) or default_floor
        if position is not None and _watermark(position) is None:
            try:
                if account.sync_enabled:
                    changes = await mail.list_changes(position)
                    found, newest = changes.added, changes.latest
                else:
                    found, newest = await mail.list_history(position)
            except HistoryExpired:
                floor = (previous - SLACK) if previous else default_floor
            else:
                if len(found) <= cap:
                    steady, latest = found, newest
                else:
                    changes = None  # a backlog run skips Gmail-side read changes (research R10)
                    floor = (previous - SLACK) if previous else default_floor
        start_floor = max(floor, default_floor)
        if steady is None:
            listed = await mail.list_messages(_query_after(start_floor))
            ids = list(reversed(listed))  # oldest first
        else:
            ids = steady

        stats.capped = len(ids) > cap
        for message_id in ids[:cap]:
            if out_of_time():
                stats.capped = True
                break
            try:
                received = await process_message(
                    account, message_id, mail, storage, settings, stats, started, measurer
                )
            except PacingDeadline:
                stats.capped = True  # out of time while waiting for quota (spec 022)
                break
            except GmailRequestError as error:
                _count_refusal(error, settings, stats)
                base = datetime.fromtimestamp(last_ms / 1000, UTC) if last_ms else start_floor
                log.warning(
                    "skipped message %s for reader %s: %s; reprocess_position=%s",
                    message_id,
                    short,
                    error,
                    _marker(base),
                )
                continue
            last_ms = received if received is not None else last_ms
        if changes is not None and (changes.read or changes.unread):
            # After storing, so a new message read in Gmail meanwhile is found (research R10).
            read, unread, skipped = await storage.apply_read_states(
                account.owner_id, changes.read, changes.unread
            )
            stats.from_gmail += read + unread
            stats.from_gmail_skipped += skipped
    except Exception:
        if last_ms is not None:
            kept = _watermark(position)
            if kept is None or kept.timestamp() * 1000 < last_ms:
                await storage.save_position(account.owner_id, f"w:{last_ms}", synced_at)
        raise
    if stats.capped:
        base = datetime.fromtimestamp(last_ms / 1000, UTC) if last_ms else start_floor
        new_position: str = _marker(base)
    else:
        new_position = latest

    # Approved senders whose approval is newer than the previous run: import their last window.
    if previous is not None and not stats.capped and not out_of_time():
        try:
            for sender in await storage.approved_since(account.owner_id, previous):
                # Each imported message finds its own sender by name (spec 050), so mail of
                # other newsletters on the same address follows their own decisions.
                query = f"from:{sender.address} newer_than:{settings.lookback_days}d {BASE_QUERY}"
                for message_id in reversed(await mail.list_messages(query)):
                    await process_message(
                        account, message_id, mail, storage, settings, stats, started, measurer
                    )
        except PacingDeadline:  # out of time; keep the old sync time so the backfill runs again
            await storage.save_position(account.owner_id, new_position, previous)
            return stats
        except Exception:
            await storage.save_position(account.owner_id, new_position, previous)
            raise

    await storage.save_position(account.owner_id, new_position, started)
    if not stats.capped and not out_of_time():
        await _fill_previews(
            account, mail, storage, settings, stats, started, out_of_time, measurer
        )
    if measurer is not None:
        # Letters stored before the reader turned "always load images" on (clarify Q4).
        checked, featured = await catch_up(
            storage, measurer, account.owner_id, started, out_of_time
        )
        stats.featured_checked += checked
        stats.featured += featured
    # Letters stored under older preview rules get a fresh preview (spec 060, clarify Q1).
    stats.previews_redone += await catch_up_previews(storage, account.owner_id, out_of_time)
    return stats
