"""Database and Storage access for the Gmail tables, service role only (research D5, D8)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Protocol

import httpx
from news_reader_contracts.generated.item_schema import Item
from news_reader_newsletter_model.version import BUCKET as MODEL_BUCKET_NAME
from news_reader_worker_core import (
    PostgrestStorage,
    Storage,
    StorageError,
    WorkerSettings,
    redact,
)

from .featured import Picture
from .preview import PREVIEW_RULES_VERSION

__all__ = [
    "Account",
    "GmailStorage",
    "GmailStore",
    "Sender",
    "StoredImage",
    "SyncChange",
]

BUCKET = "newsletter-images"
MODEL_BUCKET = MODEL_BUCKET_NAME  # spec 095: private; only the service key reads it


@dataclass(frozen=True)
class Account:
    owner_id: str
    email: str
    history_id: str | None
    last_sync_at: datetime | None
    needs_reconnect_since: datetime | None
    sync_enabled: bool = False  # the reader granted gmail.modify (spec 040)
    label_id: str | None = None
    move_since: str | None = (
        None  # moving newsletters is on since (spec 118), as the database wrote it
    )
    inbox_cleared: bool = False  # the one-time clear-out for this turn-on is done (spec 118)


@dataclass(frozen=True)
class SyncChange:
    """One queued Gmail change (spec 040, gmail_sync_changes)."""

    item_id: str
    message_id: str
    add_label: bool
    want_read: bool | None
    queued_at: str  # as the database returned it, to delete only an unchanged row
    attempts: int = 0
    leave_inbox: bool = False  # take it out of the inbox (spec 118)


_DONE_CHUNK = 50  # rows per delete request, so the filter stays a short URL
MAX_ATTEMPTS = 5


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


@dataclass(frozen=True)
class StoredImage:
    """An attachment picture of one letter, with its size when the worker could read it (spec 044)."""

    id: str
    content_id: str | None
    width: int | None
    height: int | None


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
    async def note_sender(
        self,
        owner_id: str,
        address: str,
        display_name: str | None,
        detected_as: str,
        found_by: str = "rules",
        model_version: str | None = None,
        model_score: float | None = None,
    ) -> tuple[Sender, bool]: ...
    async def has_address(self, owner_id: str, address: str) -> bool: ...
    async def model_bundle(self, path: str) -> bytes | None: ...
    async def note_latest_message(self, sender_id: str, message_id: str, at: datetime) -> None: ...
    async def approved_since(self, owner_id: str, since: datetime) -> list[Sender]: ...
    async def note_preview(
        self, sender_id: str, message_id: str, subject: str, snippet: str, at: datetime
    ) -> None: ...
    async def senders_needing_previews(
        self, owner_id: str, before: datetime, limit: int
    ) -> list[Sender]: ...
    async def mark_previews_filled(self, sender_id: str, at: datetime) -> None: ...
    async def list_senders(
        self, owner_id: str | None = None, status: str | None = None
    ) -> list[Sender]: ...
    async def decide_sender(self, sender_id: str, status: str, at: datetime) -> bool: ...
    async def insert_newsletter_item(self, item: Item) -> str | None: ...
    async def insert_body(self, item_id: str, owner_id: str, html: str) -> None: ...
    async def preview_backlog(
        self, owner_id: str, version: int, limit: int
    ) -> list[tuple[str, str, str]]: ...
    async def save_preview(
        self, item_id: str, description: str | None, version: int, keep_description: bool
    ) -> None: ...
    async def store_image(
        self,
        item_id: str,
        owner_id: str,
        number: int,
        data: bytes,
        content_type: str,
        content_id: str | None,
        size: tuple[int, int] | None = None,
    ) -> StoredImage: ...
    async def save_featured(
        self, item_id: str, owner_id: str, chosen: Sequence[Picture], at: datetime
    ) -> None: ...
    async def featured_backlog(
        self, owner_id: str, since: datetime, limit: int
    ) -> list[tuple[str, str]]: ...
    async def stored_images(self, item_ids: Sequence[str]) -> dict[str, list[StoredImage]]: ...
    async def save_label_id(self, owner_id: str, label_id: str) -> None: ...
    async def pending_changes(
        self, owner_id: str, after: SyncChange | None = None, limit: int = 1000
    ) -> list[SyncChange]: ...
    async def finish_changes(self, owner_id: str, done: list[SyncChange]) -> None: ...
    async def count_attempt(self, owner_id: str, change: SyncChange) -> bool: ...
    async def still_moving(self, owner_id: str) -> bool: ...
    async def oldest_newsletter(self, owner_id: str) -> datetime | None: ...
    async def queue_inbox_moves(self, owner_id: str, since: str, message_ids: list[str]) -> int: ...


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
                "select": "owner_id,email,history_id,last_sync_at,needs_reconnect_since,"
                "sync_enabled_at,label_id,move_newsletters_since,inbox_cleared_at",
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
                row.get("sync_enabled_at") is not None,
                row.get("label_id"),
                row.get("move_newsletters_since"),
                row.get("inbox_cleared_at") is not None,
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

    async def note_sender(
        self,
        owner_id: str,
        address: str,
        display_name: str | None,
        detected_as: str,
        found_by: str = "rules",
        model_version: str | None = None,
        model_score: float | None = None,
    ) -> tuple[Sender, bool]:
        """The reader's sender for this address and From name, and whether this call created it
        (spec 050). `note_newsletter_sender` owns the name rule (case and spaces ignored), creates
        a new sender waiting for review, and never changes an existing one. A new sender records
        how it was found, and the model's version and score when the model suggested it (spec 095).
        """
        result = await self._send(
            "POST",
            "/rpc/note_newsletter_sender",
            body={
                "p_owner_id": owner_id,
                "p_address": address,
                "p_display_name": display_name,
                "p_detected_as": detected_as,
                "p_found_by": found_by,
                "p_model_version": model_version,
                "p_model_score": model_score,
            },
        )
        row = result.get("sender") if isinstance(result, dict) else None
        if not row:
            raise StorageError("sender was not stored")
        return _sender(row), bool(result.get("created"))

    async def has_address(self, owner_id: str, address: str) -> bool:
        """Whether the reader has any sender at this address, under any name (spec 095 FR-005)."""
        rows = await self._send(
            "GET",
            "/newsletter_senders",
            params={
                "select": "id",
                "owner_id": f"eq.{owner_id}",
                "address": f"eq.{address}",
                "limit": "1",
            },
        )
        return bool(rows)

    async def model_bundle(self, path: str) -> bytes | None:
        """The model bundle from the private `classifier-models` bucket, or None when absent."""
        try:
            response = await self._client.request(
                "GET", f"{self._root}/storage/v1/object/{MODEL_BUCKET}/{path}"
            )
        except httpx.HTTPError as error:
            raise StorageError(
                redact(f"model download failed: {type(error).__name__}", self._secrets)
            ) from None
        if response.status_code in (400, 404):
            return None
        if response.is_error:
            raise StorageError(f"model download returned {response.status_code}")
        return response.content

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

    async def note_preview(
        self, sender_id: str, message_id: str, subject: str, snippet: str, at: datetime
    ) -> None:
        """Save a text-only preview for a waiting sender (spec 052). The database ignores other
        senders and repeats, and keeps only the sender's 5 newest."""
        await self._send(
            "POST",
            "/rpc/note_newsletter_preview",
            body={
                "p_sender_id": sender_id,
                "p_message_id": message_id,
                "p_subject": subject,
                "p_snippet": snippet,
                "p_received_at": _iso(at),
            },
        )

    async def senders_needing_previews(
        self, owner_id: str, before: datetime, limit: int
    ) -> list[Sender]:
        """Waiting senders first seen before `before` whose previews were never filled."""
        rows = await self._send(
            "GET",
            "/newsletter_senders",
            params={
                "select": "*",
                "owner_id": f"eq.{owner_id}",
                "status": "eq.pending",
                "previews_filled_at": "is.null",
                "first_seen_at": f"lt.{_iso(before)}",
                "order": "first_seen_at.desc",
                "limit": str(limit),
            },
        )
        return [_sender(row) for row in rows]

    async def mark_previews_filled(self, sender_id: str, at: datetime) -> None:
        await self._send(
            "PATCH",
            "/newsletter_senders",
            params={"id": f"eq.{sender_id}"},
            body={"previews_filled_at": _iso(at)},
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
                "preview_version": PREVIEW_RULES_VERSION,  # its item's preview is new (spec 060)
            },
        )

    # previews (spec 060) ------------------------------------------------------------------------

    async def preview_backlog(
        self, owner_id: str, version: int, limit: int
    ) -> list[tuple[str, str, str]]:
        """(item_id, html, subject) of bodies whose preview predates `version`, newest first."""
        rows = await self._send(
            "GET",
            "/newsletter_bodies",
            params={
                "select": "item_id,html,items(title)",
                "owner_id": f"eq.{owner_id}",
                "or": f"(preview_version.is.null,preview_version.lt.{version})",
                "order": "created_at.desc",
                "limit": str(limit),
            },
        )
        return [
            (row["item_id"], row["html"], (row.get("items") or {}).get("title") or "")
            for row in rows or []
        ]

    async def save_preview(
        self, item_id: str, description: str | None, version: int, keep_description: bool
    ) -> None:
        """Write the item's new preview (unless kept), then mark its body with `version`."""
        if not keep_description:
            await self._send(
                "PATCH",
                "/items",
                params={"id": f"eq.{item_id}", "platform": "eq.newsletter"},
                body={"description": description},
                prefer="return=minimal",
            )
        await self._send(
            "PATCH",
            "/newsletter_bodies",
            params={"item_id": f"eq.{item_id}"},
            body={"preview_version": version},
            prefer="return=minimal",
        )

    async def store_image(
        self,
        item_id: str,
        owner_id: str,
        number: int,
        data: bytes,
        content_type: str,
        content_id: str | None,
        size: tuple[int, int] | None = None,
    ) -> StoredImage:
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
        row: dict[str, Any] = {
            "item_id": item_id,
            "owner_id": owner_id,
            "storage_path": path,
            "content_id": content_id,
            "content_type": content_type[:200],
            "size_bytes": len(data),
        }
        if size is not None:
            row["width"], row["height"] = size
        rows = await self._send(
            "POST", "/newsletter_images", body=row, prefer="return=representation"
        )
        width, height = size if size is not None else (None, None)
        return StoredImage(rows[0]["id"], content_id, width, height)

    # featured pictures (spec 044) ---------------------------------------------------------------

    async def save_featured(
        self, item_id: str, owner_id: str, chosen: Sequence[Picture], at: datetime
    ) -> None:
        """Replace the letter's pictures with the chosen ones and mark it checked, even with none."""
        await self._send(
            "DELETE",
            "/newsletter_featured_images",
            params={"item_id": f"eq.{item_id}"},
            prefer="return=minimal",
        )
        if chosen:
            await self._send(
                "POST",
                "/newsletter_featured_images",
                body=[
                    {
                        "item_id": item_id,
                        "owner_id": owner_id,
                        "position": number,
                        "url": picture.url,
                        "image_id": picture.image_id,
                        "width": picture.width,
                        "height": picture.height,
                    }
                    for number, picture in enumerate(chosen, start=1)
                ],
                prefer="resolution=ignore-duplicates,return=minimal",
            )
        await self._send(
            "PATCH",
            "/newsletter_bodies",
            params={"item_id": f"eq.{item_id}"},
            body={"featured_checked_at": _iso(at)},
            prefer="return=minimal",
        )

    async def featured_backlog(
        self, owner_id: str, since: datetime, limit: int
    ) -> list[tuple[str, str]]:
        """Unchecked letters of approved senders, newest first (clarify Q4)."""
        rows = await self._send(
            "POST",
            "/rpc/featured_image_backlog",
            body={"p_owner": owner_id, "p_since": _iso(since), "p_limit": limit},
        )
        return [(row["item_id"], row["html"]) for row in rows or []]

    async def stored_images(self, item_ids: Sequence[str]) -> dict[str, list[StoredImage]]:
        found: dict[str, list[StoredImage]] = {item_id: [] for item_id in item_ids}
        if not item_ids:
            return found
        rows = await self._send(
            "GET",
            "/newsletter_images",
            params={
                "select": "id,item_id,content_id,width,height",
                "item_id": f"in.({','.join(item_ids)})",
                "order": "storage_path.asc",
            },
        )
        for row in rows:
            found.setdefault(row["item_id"], []).append(
                StoredImage(row["id"], row.get("content_id"), row.get("width"), row.get("height"))
            )
        return found

    # Gmail sync queue (spec 040) ----------------------------------------------------------------

    async def save_label_id(self, owner_id: str, label_id: str) -> None:
        await self.update_account(owner_id, {"label_id": label_id})

    async def pending_changes(
        self, owner_id: str, after: SyncChange | None = None, limit: int = 1000
    ) -> list[SyncChange]:
        """Queued changes, oldest first; `after` continues past the last row of a page."""
        params = {
            "select": "item_id,message_id,add_label,want_read,queued_at,attempts,leave_inbox",
            "owner_id": f"eq.{owner_id}",
            "order": "queued_at.asc,item_id.asc",
            "limit": str(limit),
        }
        if after is not None:
            when = f'"{after.queued_at}"'
            params["or"] = (
                f"(queued_at.gt.{when},and(queued_at.eq.{when},item_id.gt.{after.item_id}))"
            )
        rows = await self._send("GET", "/gmail_sync_changes", params=params)
        return [
            SyncChange(
                row["item_id"],
                row["message_id"],
                bool(row["add_label"]),
                row["want_read"],
                row["queued_at"],
                int(row["attempts"]),
                bool(row["leave_inbox"]),
            )
            for row in rows
        ]

    async def still_moving(self, owner_id: str) -> bool:
        """Whether the reader still wants newsletters moved, asked right before a move (spec 118)."""
        rows = await self._send(
            "GET",
            "/gmail_accounts",
            params={
                "select": "owner_id",
                "owner_id": f"eq.{owner_id}",
                "move_newsletters_since": "not.is.null",
            },
        )
        return bool(rows)

    async def oldest_newsletter(self, owner_id: str) -> datetime | None:
        """When the reader's oldest stored newsletter was sent, or None with none stored."""
        rows = await self._send(
            "GET",
            "/items",
            params={
                "select": "published_at",
                "owner_id": f"eq.{owner_id}",
                "platform": "eq.newsletter",
                "published_at": "not.is.null",
                "order": "published_at.asc",
                "limit": "1",
            },
        )
        return _when(rows[0]["published_at"]) if rows else None

    async def queue_inbox_moves(self, owner_id: str, since: str, message_ids: list[str]) -> int:
        """Queue the stored newsletters among these inbox messages and record the clear-out as done.
        The database matches them, and does nothing if the setting changed since `since`."""
        return int(
            await self._send(
                "POST",
                "/rpc/gmail_queue_inbox_moves",
                body={"p_owner": owner_id, "p_since": since, "p_message_ids": message_ids},
            )
        )

    async def finish_changes(self, owner_id: str, done: list[SyncChange]) -> None:
        """Remove applied rows, unless the app queued a newer wish for them meanwhile."""
        for start in range(0, len(done), _DONE_CHUNK):
            terms = ",".join(
                f'and(item_id.eq.{c.item_id},queued_at.eq."{c.queued_at}")'
                for c in done[start : start + _DONE_CHUNK]
            )
            await self._send(
                "DELETE",
                "/gmail_sync_changes",
                params={"owner_id": f"eq.{owner_id}", "or": f"({terms})"},
                prefer="return=minimal",
            )

    async def count_attempt(self, owner_id: str, change: SyncChange) -> bool:
        """Count a refusal. Returns True when the row was dropped after its last attempt."""
        match = {
            "owner_id": f"eq.{owner_id}",
            "item_id": f"eq.{change.item_id}",
            "queued_at": f"eq.{change.queued_at}",
        }
        if change.attempts + 1 >= MAX_ATTEMPTS:
            await self._send("DELETE", "/gmail_sync_changes", params=match, prefer="return=minimal")
            return True
        await self._send(
            "PATCH",
            "/gmail_sync_changes",
            params=match,
            body={"attempts": change.attempts + 1},
            prefer="return=minimal",
        )
        return False
