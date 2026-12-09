"""Anonymous, size-capped page and robots fetching. No credentials, no cookies kept."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from urllib.parse import urlsplit

import httpx

from .backoff import parse_retry_after
from .throttle import DomainThrottle
from .types import PermanentFetchError, TemporaryFetchError

READ_CAP = 256 * 1024
TEMPORARY_STATUSES = {408, 425, 429}


@dataclass(frozen=True)
class FetchedPage:
    url: str
    status: int
    text: str


def make_client(
    user_agent: str, transport: httpx.AsyncBaseTransport | None = None
) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        headers={"User-Agent": user_agent, "Accept": "text/html,application/xhtml+xml"},
        follow_redirects=True,
        max_redirects=5,
        timeout=httpx.Timeout(15.0, connect=5.0),
        transport=transport,
    )


async def read_capped(
    client: httpx.AsyncClient, url: str, require_html: bool, now: datetime | None = None
) -> FetchedPage:
    """GET `url`, reading at most READ_CAP bytes, classifying failures."""
    try:
        async with client.stream("GET", url) as response:
            status = response.status_code
            if status in TEMPORARY_STATUSES or status >= 500:
                retry_after = parse_retry_after(
                    response.headers.get("retry-after"), now or datetime.now(UTC)
                )
                raise TemporaryFetchError(f"HTTP {status}", retry_after)
            final_url = str(response.url)
            if status >= 400:
                return FetchedPage(final_url, status, "")
            kind = response.headers.get("content-type", "").lower()
            if require_html and "html" not in kind:
                raise PermanentFetchError(f"not HTML ({kind or 'no content type'})")
            body = bytearray()
            async for chunk in response.aiter_bytes():
                body.extend(chunk)
                if len(body) >= READ_CAP:
                    break
            text = bytes(body[:READ_CAP]).decode(response.encoding or "utf-8", errors="replace")
            return FetchedPage(final_url, status, text)
    except httpx.TooManyRedirects as error:
        raise PermanentFetchError("too many redirects") from error
    except httpx.UnsupportedProtocol as error:
        raise PermanentFetchError("unsupported protocol") from error
    except httpx.InvalidURL as error:
        raise PermanentFetchError("invalid URL") from error
    except httpx.HTTPError as error:
        raise TemporaryFetchError(f"{type(error).__name__}: {error}") from error
    finally:
        client.cookies.clear()


class PageFetcher:
    def __init__(self, client: httpx.AsyncClient, throttle: DomainThrottle) -> None:
        self._client = client
        self._throttle = throttle

    async def get(self, url: str) -> FetchedPage:
        await self._throttle.wait(urlsplit(url).netloc.lower())
        page = await read_capped(self._client, url, require_html=True)
        if page.status >= 400:
            raise PermanentFetchError(f"HTTP {page.status}")
        return page
