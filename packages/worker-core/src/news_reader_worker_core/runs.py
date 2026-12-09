"""Run logging backed by the database (FR-008)."""

from __future__ import annotations

from uuid import UUID

from .interfaces import FeedRunEntry, RunStatus, RunSummary, Service
from .storage import Storage

__all__ = ["DbRunLogger"]


class DbRunLogger:
    """Implements the contract's `RunLogger` over a `Storage`."""

    def __init__(self, storage: Storage) -> None:
        self._storage = storage

    async def start_run(self, service: Service, instance: str) -> UUID:
        return await self._storage.create_run(service, instance)

    async def log_feed_run(self, run_id: UUID, entry: FeedRunEntry) -> None:
        await self._storage.insert_feed_run(entry.model_copy(update={"worker_run_id": str(run_id)}))

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None:
        await self._storage.finish_run(run_id, status, summary)
