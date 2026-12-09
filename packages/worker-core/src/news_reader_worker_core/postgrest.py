"""Storage over Supabase's REST API (PostgREST) with the service role (research D1, D2)."""

from __future__ import annotations

import json
from collections.abc import Callable, Mapping, Sequence
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import httpx
from news_reader_contracts.generated.item_schema import Item

from .interfaces import PipelineErrorRecord, RunStatus, RunSummary, Service
from .redact import redact
from .settings import WorkerSettings
from .storage import StorageError

__all__ = ["PostgrestStorage"]

_HOUR = timedelta(hours=1)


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
        if response.is_error:
            detail = redact(response.text[:300], self._secrets)
            raise StorageError(f"{method} {path} returned {response.status_code}: {detail}")
        return response.json() if response.content else None

    async def insert_items(self, items: Sequence[Item]) -> int:
        """Store the batch through `insert_items_ignore`, which skips items already stored (PostgREST's own
        bulk insert fails the whole request with 409 on the contract's partial unique indexes) and
        returns only the new rows."""
        if not items:
            return 0
        rows = [item.root.model_dump(mode="json", exclude_none=True) for item in items]
        stored = await self._send("POST", "/rpc/insert_items_ignore", body={"rows": rows})
        return len(stored)

    async def create_run(self, service: Service, instance: str) -> UUID:
        rows = await self._send(
            "POST",
            "/worker_runs",
            body={"service": service.value, "instance": instance},
            prefer="return=representation",
        )
        return UUID(rows[0]["id"])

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
