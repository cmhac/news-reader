"""Push queued app changes to Gmail: the "News reader" label and the UNREAD flag (spec 040), and
leaving the inbox when the reader asked for that (spec 118).

The app records the latest wish per newsletter in `gmail_sync_changes`; this step turns them into
grouped `batchModify` calls. It only ever adds the app's label, adds or removes UNREAD and, for
readers who turned on moving newsletters, removes INBOX together with adding the label. It never
trashes, deletes, or takes any other label off (FR-009).
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import timedelta
from typing import Protocol

from .gmail import GmailRequestError
from .rules import BASE_QUERY
from .store import Account, GmailStore, SyncChange

__all__ = [
    "LABEL_NAME",
    "LabelMail",
    "SyncStats",
    "clear_inbox",
    "ensure_label",
    "label_changes",
    "push_changes",
]

log = logging.getLogger("news_reader_gmail_newsletters.gmail_sync")

LABEL_NAME = "News reader"
UNREAD = "UNREAD"
INBOX = "INBOX"
BATCH = 1000  # Gmail's batchModify limit
PAGES_PER_RUN = 5  # up to 5,000 queued rows per reader per run; the rest waits for the next run
CLEAR_OUT_IDS = 50_000  # inbox messages looked at by the one-time clear-out


class LabelMail(Protocol):
    async def list_messages(self, query: str, limit: int = ...) -> list[str]: ...
    async def list_labels(self) -> list[dict[str, str]]: ...
    async def create_label(self, name: str) -> str: ...
    async def modify(self, message_id: str, add: list[str], remove: list[str]) -> None: ...
    async def batch_modify(
        self, message_ids: list[str], add: list[str], remove: list[str]
    ) -> None: ...


@dataclass
class SyncStats:
    labelled: int = 0
    read: int = 0
    unread: int = 0
    moved: int = 0  # taken out of the inbox (spec 118)
    dropped: int = 0  # gone from Gmail, or refused five times
    failed: int = 0  # refused this run, kept for the next one
    stopped: str | None = None  # why the step ended early, for the log


async def ensure_label(account: Account, mail: LabelMail, storage: GmailStore) -> str:
    """The reader's label id: the stored one (kept if renamed), else one named "News reader",
    else a new label. Never creates a second one (FR-008, research R8)."""
    labels = await mail.list_labels()
    if account.label_id and any(label["id"] == account.label_id for label in labels):
        return account.label_id
    found = _named(labels)
    if found is None:
        try:
            found = await mail.create_label(LABEL_NAME)
        except GmailRequestError as error:
            if error.status != 409:
                raise
            found = _named(await mail.list_labels())
            if found is None:
                raise
    await storage.save_label_id(account.owner_id, found)
    return found


def _named(labels: list[dict[str, str]]) -> str | None:
    return next((label["id"] for label in labels if label["name"] == LABEL_NAME), None)


def label_changes(change: SyncChange, label: str | None) -> tuple[list[str], list[str]]:
    """The Gmail label ids to add and remove for one queued row (contracts/gmail-api.md)."""
    add = [label] if change.add_label and label else []
    remove: list[str] = []
    if change.want_read is True:
        remove.append(UNREAD)
    elif change.want_read is False:
        add.append(UNREAD)
    if change.leave_inbox:
        remove.append(INBOX)
    return add, remove


async def clear_inbox(account: Account, mail: LabelMail, storage: GmailStore) -> int:
    """After a reader turns moving on, queue their stored newsletters that are still in the inbox,
    once (spec 118). Gmail lists what is in the inbox; the database picks the newsletters from
    approved senders, so other mail is never queued. Returns how many were queued."""
    if account.move_since is None or account.inbox_cleared:
        return 0
    oldest = await storage.oldest_newsletter(account.owner_id)
    found: list[str] = []
    if oldest is not None:
        # A day earlier, because the sent time stored can differ from the time Gmail searches by.
        after = int((oldest - timedelta(days=1)).timestamp())
        found = await mail.list_messages(f"in:inbox {BASE_QUERY} after:{after}", CLEAR_OUT_IDS)
    return await storage.queue_inbox_moves(account.owner_id, account.move_since, found)


def _count(stats: SyncStats, change: SyncChange, removed: list[str]) -> None:
    stats.moved += INBOX in removed
    stats.labelled += change.add_label
    stats.read += change.want_read is True
    stats.unread += change.want_read is False


async def _one_by_one(
    owner: str,
    rows: list[SyncChange],
    add: list[str],
    remove: list[str],
    mail: LabelMail,
    storage: GmailStore,
    stats: SyncStats,
) -> None:
    done: list[SyncChange] = []
    for change in rows:
        try:
            await mail.modify(change.message_id, add, remove)
        except GmailRequestError as error:
            if error.status == 404:  # the message is gone from Gmail
                done.append(change)
                stats.dropped += 1
                continue
            if await storage.count_attempt(owner, change):
                stats.dropped += 1
                log.warning("dropped a Gmail change for reader %s: %s", owner[:8], error)
            else:
                stats.failed += 1
            continue
        done.append(change)
        _count(stats, change, remove)
    await storage.finish_changes(owner, done)


async def push_changes(
    account: Account,
    mail: LabelMail,
    storage: GmailStore,
    stats: SyncStats,
    *,
    out_of_time: Callable[[], bool] = lambda: False,
) -> SyncStats:
    """Apply the reader's queued changes. Rate limits and outages propagate (rows stay queued)."""
    owner = account.owner_id
    label: str | None = None
    after: SyncChange | None = None
    for _ in range(PAGES_PER_RUN):
        rows = await storage.pending_changes(owner, after)
        if not rows:
            break
        if label is None and any(change.add_label for change in rows):
            label = await ensure_label(account, mail, storage)
        groups: dict[tuple[tuple[str, ...], tuple[str, ...]], list[SyncChange]] = {}
        for change in rows:
            add, remove = label_changes(change, label)
            groups.setdefault((tuple(add), tuple(remove)), []).append(change)
        for (add_ids, remove_ids), group in groups.items():
            for start in range(0, len(group), BATCH):
                if out_of_time():
                    stats.stopped = "out of time"
                    return stats
                chunk = group[start : start + BATCH]
                add, remove = list(add_ids), list(remove_ids)
                if INBOX in remove and not await storage.still_moving(owner):
                    remove.remove(INBOX)  # turned off since these rows were read
                try:
                    await mail.batch_modify([c.message_id for c in chunk], add, remove)
                except GmailRequestError as error:
                    if error.status not in (400, 404):
                        raise
                    await _one_by_one(owner, chunk, add, remove, mail, storage, stats)
                    continue
                for change in chunk:
                    _count(stats, change, remove)
                await storage.finish_changes(owner, chunk)
        if len(rows) < BATCH:
            break
        after = rows[-1]
    return stats
