"""Redo the feed preview of letters stored under older preview rules (spec 060, clarify Q1).

Each run takes up to `PREVIEW_BATCH` of a reader's oldest-rules bodies, newest first, picks
the preview again from the stored HTML and the item's subject, and marks the body with the
current rules version. Only stored bodies are read: Gmail is never asked again (FR-011).
"""

from __future__ import annotations

import logging
from collections.abc import Callable

from news_reader_worker_core import StorageError

from .build import TOO_LARGE_NOTE
from .preview import PREVIEW_RULES_VERSION, choose_preview
from .store import GmailStore

__all__ = ["PREVIEW_BATCH", "TOO_LARGE_NOTE", "catch_up_previews"]

log = logging.getLogger("news_reader_gmail_newsletters.previewing")

PREVIEW_BATCH = 50  # bodies per reader per run (research R6)


async def catch_up_previews(
    storage: GmailStore, owner_id: str, out_of_time: Callable[[], bool]
) -> int:
    """Redo one batch of a reader's previews. Returns how many bodies were redone."""
    if out_of_time():
        return 0
    try:
        backlog = await storage.preview_backlog(owner_id, PREVIEW_RULES_VERSION, PREVIEW_BATCH)
    except StorageError as error:
        log.warning("reader %s: preview backlog not read: %s", owner_id, error)
        return 0
    redone = 0
    for item_id, html, subject in backlog:
        if out_of_time():
            break
        # A body too large to keep is stored as a note; its item keeps its description (FR-010).
        too_large = html.startswith(TOO_LARGE_NOTE)
        preview = None if too_large else choose_preview(html, "", subject)
        try:
            await storage.save_preview(item_id, preview, PREVIEW_RULES_VERSION, too_large)
        except StorageError as error:
            log.warning("reader %s: preview of %s not saved: %s", owner_id, item_id, error)
            continue
        redone += 1
    return redone
