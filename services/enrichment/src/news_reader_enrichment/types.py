"""Small shared types for one enrichment run."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta


class TemporaryFetchError(Exception):
    """Worth retrying later (timeout, 5xx, 429)."""

    def __init__(self, message: str, retry_after: float | None = None) -> None:
        super().__init__(message)
        self.retry_after = retry_after


class PermanentFetchError(Exception):
    """Retrying will not help (404, non-HTML, bad redirect)."""


@dataclass(frozen=True)
class Preview:
    description: str | None = None
    image_url: str | None = None


@dataclass(frozen=True)
class Entry:
    """A claimed queue entry joined with the item's page address and current values.

    `attempts` already counts the attempt being made now (the claim increments it).
    """

    id: str
    item_id: str
    domain: str
    attempts: int
    url: str
    description: str | None
    image_url: str | None


@dataclass(frozen=True)
class Done:
    """Finished. `description` and `image_url` are only what must be written (None = leave alone)."""

    description: str | None = None
    image_url: str | None = None

    @property
    def wrote(self) -> bool:
        return self.description is not None or self.image_url is not None


@dataclass(frozen=True)
class Retry:
    delay: timedelta
    error: str


@dataclass(frozen=True)
class GiveUp:
    error: str


Outcome = Done | Retry | GiveUp


@dataclass
class RunReport:
    seen: int = 0
    written: int = 0
    retried: int = 0
    gave_up: int = 0
