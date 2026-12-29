"""Bluesky's public, keyless AppView: the calls the news pipeline makes (spec 018 research R1, spec 141 research R1)."""

from __future__ import annotations

import asyncio
import time
from collections.abc import Mapping, Sequence
from datetime import datetime
from typing import Any

import httpx
from news_reader_worker_core import WorkerSettings

from .posts import when

__all__ = ["API_HOST", "BlueskyClient", "BlueskyError", "RateLimited", "user_agent"]

API_HOST = "public.api.bsky.app"
PAGE_SIZE = 100
POSTS_PER_CALL = 25
MAX_PAGES = 20
MAX_BYTES = 5 * 1024 * 1024
MAX_CONCURRENT = 4


class BlueskyError(Exception):
    """A Bluesky call failed. `status` is the HTTP status when there was one."""

    def __init__(self, message: str, status: int | None = None) -> None:
        super().__init__(message)
        self.status = status


class RateLimited(BlueskyError):
    """Bluesky asked us to slow down. `retry_after` is in seconds when it said how long."""

    def __init__(self, retry_after: float | None) -> None:
        super().__init__("Bluesky asked us to slow down (429)", 429)
        self.retry_after = retry_after


def user_agent(settings: WorkerSettings) -> str:
    return f"{settings.user_agent_name} (+{settings.user_agent_contact})"


def _retry_after(headers: Mapping[str, str], now: float) -> float | None:
    """Seconds to wait: `Retry-After` when given, else the time until `RateLimit-Reset`."""
    try:
        if headers.get("retry-after"):
            return max(0.0, float(headers["retry-after"]))
        if headers.get("ratelimit-reset"):
            return max(0.0, float(headers["ratelimit-reset"]) - now)
    except ValueError:
        pass
    return None


class BlueskyClient:
    def __init__(
        self,
        agent: str,
        timeout: float = 20.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._client = httpx.AsyncClient(
            base_url=f"https://{API_HOST}/xrpc",
            headers={"User-Agent": agent, "Accept": "application/json"},
            timeout=timeout,
            follow_redirects=False,
            transport=transport,
        )
        self._gate = asyncio.Semaphore(MAX_CONCURRENT)

    async def _get(self, method: str, params: Sequence[tuple[str, str]]) -> dict[str, Any]:
        async with self._gate:
            try:
                response = await self._client.get(f"/{method}", params=list(params))
            except httpx.TimeoutException:
                raise BlueskyError(f"{method} timed out") from None
            except httpx.HTTPError as error:
                raise BlueskyError(f"{method} failed: {type(error).__name__}") from None
        if response.status_code == 429:
            raise RateLimited(_retry_after(response.headers, time.time()))
        if response.is_error:
            raise BlueskyError(f"{response.status_code} from Bluesky", response.status_code)
        if len(response.content) > MAX_BYTES:
            raise BlueskyError(f"{method} answer is too large")
        try:
            body = response.json()
        except ValueError:
            body = None
        if not isinstance(body, dict):
            raise BlueskyError(f"{method} answer is not a JSON object", response.status_code)
        return body

    async def author_feed(
        self, did: str, since: datetime, most: int | None = None
    ) -> list[dict[str, Any]]:
        """The account's feed entries, newest first, back to `since` (whole pages; the caller
        filters by time). Stops at the first page whose oldest own post is older than `since`, or once `most` entries are read."""
        entries: list[dict[str, Any]] = []
        cursor: str | None = None
        for _ in range(MAX_PAGES):
            params = [
                ("actor", did),
                ("limit", str(PAGE_SIZE)),
                ("filter", "posts_and_author_threads"),
            ]
            if cursor:
                params.append(("cursor", cursor))
            body = await self._get("app.bsky.feed.getAuthorFeed", params)
            feed = body.get("feed")
            page = [e for e in feed if isinstance(e, dict)] if isinstance(feed, list) else []
            entries.extend(page)
            next_cursor = body.get("cursor")
            cursor = next_cursor if isinstance(next_cursor, str) and next_cursor else None
            own = [
                when(e["post"].get("indexedAt"))
                for e in page
                if e.get("reason") is None and isinstance(e.get("post"), dict)
            ]
            times = [t for t in own if t is not None]
            if most is not None and len(entries) >= most:
                return entries[:most]
            if cursor is None or not page or (times and min(times) < since):
                break
        return entries

    async def get_posts(self, uris: Sequence[str]) -> dict[str, dict[str, Any]]:
        """Post views by address. A deleted post is simply missing from the answer."""
        found: dict[str, dict[str, Any]] = {}
        for start in range(0, len(uris), POSTS_PER_CALL):
            chunk = uris[start : start + POSTS_PER_CALL]
            body = await self._get("app.bsky.feed.getPosts", [("uris", uri) for uri in chunk])
            posts = body.get("posts")
            for post in posts if isinstance(posts, list) else []:
                if isinstance(post, dict) and isinstance(post.get("uri"), str):
                    found[post["uri"]] = post
        return found

    async def resolve_handle(self, handle: str) -> str | None:
        """The DID a handle points at, or None when it does not resolve."""
        try:
            body = await self._get("com.atproto.identity.resolveHandle", [("handle", handle)])
        except RateLimited:
            raise
        except BlueskyError as error:
            if error.status == 400:
                return None
            raise
        did = body.get("did")
        return did if isinstance(did, str) and did else None

    async def get_profile(self, actor: str) -> dict[str, Any]:
        return await self._get("app.bsky.actor.getProfile", [("actor", actor)])

    async def recent_posts(self, did: str, limit: int) -> list[dict[str, Any]]:
        """The account's own newest posts, without reposts and replies to others."""
        body = await self._get(
            "app.bsky.feed.getAuthorFeed",
            [("actor", did), ("limit", str(limit)), ("filter", "posts_and_author_threads")],
        )
        feed = body.get("feed")
        return [
            e["post"]
            for e in (feed if isinstance(feed, list) else [])
            if isinstance(e, dict) and e.get("reason") is None and isinstance(e.get("post"), dict)
        ]

    async def trends(self) -> dict[str, Any]:
        """Bluesky's own list of trends, as it came. 25 is the most it gives."""
        return await self._get("app.bsky.unspecced.getTrends", [("limit", "25")])

    async def feed(self, uri: str, pages: int) -> list[dict[str, Any]]:
        """The posts of a feed, up to `pages` pages of 100."""
        entries: list[dict[str, Any]] = []
        cursor: str | None = None
        for _ in range(pages):
            params = [("feed", uri), ("limit", str(PAGE_SIZE))]
            if cursor:
                params.append(("cursor", cursor))
            body = await self._get("app.bsky.feed.getFeed", params)
            feed = body.get("feed")
            if not isinstance(feed, list):
                raise BlueskyError("getFeed answer has no posts")
            entries.extend(e for e in feed if isinstance(e, dict))
            following = body.get("cursor")
            cursor = following if isinstance(following, str) and following else None
            if cursor is None or not feed:
                break
        return entries

    async def aclose(self) -> None:
        await self._client.aclose()
