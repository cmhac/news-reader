"""Storage over Supabase's REST API (PostgREST) with the service role (research D1, D2)."""

from __future__ import annotations

import json
from collections.abc import Callable, Mapping, Sequence
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import httpx
from news_reader_contracts.generated.item_schema import Item

from .interfaces import (
    FeedRunEntry,
    FetchTarget,
    PipelineErrorRecord,
    RunStatus,
    RunSummary,
    Service,
)
from .redact import redact
from .settings import WorkerSettings
from .storage import ClaimedTarget, StorageError, TargetUpdate, item_key

__all__ = ["PostgrestStorage"]

_FOLLOW_INTERVAL_SECONDS = 600
_HOUR = timedelta(hours=1)
_MAX_IN_LIST_CHARS = 4000


def _iso(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat()


class PostgrestStorage:
    def __init__(
        self,
        settings: WorkerSettings,
        transport: httpx.AsyncBaseTransport | None = None,
        clock: Callable[[], datetime] | None = None,
    ) -> None:
        self._secrets = settings.secrets()
        self._clock = clock or (lambda: datetime.now(UTC))
        self._client = httpx.AsyncClient(
            base_url=f"{settings.supabase_url}/rest/v1",
            headers={
                "apikey": settings.service_key,
                "Authorization": f"Bearer {settings.service_key}",
            },
            timeout=settings.fetch_timeout_seconds,
            transport=transport,
        )

    async def _send(
        self,
        method: str,
        path: str,
        *,
        params: Mapping[str, str] | None = None,
        body: Any = None,
        prefer: str | None = None,
        allow_conflict: bool = False,
    ) -> Any:
        headers = {"Prefer": prefer} if prefer else {}
        try:
            response = await self._client.request(
                method, path, params=params, json=body, headers=headers
            )
        except httpx.HTTPError as error:
            raise StorageError(
                redact(f"{method} {path} failed: {error!r}", self._secrets)
            ) from None
        if allow_conflict and response.status_code == 409:
            return None
        if response.is_error:
            detail = redact(response.text[:300], self._secrets)
            raise StorageError(f"{method} {path} returned {response.status_code}: {detail}")
        return response.json() if response.content else None

    async def claim(self, kind: str, batch_size: int, lease_seconds: int) -> list[ClaimedTarget]:
        function = "claim_due_bluesky_follows" if kind == "bluesky" else "claim_due_feeds"
        rows = await self._send(
            "POST",
            f"/rpc/{function}",
            body={"batch_size": batch_size, "lease": f"{lease_seconds} seconds"},
        )
        if kind == "bluesky":
            return [
                ClaimedTarget(
                    target=FetchTarget(row["id"], row["did"], "bluesky"),
                    table="bluesky_follows",
                    source_id=None,
                    interval_seconds=_FOLLOW_INTERVAL_SECONDS,
                    consecutive_failures=row["consecutive_failures"],
                )
                for row in rows
            ]
        return [
            ClaimedTarget(
                target=FetchTarget(
                    row["id"], row["url"], row["kind"], row["etag"], row["last_modified"]
                ),
                table="feeds",
                source_id=row["source_id"],
                interval_seconds=row["poll_interval_seconds"],
                consecutive_failures=row["consecutive_failures"],
            )
            for row in rows
        ]

    async def _existing_keys(self, items: Sequence[Item]) -> set[tuple[str, ...]]:
        """Keys of items already stored. PostgREST cannot skip duplicates on the contract's partial
        unique indexes in bulk (a duplicate fails the whole request with 409), so look them up first."""
        quoted = [
            '"' + item.root.external_id.replace("\\", "\\\\").replace('"', '\\"') + '"'
            for item in items
        ]
        chunks: list[list[str]] = [[]]
        size = 0
        for value in quoted:
            if size + len(value) > _MAX_IN_LIST_CHARS and chunks[-1]:
                chunks.append([])
                size = 0
            chunks[-1].append(value)
            size += len(value) + 1
        found: set[tuple[str, ...]] = set()
        for chunk in chunks:
            rows = await self._send(
                "GET",
                "/items",
                params={
                    "select": "platform,source_id,owner_id,external_id",
                    "external_id": f"in.({','.join(chunk)})",
                },
            )
            for row in rows:
                if row["platform"] == "news":
                    found.add(("news", row["source_id"], row["external_id"]))
                elif row["platform"] == "newsletter":
                    found.add(("newsletter", row["owner_id"], row["external_id"]))
                else:
                    found.add(("bluesky", row["external_id"]))
        return found

    async def insert_items(self, items: Sequence[Item]) -> int:
        unique = {item_key(item): item for item in items}
        if not unique:
            return 0
        existing = await self._existing_keys(list(unique.values()))
        fresh = [item for key, item in unique.items() if key not in existing]
        if not fresh:
            return 0
        bodies = [item.root.model_dump(mode="json", exclude_none=True) for item in fresh]
        prefer = "resolution=ignore-duplicates,return=representation"
        stored = await self._send("POST", "/items", body=bodies, prefer=prefer, allow_conflict=True)
        if stored is not None:
            return len(stored)
        # Another worker stored one of them meanwhile: insert one at a time, ignoring repeats.
        added = 0
        for body in bodies:
            single = await self._send(
                "POST", "/items", body=body, prefer=prefer, allow_conflict=True
            )
            added += len(single) if single else 0
        return added

    async def update_target(self, claimed: ClaimedTarget, update: TargetUpdate) -> None:
        body: dict[str, Any] = {
            "next_poll_at": _iso(update.next_poll_at),
            "consecutive_failures": update.consecutive_failures,
        }
        if claimed.table == "feeds":
            if update.save_validators:
                body["etag"], body["last_modified"] = update.etag, update.last_modified
            if update.last_success_at:
                body["last_success_at"] = _iso(update.last_success_at)
            if update.last_item_at:
                body["last_item_at"] = _iso(update.last_item_at)
        else:
            if update.last_success_at:
                body["last_polled_at"] = _iso(update.last_success_at)
            if update.last_item_at:
                body["last_post_at"] = _iso(update.last_item_at)
        await self._send(
            "PATCH", f"/{claimed.table}", params={"id": f"eq.{claimed.target.id}"}, body=body
        )

    async def create_run(self, service: Service, instance: str) -> UUID:
        rows = await self._send(
            "POST",
            "/worker_runs",
            body={"service": service.value, "instance": instance},
            prefer="return=representation",
        )
        return UUID(rows[0]["id"])

    async def insert_feed_run(self, entry: FeedRunEntry) -> None:
        await self._send(
            "POST", "/feed_runs", body=entry.model_dump(mode="json", exclude_none=True)
        )

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None:
        await self._send(
            "PATCH",
            "/worker_runs",
            params={"id": f"eq.{run_id}"},
            body={
                "status": status.value,
                "finished_at": _iso(self._clock()),
                "items_seen": summary.items_seen,
                "items_written": summary.items_written,
                "error_summary": summary.error_summary,
            },
        )

    async def record_error(
        self,
        service: Service,
        fingerprint: str,
        error_type: str,
        top_frame: str,
        message: str,
        traceback: str,
    ) -> PipelineErrorRecord:
        row = await self._send(
            "POST",
            "/rpc/record_pipeline_error",
            body={
                "p_fingerprint": fingerprint,
                "p_service": service.value,
                "p_error_type": error_type,
                "p_top_frame": top_frame,
                "p_message": message,
                "p_traceback": traceback,
            },
        )
        return PipelineErrorRecord.model_validate_json(json.dumps(row))

    async def mark_fired(self, fingerprint: str, at: datetime) -> None:
        await self._send(
            "PATCH",
            "/pipeline_errors",
            params={"fingerprint": f"eq.{fingerprint}"},
            body={"last_fired_at": _iso(at)},
        )

    async def fires_in_last_hour(self, now: datetime) -> int:
        cutoff = _iso(now - _HOUR)
        rows = await self._send(
            "GET", "/pipeline_errors", params={"select": "id", "last_fired_at": f"gt.{cutoff}"}
        )
        return len(rows)

    async def service_is_stale(self, service: Service, now: datetime) -> bool:
        cutoff = _iso(now - _HOUR)
        oldest = await self._send(
            "GET",
            "/worker_runs",
            params={
                "select": "started_at",
                "service": f"eq.{service.value}",
                "order": "started_at.asc",
                "limit": "1",
            },
        )
        if not oldest or datetime.fromisoformat(oldest[0]["started_at"]) > now - _HOUR:
            return False
        recent = await self._send(
            "GET",
            "/worker_runs",
            params={
                "select": "id",
                "service": f"eq.{service.value}",
                "status": "eq.success",
                "finished_at": f"gt.{cutoff}",
                "limit": "1",
            },
        )
        return not recent

    async def close(self) -> None:
        await self._client.aclose()
