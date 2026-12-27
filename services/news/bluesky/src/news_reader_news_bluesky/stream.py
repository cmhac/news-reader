"""New public Bluesky posts from Jetstream, read from a point in time up to now (spec 124,
research R1 and R2). Bluesky delivers at least once, so a post may come twice."""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from websockets.asyncio.client import connect
from websockets.exceptions import WebSocketException
from websockets.typing import Subprotocol

from .posts import when

__all__ = ["SERVERS", "PostStream", "StreamPost", "StreamRead"]

SERVERS = ("wss://jetstream.us-east.bsky.network", "wss://jetstream.us-west.bsky.network")
_PATH = "/xrpc/network.bsky.jetstream.subscribeEvents?collections=app.bsky.feed.post&kinds=commit"
_PROTOCOL = Subprotocol("xrpc.v1.json")
OPEN_SECONDS = 15.0
MAX_MESSAGE = 4 * 1024 * 1024


@dataclass(frozen=True)
class StreamPost:
    did: str
    at: datetime  # when Bluesky received it, which its author cannot choose
    record: dict[str, Any]


@dataclass
class StreamRead:
    """How far a read got. `error` is set when it stopped before reaching `until`, except when
    the time allowed ran out."""

    posts_read: int = 0
    first_at: datetime | None = None
    read_through: datetime | None = None
    caught_up: bool = False
    error: str | None = None


class PostStream:
    def __init__(
        self,
        user_agent: str,
        servers: Sequence[str] = SERVERS,
        *,
        silence: float = 15.0,
        monotonic: Callable[[], float] = time.monotonic,
    ) -> None:
        self._user_agent = user_agent
        self._servers = servers
        self._silence = silence
        self._monotonic = monotonic

    async def read(
        self,
        since: datetime,
        until: datetime,
        seconds: float,
        on_post: Callable[[StreamPost], None],
    ) -> StreamRead:
        """Pass every new post from `since` to `until` to `on_post`, for at most `seconds`. When a
        server fails, the next one carries on from the last post read. Bluesky drops a reader that
        falls behind on a long backlog, so this gives up only when every server in a row fails
        without delivering anything new."""
        result = StreamRead()
        stop = self._monotonic() + seconds
        tries = barren = 0
        while barren < len(self._servers) and self._monotonic() < stop:
            server = self._servers[tries % len(self._servers)]
            reached = result.read_through
            tries += 1
            try:
                await self._from(server, reached or since, until, stop, on_post, result)
                result.error = None
                break
            except (OSError, TimeoutError, WebSocketException, ValueError, KeyError) as error:
                result.error = type(error).__name__
                barren = barren + 1 if result.read_through == reached else 0
        return result

    async def _from(
        self,
        server: str,
        since: datetime,
        until: datetime,
        stop: float,
        on_post: Callable[[StreamPost], None],
        result: StreamRead,
    ) -> None:
        cursor = int(since.astimezone(UTC).timestamp() * 1_000_000)
        async with connect(
            f"{server}{_PATH}&cursor={cursor}",
            subprotocols=[_PROTOCOL],
            user_agent_header=self._user_agent,
            compression=None,
            open_timeout=OPEN_SECONDS,
            max_size=MAX_MESSAGE,
            close_timeout=1,  # with a backlog waiting, a polite goodbye never comes
            ping_interval=None,  # answers wait behind a long backlog; `silence` finds a dead server
        ) as socket:
            while (left := stop - self._monotonic()) > 0:
                try:
                    frame = await asyncio.wait_for(socket.recv(), min(left, self._silence))
                except TimeoutError:
                    if self._monotonic() >= stop:
                        return
                    raise
                payload = json.loads(frame)["payload"]
                at = when(payload.get("time"))
                if at is None:
                    continue
                result.first_at = result.first_at or at
                result.read_through = max(at, result.read_through or at)
                if payload.get("operation") == "create" and isinstance(payload.get("record"), dict):
                    result.posts_read += 1
                    on_post(StreamPost(payload["did"], at, payload["record"]))
                if at >= until:
                    result.caught_up = True
                    return
