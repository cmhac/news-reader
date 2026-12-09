"""Run logging backed by the database (FR-008)."""

from __future__ import annotations

from uuid import UUID

from .interfaces import RunStatus, RunSummary, Service
from .storage import RunStorage

__all__ = ["DbRunLogger"]


class DbRunLogger:
    """Implements the contract's `RunLogger` over a `RunStorage`."""

    def __init__(self, storage: RunStorage) -> None:
        self._storage = storage

    async def start_run(self, service: Service, instance: str) -> UUID:
        return await self._storage.create_run(service, instance)

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None:
        await self._storage.finish_run(run_id, status, summary)
