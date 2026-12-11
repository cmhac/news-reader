"""Database and Storage access for the Gmail tables, service role only (research D5, D8)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Protocol

import httpx
from news_reader_contracts.generated.item_schema import Item
from news_reader_worker_core import (
    PostgrestStorage,
    Storage,
    StorageError,
    WorkerSettings,
    redact,
)

__all__ = ["Account", "GmailStorage", "GmailStore", "Sender"]

BUCKET = "newsletter-images"


@dataclass(frozen=True)
class Account:
    owner_id: str
    email: str
    history_id: str | None
    last_sync_at: datetime | None
    needs_reconnect_since: datetime | None


@dataclass(frozen=True)
class Sender:
    id: str
    owner_id: str
    address: str
    display_name: str | None
    detected_as: str
    status: str
    first_seen_at: str
    decided_at: datetime | None


def _iso(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat()


def _when(value: str | None) -> datetime | None:
    return datetime.fromisoformat(value) if value else None


def _sender(row: dict[str, Any]) -> Sender:
    return Sender(
        row["id"],
        row["owner_id"],
        row["address"],
        row.get("display_name"),
        row["detected_as"],
        row["status"],
        row["first_seen_at"],
        _when(row.get("decided_at")),
    )


class GmailStore(Storage, Protocol):
    """What the worker needs from the database: worker-core's `Storage` plus the Gmail tables."""

    async def list_accounts(self) -> list[Account]: ...
    async def account_exists(self, owner_id: str) -> bool: ...
    async def mark_needs_reconnect(self, owner_id: str, at: datetime) -> None: ...
    async def save_position(
        self, owner_id: str, history_id: str | None, synced_at: datetime
    ) -> None: ...
    async def get_sender(self, owner_id: str, address: str) -> Sender | None: ...
    async def add_pending_sender(
        self, owner_id: str, address: str, display_name: str | None, detected_as: str
    ) -> Sender: ...
    async def note_latest_message(self, sender_id: str, message_id: str, at: datetime) -> None: ...
    async def approved_since(self, owner_id: str, since: datetime) -> list[Sender]: ...
    async def list_senders(
        self, owner_id: str | None = None, status: str | None = None
    ) -> list[Sender]: ...
    async def decide_sender(self, sender_id: str, status: str, at: datetime) -> bool: ...
    async def insert_newsletter_item(self, item: Item) -> str | None: ...
    async def insert_body(self, item_id: str, owner_id: str, html: str) -> None: ...
    async def store_image(
        self,
        item_id: str,
        owner_id: str,
        number: int,
        data: bytes,
        content_type: str,
        content_id: str | None,
    ) -> None: ...


