"""Handle one claimed entry: decide, check robots, fetch, extract, and say what happened."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from .backoff import next_delay
from .extract import extract_preview
from .fetch import FetchedPage
from .types import (
    Done,
    Entry,
    GiveUp,
    Outcome,
    PermanentFetchError,
    Retry,
    TemporaryFetchError,
)


class Pages(Protocol):
    async def get(self, url: str) -> FetchedPage: ...


class Robots(Protocol):
    async def allowed(self, url: str) -> bool: ...


@dataclass(frozen=True)
class Deps:
    pages: Pages
    robots: Robots
    max_attempts: int = 5


def _missing(value: str | None) -> bool:
    return value is None or value.strip() == ""


async def process_entry(entry: Entry, deps: Deps) -> Outcome:
    need_description = _missing(entry.description)
    need_image = _missing(entry.image_url)
    if not need_description and not need_image:
        return Done()
    if not entry.url:
        return GiveUp("item has no page address")
    try:
        if not await deps.robots.allowed(entry.url):
            return Done()
        page = await deps.pages.get(entry.url)
    except TemporaryFetchError as error:
        delay = next_delay(entry.attempts, error.retry_after, deps.max_attempts)
        if delay is None:
            return GiveUp(f"gave up after {entry.attempts} attempts: {error}")
        return Retry(delay, str(error))
    except PermanentFetchError as error:
        return GiveUp(str(error))
    preview = extract_preview(page.text, page.url)
    return Done(
        description=preview.description if need_description else None,
        image_url=preview.image_url if need_image else None,
    )
