"""Measure remote newsletter pictures politely (research R4).

Only pictures of senders the reader set to always load images are measured
(clarify Q3). Each picture is streamed until its header gives a size, never
more than ``MAX_BYTES``; nothing is stored but the address and the size.
"""

from __future__ import annotations

import asyncio
from collections.abc import Sequence
from http.cookiejar import CookieJar, DefaultCookiePolicy

import httpx

from .imagesize import image_size
from .settings import GmailSettings

__all__ = [
    "MAX_BYTES",
    "MAX_PER_LETTER",
    "PARALLEL",
    "RemoteMeasurer",
    "user_agent",
]

MAX_BYTES = 256 * 1024
MAX_PER_LETTER = 12
PARALLEL = 4
MAX_REDIRECTS = 3
PER_PICTURE_SECONDS = 5.0
PER_LETTER_SECONDS = 10.0

Size = tuple[int, int]


def user_agent(settings: GmailSettings) -> str:
    """The worker's user agent, the same shape as the news worker's."""
    worker = settings.worker
    return f"{worker.user_agent_name} (+{worker.user_agent_contact})"


def _no_cookies() -> CookieJar:
    return CookieJar(policy=DefaultCookiePolicy(allowed_domains=[]))


class RemoteMeasurer:
    """One HTTP client per run; ``measure`` handles one letter's pictures."""

    def __init__(
        self,
        agent: str,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
        per_picture_seconds: float = PER_PICTURE_SECONDS,
        per_letter_seconds: float = PER_LETTER_SECONDS,
    ) -> None:
        self._per_picture = per_picture_seconds
        self._per_letter = per_letter_seconds
        self._client = httpx.AsyncClient(
            headers={"User-Agent": agent, "Accept": "image/*"},
            cookies=_no_cookies(),
            follow_redirects=True,
            max_redirects=MAX_REDIRECTS,
            timeout=per_picture_seconds,
            transport=transport,
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def _one(self, url: str) -> Size | None:
        data = bytearray()
        async with self._client.stream("GET", url) as response:
            if response.status_code != 200:
                return None
            async for chunk in response.aiter_bytes():
                data.extend(chunk)
                size = image_size(bytes(data))
                if size is not None:
                    return size
                if len(data) >= MAX_BYTES:
                    return None
        return None

    async def _guarded(self, url: str, gate: asyncio.Semaphore) -> Size | None:
        async with gate:
            try:
                return await asyncio.wait_for(self._one(url), self._per_picture)
            except (httpx.HTTPError, TimeoutError):
                return None

    async def measure(self, urls: Sequence[str]) -> dict[str, Size]:
        """Sizes of the first ``MAX_PER_LETTER`` pictures that answered in time."""
        chosen = list(dict.fromkeys(urls))[:MAX_PER_LETTER]
        if not chosen:
            return {}
        gate = asyncio.Semaphore(PARALLEL)
        tasks = [asyncio.create_task(self._guarded(url, gate)) for url in chosen]
        await asyncio.wait(tasks, timeout=self._per_letter)
        sizes: dict[str, Size] = {}
        for url, task in zip(chosen, tasks, strict=True):
            if not task.done():
                task.cancel()
                continue
            size = task.result()
            if size is not None:
                sizes[url] = size
        await asyncio.gather(*tasks, return_exceptions=True)
        return sizes
