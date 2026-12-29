"""Database access for the alerts worker, service role only (contracts/database.md)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Protocol

from news_reader_worker_core import PostgrestStorage
from news_reader_worker_core.storage import RunStorage

__all__ = ["AlertsStore", "Device", "Due", "PostgrestAlertsStore"]


@dataclass(frozen=True)
class Due:
    """A reader who is due an alert now, with their unread newsletter count."""

    owner_id: str
    unread: int
    badge: bool


@dataclass(frozen=True)
class Device:
    """A working device with an address (`alert_targets`)."""

    id: str
    owner_id: str
    platform: str
    endpoint: str
    p256dh: str | None = None
    auth: str | None = None


class AlertsStore(RunStorage, Protocol):
    async def due(self, now: datetime) -> list[Due]: ...
    async def targets(self, owners: Sequence[str]) -> list[Device]: ...
    async def record(self, owner_id: str, count: int, at: datetime) -> None: ...
    async def mark_failed(self, device_id: str, at: datetime) -> None: ...
    async def admins_due(self, now: datetime) -> list[str]: ...
    async def record_admins(self, at: datetime) -> None: ...
    async def close(self) -> None: ...


class PostgrestAlertsStore(PostgrestStorage):
    async def due(self, now: datetime) -> list[Due]:
        rows: list[dict[str, Any]] = (
            await self._send("POST", "/rpc/alerts_due", body={"p_now": now.isoformat()}) or []
        )
        return [Due(str(r["owner_id"]), int(r["unread"]), bool(r["badge"])) for r in rows]

    async def targets(self, owners: Sequence[str]) -> list[Device]:
        if not owners:
            return []
        rows: list[dict[str, Any]] = (
            await self._send("POST", "/rpc/alert_targets", body={"p_owners": list(owners)}) or []
        )
        return [
            Device(
                str(r["id"]),
                str(r["owner_id"]),
                str(r["platform"]),
                str(r["endpoint"]),
                r.get("p256dh"),
                r.get("auth"),
            )
            for r in rows
        ]

    async def record(self, owner_id: str, count: int, at: datetime) -> None:
        await self._send(
            "POST",
            "/rpc/record_alert",
            body={"p_owner": owner_id, "p_count": count, "p_at": at.isoformat()},
        )

    async def mark_failed(self, device_id: str, at: datetime) -> None:
        await self._send(
            "POST",
            "/rpc/mark_alert_device_failed",
            body={"p_id": device_id, "p_at": at.isoformat()},
        )

    async def admins_due(self, now: datetime) -> list[str]:
        """The administrators to tell that trending stories stopped working (spec 141)."""
        rows: list[dict[str, Any]] = (
            await self._send("POST", "/rpc/admin_alerts_due", body={"p_now": now.isoformat()}) or []
        )
        return [str(r["owner_id"]) for r in rows]

    async def record_admins(self, at: datetime) -> None:
        await self._send("POST", "/rpc/admin_alert_sent", body={"p_now": at.isoformat()})
