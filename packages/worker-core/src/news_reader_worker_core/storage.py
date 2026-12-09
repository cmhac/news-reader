"""What the library needs from the database, as a protocol (research D1)."""

from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime
from typing import Protocol
from uuid import UUID

from news_reader_contracts.generated.item_schema import Item

from .interfaces import PipelineErrorRecord, RunStatus, RunSummary, Service

__all__ = ["RunStorage", "Storage", "StorageError", "item_key"]


class StorageError(RuntimeError):
    """The database refused or could not be reached. The message never holds a secret."""


def item_key(item: Item) -> tuple[str, ...]:
    """The contract's uniqueness rule for an item (data-model.md items indexes)."""
    root = item.root
    if root.platform == "news":
        return ("news", str(root.source_id), root.external_id)
    if root.platform == "newsletter":
        return ("newsletter", str(root.owner_id), root.external_id)
    return ("bluesky", root.external_id)


class RunStorage(Protocol):
    """Run records and the error log: what every worker needs, whatever it stores."""

    async def create_run(self, service: Service, instance: str) -> UUID: ...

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


class Storage(RunStorage, Protocol):
    """Run records and the error log, plus item storage for workers that convert raw items."""

    async def insert_items(self, items: Sequence[Item]) -> int: ...
