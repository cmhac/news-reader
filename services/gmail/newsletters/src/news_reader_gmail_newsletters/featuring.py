"""Choose and save a letter's featured picture, and the 30-day catch-up (spec 044, research R2).

Remote pictures are requested only for approved senders (spec 081: every approved sender; waiting
and rejected senders store no letters); the caller checks before calling `feature_letter`.
"""

from __future__ import annotations

import logging
from collections.abc import Callable, Sequence
from datetime import datetime, timedelta
from typing import Protocol

from .featured import Candidate, Picture, big, candidates, choose
from .store import GmailStore, StoredImage

__all__ = ["CATCH_UP_DAYS", "CATCH_UP_LETTERS", "Measurer", "catch_up", "feature_letter"]

log = logging.getLogger("news_reader_gmail_newsletters.featuring")

CATCH_UP_DAYS = 30  # clarify Q4
CATCH_UP_LETTERS = 20  # per reader per run (research R2)
MEASURE_GROUP = 3  # remote pictures measured per request group; stops after the first big one


class Measurer(Protocol):
    async def measure(self, urls: Sequence[str]) -> dict[str, tuple[int, int]]: ...


async def _picture(
    candidate: Candidate,
    rest: Sequence[Candidate],
    by_content: dict[str, StoredImage],
    sizes: dict[str, tuple[int, int]],
    measurer: Measurer,
) -> Picture | None:
    """One candidate's measured picture; measures the next MEASURE_GROUP remote ones together."""
    if candidate.url is not None:
        if candidate.url not in sizes:
            group = [c.url for c in rest if c.url is not None and c.url not in sizes]
            sizes.update(await measurer.measure(group[:MEASURE_GROUP]))
            for url in group[:MEASURE_GROUP]:
                sizes.setdefault(url, (0, 0))  # asked once, whatever the answer
        size = sizes[candidate.url]
        return Picture(candidate.url, None, *size) if size != (0, 0) else None
    image = by_content.get(candidate.content_id or "")
    if image is not None and image.width is not None and image.height is not None:
        return Picture(None, image.id, image.width, image.height)
    return None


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
    sizes: dict[str, tuple[int, int]] = {}
    pictures: list[Picture] = []
    for number, candidate in enumerate(found):
        picture = await _picture(candidate, found[number:], by_content, sizes, measurer)
        if picture is None:
            continue
        pictures.append(picture)
        if big(picture.width, picture.height):
            break  # the first big picture wins: later pictures need no measuring (spec 111)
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
