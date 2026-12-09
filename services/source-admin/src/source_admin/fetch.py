"""One polite fetch: identifiable user agent, timeout, size limit, no retries."""

from __future__ import annotations

import os
from dataclasses import dataclass

import httpx

from . import __version__

TIMEOUT_SECONDS = 15.0
MAX_BYTES = 5 * 1024 * 1024


def user_agent(contact: str | None = None) -> str:
    base = f"NewsReaderSourceAdmin/{__version__}"
    return f"{base} (+{contact})" if contact else base


def make_client(transport: httpx.BaseTransport | None = None) -> httpx.Client:
    contact = os.environ.get("SOURCE_ADMIN_CONTACT") or None
    return httpx.Client(
        headers={"User-Agent": user_agent(contact)},
        timeout=TIMEOUT_SECONDS,
        follow_redirects=True,
        max_redirects=3,
        transport=transport,
    )


@dataclass
class FetchResult:
    status: int | None
    content: bytes
    error: str | None


def fetch(client: httpx.Client, url: str, max_bytes: int = MAX_BYTES) -> FetchResult:
    try:
        with client.stream("GET", url) as response:
            if response.status_code >= 400:
                return FetchResult(response.status_code, b"", f"HTTP {response.status_code}")
            chunks: list[bytes] = []
            size = 0
            for chunk in response.iter_bytes():
                size += len(chunk)
                if size > max_bytes:
                    return FetchResult(response.status_code, b"", "response is over the size limit")
                chunks.append(chunk)
            return FetchResult(response.status_code, b"".join(chunks), None)
    except httpx.TimeoutException:
        return FetchResult(None, b"", "request timed out")
    except httpx.HTTPError as exc:
        return FetchResult(None, b"", f"request failed: {type(exc).__name__}")
