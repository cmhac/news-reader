"""A small PostgREST client for the reads and writes worker-core's storage does not offer."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

import httpx
from news_reader_worker_core import WorkerSettings, redact

__all__ = ["Rest", "RestError"]


class RestError(RuntimeError):
    """A REST call failed. The message never holds a secret."""


class Rest:
    def __init__(
        self, settings: WorkerSettings, transport: httpx.AsyncBaseTransport | None = None
    ) -> None:
        self._secrets = settings.secrets()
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
            raise RestError(redact(f"{method} {path} failed: {error!r}", self._secrets)) from None
        if response.is_error:
            detail = redact(response.text[:300], self._secrets)
            raise RestError(f"{method} {path} returned {response.status_code}: {detail}")
        return response.json() if response.content else None

    async def get(self, path: str, params: Mapping[str, str]) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = await self._send("GET", path, params=params)
        return rows

    async def post(
        self,
        path: str,
        body: Any,
        *,
        params: Mapping[str, str] | None = None,
        prefer: str | None = None,
    ) -> Any:
        return await self._send("POST", path, params=params, body=body, prefer=prefer)

    async def patch(self, path: str, params: Mapping[str, str], body: Any) -> None:
        await self._send("PATCH", path, params=params, body=body)

    async def aclose(self) -> None:
        await self._client.aclose()
