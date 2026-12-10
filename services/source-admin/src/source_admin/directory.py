"""Bluesky lookups for the admin tool, through the news pipeline's own client and rules.

The tool contacts only `public.api.bsky.app` (and the database); it never contacts a publisher.
"""

from __future__ import annotations

import asyncio
import os
from collections.abc import Awaitable, Callable
from typing import Protocol, TypeVar

import httpx
from news_reader_news_bluesky.api import BlueskyClient, BlueskyError
from news_reader_news_bluesky.identity import Identity, IdentityError, look_up, normalize

from . import __version__

__all__ = ["BlueskyDirectory", "Directory", "DirectoryError", "Identity", "IdentityError"]

T = TypeVar("T")
TIMEOUT_SECONDS = 15.0


class DirectoryError(Exception):
    """Bluesky could not be asked; nothing is known about the handle."""


class Directory(Protocol):
    def look_up(self, handle: str, domain: str) -> Identity: ...
    def resolve(self, handle: str) -> str | None: ...
    def handle_of(self, did: str) -> str | None: ...


def user_agent(contact: str | None = None) -> str:
    base = f"NewsReaderSourceAdmin/{__version__}"
    return f"{base} (+{contact})" if contact else base


class BlueskyDirectory:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._agent = user_agent(os.environ.get("SOURCE_ADMIN_CONTACT") or None)
        self._transport = transport

    def _ask(self, call: Callable[[BlueskyClient], Awaitable[T]]) -> T:
        async def run() -> T:
            client = BlueskyClient(self._agent, TIMEOUT_SECONDS, self._transport)
            try:
                return await call(client)
            finally:
                await client.aclose()

        try:
            return asyncio.run(run())
        except BlueskyError as error:
            raise DirectoryError(f"could not ask Bluesky: {error}") from None

    def look_up(self, handle: str, domain: str) -> Identity:
        """Raises IdentityError when the handle cannot be used."""
        return self._ask(lambda client: look_up(client, handle, domain))

    def resolve(self, handle: str) -> str | None:
        return self._ask(lambda client: client.resolve_handle(normalize(handle)))

    def handle_of(self, did: str) -> str | None:
        """The handle the account uses now, or None when the account is gone."""

        async def ask(client: BlueskyClient) -> str | None:
            try:
                profile = await client.get_profile(did)
            except BlueskyError as error:
                if error.status == 400:
                    return None
                raise
            name = profile.get("handle")
            return normalize(name) if isinstance(name, str) and name else None

        return self._ask(ask)
