"""The queue store: a protocol the run uses, and its PostgREST implementation.

Claims go through the `claim_due_enrichment` SQL function: exclusive across runs, one entry per
domain, with `next_attempt_at` pushed forward as a lease. A run that dies leaves `processing` rows
whose lease passes, so they become due again.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any, Protocol

import httpx

from .types import Entry

FAR_FUTURE = datetime(9999, 12, 31, tzinfo=UTC)
OPEN = "(pending,failed,processing)"


def iso(moment: datetime) -> str:
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


class QueueStore(Protocol):
    # Take up to `limit` due entries, at most one per domain, oldest first, bumping attempts.
    async def claim(self, limit: int, lease: timedelta, now: datetime) -> list[Entry]: ...

    # When the earliest open entry becomes due (None when nothing is waiting).
    async def next_due(self) -> datetime | None: ...

    # Push other open entries of `domain` that are due before `until` out to `until`.
    async def delay_siblings(self, domain: str, until: datetime, exclude_id: str) -> None: ...

    async def mark_done(
        self, entry: Entry, description: str | None, image_url: str | None
    ) -> None: ...

    async def mark_retry(self, entry: Entry, until: datetime, error: str) -> None: ...

    async def mark_failed(self, entry: Entry, error: str) -> None: ...

    # Give back a claimed entry that was not attempted (attempts go back down).
    async def release(self, entry: Entry, now: datetime) -> None: ...


class PostgrestQueueStore:
    def __init__(self, client: httpx.AsyncClient, base_url: str, service_key: str) -> None:
        self._client = client
        self._base = f"{base_url.rstrip('/')}/rest/v1"
        self._headers = {"apikey": service_key, "Authorization": f"Bearer {service_key}"}

    async def _get(self, table: str, params: dict[str, str]) -> list[dict[str, Any]]:
        response = await self._client.get(
            f"{self._base}/{table}", params=params, headers=self._headers
        )
        response.raise_for_status()
        rows: list[dict[str, Any]] = response.json()
        return rows

    async def _patch(
        self, table: str, params: dict[str, str], body: dict[str, Any]
    ) -> list[dict[str, Any]]:
        headers = {**self._headers, "Prefer": "return=representation"}
        response = await self._client.patch(
            f"{self._base}/{table}", params=params, json=body, headers=headers
        )
        response.raise_for_status()
        rows: list[dict[str, Any]] = response.json()
        return rows

    async def claim(self, limit: int, lease: timedelta, now: datetime) -> list[Entry]:
        """Claim through the database function: exclusive across runs, one entry per domain, with the
        lease and the attempt bump done in SQL. `now` is unused here (the database clock decides)."""
        response = await self._client.post(
            f"{self._base}/rpc/claim_due_enrichment",
            json={"max_rows": limit, "lease": f"{int(lease.total_seconds())} seconds"},
            headers=self._headers,
        )
        response.raise_for_status()
        rows: list[dict[str, Any]] = response.json()
        return [
            Entry(
                id=row["id"],
                item_id=row["item_id"],
                domain=row["domain"],
                attempts=row["attempts"],
                url=row["url"],
                description=row["description"],
                image_url=row["image_url"],
            )
            for row in rows
        ]

    async def next_due(self) -> datetime | None:
        rows = await self._get(
            "enrichment_queue",
            {
                "select": "next_attempt_at",
                "kind": "eq.open_graph",
                "status": f"in.{OPEN}",
                "next_attempt_at": f"lt.{iso(FAR_FUTURE)}",
                "order": "next_attempt_at.asc",
                "limit": "1",
            },
        )
        if not rows:
            return None
        return datetime.fromisoformat(rows[0]["next_attempt_at"])

    async def delay_siblings(self, domain: str, until: datetime, exclude_id: str) -> None:
        await self._patch(
            "enrichment_queue",
            {
                "domain": f"eq.{domain}",
                "id": f"neq.{exclude_id}",
                "kind": "eq.open_graph",
                "status": "in.(pending,failed)",
                "next_attempt_at": f"lt.{iso(until)}",
            },
            {"next_attempt_at": iso(until)},
        )

    async def mark_done(self, entry: Entry, description: str | None, image_url: str | None) -> None:
        if description is not None:
            await self._patch(
                "items",
                {"id": f"eq.{entry.item_id}", "or": "(description.is.null,description.eq.)"},
                {"description": description},
            )
        if image_url is not None:
            await self._patch(
                "items",
                {"id": f"eq.{entry.item_id}", "or": "(image_url.is.null,image_url.eq.)"},
                {"image_url": image_url},
            )
        await self._patch(
            "enrichment_queue",
            {"id": f"eq.{entry.id}"},
            {"status": "done", "last_error": None},
        )

    async def mark_retry(self, entry: Entry, until: datetime, error: str) -> None:
        await self._patch(
            "enrichment_queue",
            {"id": f"eq.{entry.id}"},
            {"status": "failed", "next_attempt_at": iso(until), "last_error": error[:2000]},
        )

    async def mark_failed(self, entry: Entry, error: str) -> None:
        await self._patch(
            "enrichment_queue",
            {"id": f"eq.{entry.id}"},
            {"status": "failed", "next_attempt_at": iso(FAR_FUTURE), "last_error": error[:2000]},
        )

    async def release(self, entry: Entry, now: datetime) -> None:
        await self._patch(
            "enrichment_queue",
            {"id": f"eq.{entry.id}"},
            {"status": "pending", "next_attempt_at": iso(now), "attempts": entry.attempts - 1},
        )
