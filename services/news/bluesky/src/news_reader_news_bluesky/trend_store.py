"""Database access for the trends job, service role only (specs/141, contracts/database.md)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Protocol

from news_reader_worker_core import StorageError
from news_reader_worker_core.storage import RunStorage

from .store import Outlet, PostgrestNewsStore

__all__ = ["PostgrestTrendStore", "Stored", "TrendStore"]


@dataclass(frozen=True)
class Stored:
    created: int = 0
    linked: int = 0


class TrendStore(RunStorage, Protocol):
    async def outlets(self) -> list[Outlet]: ...
    async def outlet_accounts(self) -> dict[str, str]: ...
    async def short_link_services(self) -> dict[str, str]: ...
    async def short_links(self, urls: Sequence[str]) -> dict[str, str]: ...
    async def record_trends(self, rows: Sequence[dict[str, Any]], at: datetime) -> Stored: ...
    async def miss_trends(self, seen: Sequence[str], at: datetime) -> None: ...
    async def record_snapshots(self, rows: Sequence[dict[str, Any]], at: datetime) -> None: ...
    async def known_sites(self, hosts: Sequence[str]) -> set[str]: ...
    async def site_room(self) -> int: ...
    async def record_site(self, row: dict[str, Any]) -> str: ...
    async def record_pass(
        self, ok: bool, kind: str | None, error: str | None, mark: str | None, at: datetime
    ) -> str | None: ...
    async def close(self) -> None: ...


def _iso(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat()


class PostgrestTrendStore(PostgrestNewsStore):
    async def outlet_accounts(self) -> dict[str, str]:
        """Which outlet each listed Bluesky account belongs to."""
        rows = await self._send("GET", "/source_accounts", params={"select": "did,source_id"})
        return {row["did"]: row["source_id"] for row in rows}

    async def record_trends(self, rows: Sequence[dict[str, Any]], at: datetime) -> Stored:
        """One trend a call, so that a bad row costs one trend and not the pass."""
        created = linked = 0
        failed: StorageError | None = None
        for row in rows:
            try:
                answer = await self._send(
                    "POST", "/rpc/record_trends", body={"p_trends": [row], "p_at": _iso(at)}
                )
            except StorageError as error:
                failed = error
                continue
            created += answer[0]["items_created"]
            linked += answer[0]["items_linked"]
        if failed is not None:
            raise failed
        return Stored(created, linked)

    async def miss_trends(self, seen: Sequence[str], at: datetime) -> None:
        await self._send("POST", "/rpc/miss_trends", body={"p_seen": list(seen), "p_at": _iso(at)})

    async def record_snapshots(self, rows: Sequence[dict[str, Any]], at: datetime) -> None:
        """This check's numbers for every listed trend. Nothing saved before is changed."""
        await self._send(
            "POST", "/rpc/record_trend_snapshots", body={"p_rows": list(rows), "p_at": _iso(at)}
        )

    async def known_sites(self, hosts: Sequence[str]) -> set[str]:
        rows = await self._send("POST", "/rpc/found_sites_known", body={"p_hosts": list(hosts)})
        return {str(host) for host in rows or []}

    async def site_room(self) -> int:
        return int(await self._send("POST", "/rpc/found_site_room", body={}))

    async def record_site(self, row: dict[str, Any]) -> str:
        return str(await self._send("POST", "/rpc/record_found_site", body={"p_site": row}))

    async def record_pass(
        self, ok: bool, kind: str | None, error: str | None, mark: str | None, at: datetime
    ) -> str | None:
        """Records how the pass went. Answers what is wrong, which can also be something that only
        the database sees: a list that stands still, or articles nobody matches."""
        answer = await self._send(
            "POST",
            "/rpc/record_trend_pass",
            body={
                "p_ok": ok,
                "p_kind": kind,
                "p_error": error,
                "p_list_hash": mark,
                "p_at": _iso(at),
            },
        )
        return str(answer) if answer else None
