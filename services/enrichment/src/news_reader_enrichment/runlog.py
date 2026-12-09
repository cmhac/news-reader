"""Run log and error recording through PostgREST, shaped like the worker-core interfaces.

worker-core (spec 009) will provide its own implementations; this adapter keeps the worker
runnable until this feature is rebased onto it.
"""

from __future__ import annotations

import hashlib
import traceback
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

import httpx
from news_reader_worker_core import (
    FeedRunEntry,
    PipelineErrorRecord,
    RunStatus,
    RunSummary,
    Service,
)

from .store import iso


class PostgrestRunLogger:
    def __init__(self, client: httpx.AsyncClient, base_url: str, service_key: str) -> None:
        self._client = client
        self._base = f"{base_url.rstrip('/')}/rest/v1"
        self._headers = {"apikey": service_key, "Authorization": f"Bearer {service_key}"}

    async def _send(self, method: str, url: str, **kw: Any) -> Any:
        headers = {**self._headers, "Prefer": "return=representation"}
        response = await self._client.request(method, url, headers=headers, **kw)
        response.raise_for_status()
        return response.json()

    async def start_run(self, service: Service, instance: str) -> UUID:
        rows = await self._send(
            "POST",
            f"{self._base}/worker_runs",
            json={"service": service.value, "instance": instance},
        )
        return UUID(rows[0]["id"])

    async def log_feed_run(self, run_id: UUID, entry: FeedRunEntry) -> None:
        """Enrichment polls no feeds, so there is nothing to log per feed."""

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None:
        await self._send(
            "PATCH",
            f"{self._base}/worker_runs",
            params={"id": f"eq.{run_id}"},
            json={
                "status": status.value,
                "finished_at": iso(datetime.now(UTC)),
                "items_seen": summary.items_seen,
                "items_written": summary.items_written,
                "error_summary": summary.error_summary,
            },
        )


class PostgrestErrorHandler:
    def __init__(self, client: httpx.AsyncClient, base_url: str, service_key: str) -> None:
        self._client = client
        self._url = f"{base_url.rstrip('/')}/rest/v1/rpc/record_pipeline_error"
        self._headers = {"apikey": service_key, "Authorization": f"Bearer {service_key}"}

    async def handle(self, service: Service, error: BaseException) -> PipelineErrorRecord:
        frames = traceback.extract_tb(error.__traceback__)
        top = frames[-1] if frames else None
        top_frame = f"{top.filename.rsplit('/', 1)[-1]}:{top.name}" if top else "unknown"
        error_type = type(error).__name__
        fingerprint = hashlib.sha256(
            f"{service.value}|{error_type}|{top_frame}".encode()
        ).hexdigest()
        text = "".join(traceback.format_exception(error))
        response = await self._client.post(
            self._url,
            headers=self._headers,
            json={
                "p_fingerprint": fingerprint,
                "p_service": service.value,
                "p_error_type": error_type,
                "p_top_frame": top_frame,
                "p_message": str(error)[:2000],
                "p_traceback": text[:60000],
            },
        )
        response.raise_for_status()
        return PipelineErrorRecord.model_validate(response.json())
