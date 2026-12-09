"""The catalogue interface and the in-memory fake used by tests.

Both implementations write only the fields this tool owns. Poll state (etag, last
success, failures) belongs to the poller and is never overwritten by an upsert.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Protocol

from news_reader_contracts.generated.feed_schema import Feed
from news_reader_contracts.generated.source_schema import Source


class CatalogueError(Exception):
    """A catalogue operation failed (unknown row, HTTP error)."""


class ConfigError(Exception):
    """The operator's environment is not set up for catalogue commands."""


class Catalogue(Protocol):
    def list_sources(self) -> list[Source]: ...
    def get_source(self, slug: str) -> Source | None: ...
    def upsert_source(self, source: Source) -> Source: ...
    def delete_source(self, source_id: str) -> None: ...
    def count_items(self, source_id: str) -> int: ...
    def list_feeds(self, source_id: str) -> list[Feed]: ...
    def upsert_feed(self, feed: Feed) -> Feed: ...
    def delete_feed(self, feed_id: str) -> None: ...


def now_iso() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


class MemoryCatalogue:
    """In-memory catalogue. `items` maps source id to a stored item count."""

    def __init__(self) -> None:
        self._sources: dict[str, Source] = {}
        self._feeds: dict[str, Feed] = {}
        self.items: dict[str, int] = {}

    def list_sources(self) -> list[Source]:
        return sorted(self._sources.values(), key=lambda s: s.slug)

    def get_source(self, slug: str) -> Source | None:
        return next((s for s in self._sources.values() if s.slug == slug), None)

    def upsert_source(self, source: Source) -> Source:
        existing = self.get_source(source.slug)
        merged = source.model_copy(
            update={
                "id": existing.id if existing else str(uuid.uuid4()),
                "created_at": existing.created_at if existing else now_iso(),
                "active": True if source.active is None else source.active,
            }
        )
        self._sources[merged.id or ""] = merged
        return merged

    def delete_source(self, source_id: str) -> None:
        if source_id not in self._sources:
            raise CatalogueError(f"unknown source {source_id}")
        del self._sources[source_id]
        self._feeds = {k: f for k, f in self._feeds.items() if f.source_id != source_id}
        self.items.pop(source_id, None)

    def count_items(self, source_id: str) -> int:
        return self.items.get(source_id, 0)

    def list_feeds(self, source_id: str) -> list[Feed]:
        return sorted(
            (f for f in self._feeds.values() if f.source_id == source_id), key=lambda f: f.url
        )

    def upsert_feed(self, feed: Feed) -> Feed:
        if feed.source_id not in self._sources:
            raise CatalogueError(f"unknown source {feed.source_id}")
        existing = next(
            (
                f
                for f in self._feeds.values()
                if f.source_id == feed.source_id and f.url == feed.url
            ),
            None,
        )
        written = {
            "kind": feed.kind,
            "active": True if feed.active is None else feed.active,
            "poll_interval_seconds": feed.poll_interval_seconds or 300,
        }
        if existing:
            merged = existing.model_copy(update=written)
        else:
            merged = feed.model_copy(
                update={
                    **written,
                    "id": str(uuid.uuid4()),
                    "created_at": now_iso(),
                    "consecutive_failures": 0,
                }
            )
        self._feeds[merged.id or ""] = merged
        return merged

    def delete_feed(self, feed_id: str) -> None:
        if feed_id not in self._feeds:
            raise CatalogueError(f"unknown feed {feed_id}")
        del self._feeds[feed_id]

    def set_poll_state(self, feed_id: str, **state: object) -> None:
        """Test helper standing in for the poller."""
        if feed_id not in self._feeds:
            raise CatalogueError(f"unknown feed {feed_id}")
        self._feeds[feed_id] = self._feeds[feed_id].model_copy(update=state)
