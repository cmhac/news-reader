"""Choose and save a letter's featured picture, and the 30-day catch-up (spec 044, research R2).

Remote pictures are requested only for approved senders (spec 081: every approved sender; waiting
and rejected senders store no letters); the caller checks before calling `feature_letter`.
"""

from __future__ import annotations

import logging
from collections.abc import Callable, Sequence
from datetime import datetime, timedelta
from typing import Protocol

from .featured import Picture, candidates, choose
from .store import GmailStore, StoredImage

__all__ = ["CATCH_UP_DAYS", "CATCH_UP_LETTERS", "Measurer", "catch_up", "feature_letter"]

log = logging.getLogger("news_reader_gmail_newsletters.featuring")

CATCH_UP_DAYS = 30  # clarify Q4
CATCH_UP_LETTERS = 20  # per reader per run (research R2)


class Measurer(Protocol):
    async def measure(self, urls: Sequence[str]) -> dict[str, tuple[int, int]]: ...


async def feature_letter(
    storage: GmailStore,
    measurer: Measurer,
    item_id: str,
    owner_id: str,
    html: str,
    stored: Sequence[StoredImage],
    at: datetime,
) -> bool:
    """Measure, choose and save. True when a picture was chosen; the letter is marked checked."""
    found = candidates(html)
    by_content = {image.content_id: image for image in stored if image.content_id}
    sizes = await measurer.measure([c.url for c in found if c.url is not None])
    pictures: list[Picture] = []
    for candidate in found:
        if candidate.url is not None:
            size = sizes.get(candidate.url)
            if size is not None:
                pictures.append(Picture(candidate.url, None, *size))
            continue
        image = by_content.get(candidate.content_id or "")
        if image is not None and image.width is not None and image.height is not None:
            pictures.append(Picture(None, image.id, image.width, image.height))
    chosen = choose(pictures)
    await storage.save_featured(item_id, owner_id, chosen, at)
    return bool(chosen)


async def catch_up(
    storage: GmailStore,
    measurer: Measurer,
    owner_id: str,
    now: datetime,
    out_of_time: Callable[[], bool],
) -> tuple[int, int]:
    """Check the newest unchecked letters of approved senders. Returns (checked, featured)."""
    if out_of_time():
        return 0, 0
    backlog = await storage.featured_backlog(
        owner_id, now - timedelta(days=CATCH_UP_DAYS), CATCH_UP_LETTERS
    )
    if not backlog:
        return 0, 0
    stored = await storage.stored_images([item_id for item_id, _ in backlog])
    checked = featured = 0
    for item_id, html in backlog:
        if out_of_time():
            break
        featured += await feature_letter(
            storage, measurer, item_id, owner_id, html, stored.get(item_id, []), now
        )
        checked += 1
    return checked, featured
