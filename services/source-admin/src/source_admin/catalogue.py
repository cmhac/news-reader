"""The catalogue interface and the in-memory fake used by tests.

Both implementations write only the columns this tool owns. Reading health (read point, last
success, failures) belongs to the ingest pass and is never overwritten here.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any, Protocol

from news_reader_contracts.generated.source_account_schema import SourceAccount
from news_reader_contracts.generated.source_schema import Source

# The only account columns this tool may change after an account is created.
OWNED = ("source_id", "handle", "active", "evidence", "checked_at", "handle_mismatch_since")


class CatalogueError(Exception):
    """A catalogue operation failed (unknown row, HTTP error)."""


class ConfigError(Exception):
    """The operator's environment is not set up for catalogue commands."""


class Catalogue(Protocol):
    def list_sources(self) -> list[Source]: ...
    def get_source(self, slug: str) -> Source | None: ...
    def upsert_source(self, source: Source) -> Source: ...
    def delete_source(self, source_id: str) -> None: ...
    def count_items(self, source_id: str) -> int: ...
    def list_accounts(self, source_id: str | None = None) -> list[SourceAccount]: ...
    def insert_account(self, account: SourceAccount) -> SourceAccount: ...
    def update_account(self, account_id: str, changes: dict[str, Any]) -> None: ...
    def delete_account(self, account_id: str) -> None: ...


def now_iso() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def owned(changes: dict[str, Any]) -> dict[str, Any]:
    """The changes as stored values; refuses a column this tool does not own."""
    stray = sorted(set(changes) - set(OWNED))
    if stray:
        raise CatalogueError(f"this tool does not write {', '.join(stray)}")
    return {k: getattr(v, "value", v) for k, v in changes.items()}


class MemoryCatalogue:
    """In-memory catalogue. `items` maps source id to a stored item count."""

    def __init__(self) -> None:
        self._sources: dict[str, Source] = {}
        self._accounts: dict[str, SourceAccount] = {}
        self.items: dict[str, int] = {}
        self.fail_account_insert = False

    def list_sources(self) -> list[Source]:
        return sorted(self._sources.values(), key=lambda s: s.slug)

    def get_source(self, slug: str) -> Source | None:
        return next((s for s in self._sources.values() if s.slug == slug), None)

    def upsert_source(self, source: Source) -> Source:
        existing = self.get_source(source.slug)
        merged = source.model_copy(
            update={
                "id": existing.id if existing else str(uuid.uuid4()),
                "created_at": existing.created_at if existing else now_iso(),
                "active": True if source.active is None else source.active,
            }
        )
        self._sources[merged.id or ""] = merged
        return merged

    def delete_source(self, source_id: str) -> None:
        if source_id not in self._sources:
            raise CatalogueError(f"unknown source {source_id}")
        del self._sources[source_id]
        self._accounts = {k: a for k, a in self._accounts.items() if a.source_id != source_id}
        self.items.pop(source_id, None)

    def count_items(self, source_id: str) -> int:
        return self.items.get(source_id, 0)

    def list_accounts(self, source_id: str | None = None) -> list[SourceAccount]:
        rows = (a for a in self._accounts.values() if source_id in (None, a.source_id))
        return sorted(rows, key=lambda a: a.handle)

    def insert_account(self, account: SourceAccount) -> SourceAccount:
        if self.fail_account_insert or account.source_id not in self._sources:
            raise CatalogueError("database refused POST source_accounts: HTTP 409")
        if any(a.did == account.did for a in self._accounts.values()):
            raise CatalogueError("database refused POST source_accounts: HTTP 409")
        stored = account.model_copy(
            update={
                "id": str(uuid.uuid4()),
                "created_at": now_iso(),
                "active": True if account.active is None else account.active,
                "consecutive_failures": 0,
            }
        )
        self._accounts[stored.id or ""] = stored
        return stored

    def update_account(self, account_id: str, changes: dict[str, Any]) -> None:
        if account_id not in self._accounts:
            raise CatalogueError(f"unknown account {account_id}")
        current = self._accounts[account_id].model_dump(mode="json")
        self._accounts[account_id] = SourceAccount.model_validate({**current, **owned(changes)})

    def delete_account(self, account_id: str) -> None:
        if account_id not in self._accounts:
            raise CatalogueError(f"unknown account {account_id}")
        del self._accounts[account_id]

    def set_reading_state(self, account_id: str, **state: object) -> None:
        """Test helper standing in for the ingest pass."""
        self._accounts[account_id] = self._accounts[account_id].model_copy(update=state)
