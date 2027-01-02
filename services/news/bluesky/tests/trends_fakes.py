"""Made-up trends, posts and outlets for the trends tests (spec 141). None of it is real."""

from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime, timedelta
from typing import Any

from bsky_fakes import NOW
from news_reader_news_bluesky.api import BlueskyError
from news_reader_news_bluesky.found_sites import Entry
from news_reader_news_bluesky.rules import Rule
from news_reader_news_bluesky.store import Outlet
from news_reader_news_bluesky.trend_store import Stored
from news_reader_worker_core.testing import FakeStorage

TRENDING = "did:plc:trending"


def listed(key: str = "1", name: str = "Harbor storm", **changes: Any) -> dict[str, Any]:
    return {
        "topic": key,
        "displayName": name,
        "link": f"/profile/{TRENDING}/feed/{key}",
        "startedAt": "2026-12-09T20:00:00.000Z",
        "postCount": 90,
        **changes,
    }


def card(url: str, title: str = "Storm hits the harbor", **changes: Any) -> dict[str, Any]:
    external = {"uri": url, "title": title, "description": "Rain all day", **changes}
    return {"$type": "app.bsky.embed.external#view", "external": external}


def author(who: str, hidden: bool = False) -> dict[str, Any]:
    labels = [{"val": "!no-unauthenticated"}] if hidden else []
    return {"did": f"did:plc:{who}", "handle": f"{who}.test", "labels": labels}


def post(
    who: str, embed: dict[str, Any] | None = None, *, ago: float = 10, hidden: bool = False
) -> dict[str, Any]:
    stamp = (NOW - timedelta(minutes=ago)).isoformat()
    view: dict[str, Any] = {
        "uri": f"at://did:plc:{who}/app.bsky.feed.post/{ago}",
        "author": author(who, hidden),
        "record": {"text": "words of a person", "createdAt": stamp},
        "indexedAt": stamp,
    }
    if embed:
        view["embed"] = embed
    return {"post": view}


def quote(
    who: str, quoted: dict[str, Any], *, media: bool = False, ago: float = 5, hidden: bool = False
) -> dict[str, Any]:
    """A post that quotes another one."""
    inner = quoted["post"]
    record = {
        "$type": "app.bsky.embed.record#viewRecord",
        "uri": inner["uri"],
        "author": inner["author"],
        "value": inner["record"],
        "embeds": [inner["embed"]] if "embed" in inner else [],
        "indexedAt": inner["indexedAt"],
    }
    embed: dict[str, Any] = {"$type": "app.bsky.embed.record#view", "record": record}
    if media:
        embed = {
            "$type": "app.bsky.embed.recordWithMedia#view",
            "record": {"record": record},
            "media": {"$type": "app.bsky.embed.images#view"},
        }
    return post(who, embed, ago=ago, hidden=hidden)


def outlet(n: int, active: bool = True) -> Outlet:
    return Outlet(f"src{n}", f"Outlet {n}", active, (Rule(f"src{n}", f"o{n}.test"),))


class FakeTrendsBluesky:
    def __init__(self, *trends: dict[str, Any]) -> None:
        self.answer: dict[str, Any] = {"trends": list(trends)}
        self.feeds: dict[str, list[dict[str, Any]]] = {}
        self.gone: set[str] = set()
        self.profiles: dict[str, dict[str, Any] | BlueskyError] = {}
        self.posts: list[dict[str, Any]] = []
        self.error: Exception | None = None
        self.asked: list[str] = []
        self.closed = False

    async def trends(self) -> dict[str, Any]:
        if self.error:
            raise self.error
        return self.answer

    async def feed(self, uri: str, pages: int) -> list[dict[str, Any]]:
        self.asked.append(uri)
        key = uri.rsplit("/", 1)[1]
        if key in self.gone:
            raise BlueskyError("400 from Bluesky", 400)
        return self.feeds.get(key, [])

    async def get_profile(self, actor: str) -> dict[str, Any]:
        self.asked.append(actor)
        found = self.profiles.get(actor, BlueskyError("400 from Bluesky", 400))
        if isinstance(found, BlueskyError):
            raise found
        return found

    async def recent_posts(self, did: str, limit: int) -> list[dict[str, Any]]:
        return self.posts

    async def aclose(self) -> None:
        self.closed = True


class FakeWikidata:
    def __init__(self, **entries: Entry) -> None:
        self.found = {host.replace("_", "."): entry for host, entry in entries.items()}
        self.error: Exception | None = None
        self.asked: list[list[str]] = []
        self.closed = False

    async def entries(self, hosts: Sequence[str]) -> dict[str, Entry]:
        self.asked.append(list(hosts))
        if self.error:
            raise self.error
        return self.found

    async def aclose(self) -> None:
        self.closed = True


class FakeTrendStore(FakeStorage):
    def __init__(self, *outlets: Outlet) -> None:
        super().__init__()
        self.registry = list(outlets)
        self.services: dict[str, str] = {}
        self.short: dict[str, str] = {}
        self.trends: list[dict[str, Any]] = []
        self.missed: list[list[str]] = []
        self.known: set[str] = set()
        self.room = 20
        self.sites: list[dict[str, Any]] = []
        self.snapshots: list[dict[str, Any]] = []
        self.states: list[str] = []
        self.passes: list[tuple[bool, str | None, str | None, str | None]] = []
        self.verdict: str | None = None

    async def outlets(self) -> list[Outlet]:
        self._maybe_fail("outlets")
        return self.registry

    async def outlet_accounts(self) -> dict[str, str]:
        return {f"did:plc:{o.id}": o.id for o in self.registry}

    async def short_link_services(self) -> dict[str, str]:
        return self.services

    async def short_links(self, urls: Sequence[str]) -> dict[str, str]:
        return {u: self.short[u] for u in urls if u in self.short}

    async def record_trends(self, rows: Sequence[dict[str, Any]], at: datetime) -> Stored:
        self.trends.extend(rows)
        linked = sum(len(r["articles"]) for r in rows)
        return Stored(sum(a["trusted"] for r in rows for a in r["articles"]), linked)

    async def record_snapshots(self, rows: Sequence[dict[str, Any]], at: datetime) -> None:
        self._maybe_fail("record_snapshots")
        self.snapshots.extend(rows)

    async def miss_trends(self, seen: Sequence[str], at: datetime) -> None:
        self.missed.append(list(seen))

    async def known_sites(self, hosts: Sequence[str]) -> set[str]:
        return self.known

    async def site_room(self) -> int:
        return self.room

    async def record_site(self, row: dict[str, Any]) -> str:
        self.sites.append(row)
        return self.states.pop(0) if self.states else "added"

    async def record_pass(
        self, ok: bool, kind: str | None, error: str | None, mark: str | None, at: datetime
    ) -> str | None:
        self._maybe_fail("record_pass")
        self.passes.append((ok, kind, error, mark))
        return error or self.verdict
