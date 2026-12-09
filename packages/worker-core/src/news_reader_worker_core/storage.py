"""What the library needs from the database, as a protocol (research D1)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Literal, Protocol
from uuid import UUID

from news_reader_contracts.generated.item_schema import Item

from .interfaces import (
    FeedRunEntry,
    FetchTarget,
    PipelineErrorRecord,
    RunStatus,
    RunSummary,
    Service,
)

__all__ = ["ClaimedTarget", "Storage", "StorageError", "TargetUpdate", "item_key"]


class StorageError(RuntimeError):
    """The database refused or could not be reached. The message never holds a secret."""


@dataclass(frozen=True)
class ClaimedTarget:
    """One unit of work taken (leased) for this pass."""

    target: FetchTarget
    table: Literal["feeds", "bluesky_follows"]
    source_id: str | None
    interval_seconds: int
    consecutive_failures: int


@dataclass(frozen=True)
class TargetUpdate:
    """What to write back to the target row after an attempt."""

    next_poll_at: datetime
    consecutive_failures: int
    etag: str | None = None
    last_modified: str | None = None
    save_validators: bool = False
    last_success_at: datetime | None = None
    last_item_at: datetime | None = None


def item_key(item: Item) -> tuple[str, ...]:
    """The contract's uniqueness rule for an item (data-model.md items indexes)."""
    root = item.root
    if root.platform == "news":
        return ("news", str(root.source_id), root.external_id)
    if root.platform == "newsletter":
        return ("newsletter", str(root.owner_id), root.external_id)
    return ("bluesky", root.external_id)


class Storage(Protocol):
    async def claim(
        self, kind: str, batch_size: int, lease_seconds: int
    ) -> list[ClaimedTarget]: ...

    async def insert_items(self, items: Sequence[Item]) -> int: ...

    async def update_target(self, claimed: ClaimedTarget, update: TargetUpdate) -> None: ...

    async def create_run(self, service: Service, instance: str) -> UUID: ...

    async def insert_feed_run(self, entry: FeedRunEntry) -> None: ...

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None: ...

    async def record_error(
        self,
        service: Service,
        fingerprint: str,
        error_type: str,
        top_frame: str,
        message: str,
        traceback: str,
    ) -> PipelineErrorRecord: ...

    async def mark_fired(self, fingerprint: str, at: datetime) -> None: ...

    async def fires_in_last_hour(self, now: datetime) -> int: ...

    async def service_is_stale(self, service: Service, now: datetime) -> bool: ...

    async def close(self) -> None: ...