class GmailStorage(PostgrestStorage):
    def __init__(
        self, settings: WorkerSettings, transport: httpx.AsyncBaseTransport | None = None
    ) -> None:
        super().__init__(settings, transport)
        self._root = settings.supabase_url

    # accounts -----------------------------------------------------------------------------------

    async def list_accounts(self) -> list[Account]:
        rows = await self._send(
            "GET",
            "/gmail_accounts",
            params={
                "select": "owner_id,email,history_id,last_sync_at,needs_reconnect_since",
                "order": "connected_at.asc",
            },
        )
        return [
            Account(
                row["owner_id"],
                row["email"],
                row["history_id"],
                _when(row["last_sync_at"]),
                _when(row["needs_reconnect_since"]),
            )
            for row in rows
        ]

    async def account_exists(self, owner_id: str) -> bool:
        rows = await self._send(
            "GET", "/gmail_accounts", params={"select": "owner_id", "owner_id": f"eq.{owner_id}"}
        )
        return bool(rows)

    async def update_account(self, owner_id: str, patch: dict[str, Any]) -> None:
        await self._send(
            "PATCH", "/gmail_accounts", params={"owner_id": f"eq.{owner_id}"}, body=patch
        )

    async def mark_needs_reconnect(self, owner_id: str, at: datetime) -> None:
        await self.update_account(owner_id, {"needs_reconnect_since": _iso(at)})

    async def save_position(
        self, owner_id: str, history_id: str | None, synced_at: datetime
    ) -> None:
        await self.update_account(
            owner_id, {"history_id": history_id, "last_sync_at": _iso(synced_at)}
        )

    # senders ------------------------------------------------------------------------------------

    async def get_sender(self, owner_id: str, address: str) -> Sender | None:
        rows = await self._send(
            "GET",
            "/newsletter_senders",
            params={"select": "*", "owner_id": f"eq.{owner_id}", "address": f"eq.{address}"},
        )
        return _sender(rows[0]) if rows else None

    async def add_pending_sender(
        self, owner_id: str, address: str, display_name: str | None, detected_as: str
    ) -> Sender:
        """Record a sender seen for the first time. Never changes an existing decision."""
        await self._send(
            "POST",
            "/newsletter_senders",
            params={"on_conflict": "owner_id,address"},
            body={
                "owner_id": owner_id,
                "address": address,
                "display_name": display_name[:200] if display_name else None,
                "detected_as": detected_as,
            },
            prefer="resolution=ignore-duplicates,return=minimal",
        )
        sender = await self.get_sender(owner_id, address)
        if sender is None:  # pragma: no cover - the insert above makes this unreachable
            raise StorageError("sender was not stored")
        return sender

    async def note_latest_message(self, sender_id: str, message_id: str, at: datetime) -> None:
        """Keep the sender's newest message reference (spec 035). An equal or older one is ignored,
        so backlog order and overlapping runs leave the newest in place."""
        when = _iso(at)
        await self._send(
            "PATCH",
            "/newsletter_senders",
            params={
                "id": f"eq.{sender_id}",
                "or": f"(latest_message_at.is.null,latest_message_at.lt.{when})",
            },
            body={"latest_message_id": message_id, "latest_message_at": when},
            prefer="return=minimal",
        )

    async def approved_since(self, owner_id: str, since: datetime) -> list[Sender]:
        rows = await self._send(
            "GET",
            "/newsletter_senders",
            params={
                "select": "*",
                "owner_id": f"eq.{owner_id}",
                "status": "eq.approved",
                "decided_at": f"gt.{_iso(since)}",
            },
        )
        return [_sender(row) for row in rows]

    async def list_senders(
        self, owner_id: str | None = None, status: str | None = None
    ) -> list[Sender]:
        params = {"select": "*", "order": "first_seen_at.asc"}
        if owner_id:
            params["owner_id"] = f"eq.{owner_id}"
        if status:
            params["status"] = f"eq.{status}"
        return [
            _sender(row) for row in await self._send("GET", "/newsletter_senders", params=params)
        ]

    async def decide_sender(self, sender_id: str, status: str, at: datetime) -> bool:
        rows = await self._send(
            "PATCH",
            "/newsletter_senders",
            params={"id": f"eq.{sender_id}"},
            body={"status": status, "decided_at": _iso(at)},
            prefer="return=representation",
        )
        return bool(rows)

    # items --------------------------------------------------------------------------------------

    async def insert_newsletter_item(self, item: Item) -> str | None:
        """The new item's id, or None when this reader already has it. `insert_items_ignore` skips
        duplicates and returns only the rows it stored, so an overlapping cron run is harmless."""
        rows = await self._send(
            "POST",
            "/rpc/insert_items_ignore",
            body={"rows": [item.root.model_dump(mode="json", exclude_none=True)]},
        )
        return rows[0]["id"] if rows else None

    async def insert_body(self, item_id: str, owner_id: str, html: str) -> None:
        await self._send(
            "POST",
            "/newsletter_bodies",
            body={
                "item_id": item_id,
                "owner_id": owner_id,
                "html": html,
                "size_bytes": len(html.encode("utf-8")),
            },
        )

    async def store_image(
        self,
        item_id: str,
        owner_id: str,
        number: int,
        data: bytes,
        content_type: str,
        content_id: str | None,
    ) -> None:
        path = f"{owner_id}/{item_id}/{number}"
        try:
            response = await self._client.request(
                "POST",
                f"{self._root}/storage/v1/object/{BUCKET}/{path}",
                content=data,
                headers={"Content-Type": content_type},
            )
        except httpx.HTTPError as error:
            raise StorageError(
                redact(f"image upload failed: {type(error).__name__}", self._secrets)
            ) from None
        if response.is_error:
            raise StorageError(f"image upload returned {response.status_code}")
        await self._send(
            "POST",
            "/newsletter_images",
            body={
                "item_id": item_id,
                "owner_id": owner_id,
                "storage_path": path,
                "content_id": content_id,
                "content_type": content_type[:200],
                "size_bytes": len(data),
            },
        )
