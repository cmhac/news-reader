"""Error handler: record, dedupe, and fire the Claude Code routine within its caps (FR-009 to FR-014)."""

from __future__ import annotations

import logging
import traceback as traceback_module
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime

import httpx

from .fingerprint import fingerprint
from .interfaces import PipelineErrorRecord, Service
from .redact import redact
from .settings import WorkerSettings
from .storage import RunStorage

__all__ = ["MAX_FIRES_PER_HOUR", "DbErrorHandler", "HttpRoutine", "Routine"]

log = logging.getLogger("news_reader_worker_core.errors")

MAX_FIRES_PER_HOUR = 5
MAX_ROUTINE_TEXT = 60_000
Routine = Callable[[str], Awaitable[None]]


class HttpRoutine:
    """Posts the text to the routine's fire endpoint. The URL and token never leave this object."""

    def __init__(
        self, url: str, token: str, transport: httpx.AsyncBaseTransport | None = None
    ) -> None:
        self._url = url
        self._token = token
        self._transport = transport

    async def __call__(self, text: str) -> None:
        async with httpx.AsyncClient(transport=self._transport, timeout=20) as client:
            response = await client.post(
                self._url, json={"text": text}, headers={"Authorization": f"Bearer {self._token}"}
            )
        response.raise_for_status()


class DbErrorHandler:
    """Implements the contract's `ErrorHandler`. `handle` never raises."""

    def __init__(
        self,
        storage: RunStorage,
        settings: WorkerSettings,
        routine: Routine | None = None,
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
    ) -> None:
        self._storage = storage
        self._secrets = settings.secrets()
        self._now = now
        self._may_fire = settings.routine_enabled
        if routine is None and settings.routine_url and settings.routine_token:
            routine = HttpRoutine(settings.routine_url, settings.routine_token)
        self._routine = routine

    async def handle(self, service: Service, error: BaseException) -> PipelineErrorRecord:
        fp = fingerprint(service, error)
        text = redact(
            "".join(traceback_module.format_exception(type(error), error, error.__traceback__)),
            self._secrets,
        )
        trace = text[-MAX_ROUTINE_TEXT:]
        message = redact(str(error), self._secrets)[:2000]
        try:
            record = await self._storage.record_error(
                service, fp.digest, fp.error_type, fp.top_frame, message, trace
            )
        except Exception as storage_error:  # noqa: BLE001 - handle() must never raise
            log.error("could not record error: %s", redact(repr(storage_error), self._secrets))
            return PipelineErrorRecord(
                fingerprint=fp.digest,
                service=service,
                error_type=fp.error_type,
                top_frame=fp.top_frame,
                message=message,
                traceback=trace,
                occurrences=1,
            )
        await self._maybe_fire(
            service, record, f"{service.value} {fp.error_type} {fp.top_frame}\n\n{trace}"
        )
        return record

    async def _maybe_fire(self, service: Service, record: PipelineErrorRecord, text: str) -> None:
        if not self._may_fire or self._routine is None:
            return
        try:
            now = self._now()
            fresh = (record.occurrences or 1) == 1
            if not fresh and not await self._storage.service_is_stale(service, now):
                return
            if await self._storage.fires_in_last_hour(now) >= MAX_FIRES_PER_HOUR:
                return
            await self._routine(text[-MAX_ROUTINE_TEXT:])
            await self._storage.mark_fired(record.fingerprint, now)
        except Exception as fire_error:  # noqa: BLE001 - a failed fire must not hide the original error
            log.error("could not fire routine: %s", redact(repr(fire_error), self._secrets))
