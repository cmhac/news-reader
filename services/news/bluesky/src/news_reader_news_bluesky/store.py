"""Database access for the news ingest, service role only (contracts/database.md)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Final, Protocol
from uuid import UUID, uuid4

from news_reader_worker_core import (
    PipelineErrorRecord,
    PostgrestStorage,
    RunStatus,
    RunSummary,
    Service,
)

from .rules import Rule
from .services import OutletLink

__all__ = [
    "Account",
    "DryRunStore",
    "NewsStore",
    "Outlet",
    "Pending",
    "PostgrestNewsStore",
    "ReadyStory",
    "StoredPost",
    "quoted_list",
]

CHUNK = 50


@dataclass(frozen=True)
class Account:
    """One readable row of `source_accounts` with its source's slug and domain."""

    id: str
    source_id: str
    source_slug: str
    domain: str
    did: str
    handle: str
    read_through: datetime | None = None
    next_read_at: datetime | None = None
    handle_checked_at: datetime | None = None
    consecutive_failures: int = 0
    failure_reported: bool = False
    created_at: datetime | None = None
    reread_requested_at: datetime | None = None
    links_counted_at: datetime | None = None


@dataclass(frozen=True)
class Outlet:
    """An outlet's registry entry (spec 124), paused ones included."""

    id: str
    name: str
    active: bool
    rules: tuple[Rule, ...]
    keep_other_sites: bool = False


@dataclass(frozen=True)
class ReadyStory:
    """A shared story to add or to give a picture, with its picture codes, commonest first."""

    id: str
    source_id: str
    url: str
    cids: tuple[str, ...]


@dataclass(frozen=True)
class Pending:
    uri: str
    account_id: str
    short_url: str
    first_seen_at: datetime
    attempts: int


@dataclass(frozen=True)
class StoredPost:
    """What `ingest_news_posts` did with one row."""

    uri: str
    item_id: str
    item_created: bool
    item_updated: bool
    post_created: bool


class _Unseen:
    """No post of the account's own was read this pass, so its picture is unknown."""

    def __repr__(self) -> str:
        return "UNSEEN"


UNSEEN: Final = _Unseen()
AVATAR_MAX = 2048


def clean_avatar(value: object) -> str | None:
    """A profile picture address the table accepts (https, at most 2,048 characters), else None."""
    if isinstance(value, str) and value.startswith("https://") and len(value) <= AVATAR_MAX:
        return value
    return None


class NewsStore(Protocol):
    async def list_accounts(self) -> list[Account]: ...
    async def stored_uris(self, uris: Sequence[str]) -> set[str]: ...
    async def existing_links(self, source_id: str, urls: Sequence[str]) -> set[str]: ...
    async def short_links(self, urls: Sequence[str]) -> dict[str, str]: ...
    async def save_short_link(self, url: str, resolved_url: str) -> None: ...
    async def list_pending(self) -> list[Pending]: ...
    async def add_pending(self, uri: str, account_id: str, short_url: str) -> None: ...
    async def bump_pending(self, uri: str, attempts: int) -> None: ...
    async def delete_pending(self, uris: Sequence[str]) -> None: ...
    async def outlets(self) -> list[Outlet]: ...
    async def count_links(self, rows: Sequence[dict[str, Any]]) -> None: ...
    async def links_counted(self, account_id: str, at: datetime) -> None: ...
    async def add_clear_domains(
        self, platforms: Sequence[str], publishing: Sequence[str]
    ) -> list[str]: ...
    async def listed_accounts(self) -> set[str]: ...
    async def shared_read_through(self) -> datetime | None: ...
    async def record_shares(self, rows: Sequence[dict[str, Any]]) -> None: ...
    async def ready_stories(self) -> list[ReadyStory]: ...
    async def add_shared_stories(self, rows: Sequence[dict[str, Any]]) -> int: ...
    async def save_shared_read(self, row: dict[str, Any]) -> None: ...
    async def prune_shares(self) -> None: ...
    async def short_link_services(self) -> dict[str, str]: ...
    async def outlet_short_links(self) -> list[OutletLink]: ...
    async def learn_service(
        self, source_id: str, host: str, link: str, general: bool, reread: bool
    ) -> None: ...
    async def save_outlet_link(self, row: OutletLink) -> None: ...
    async def skipped_links(self, account_id: str, site: str) -> list[str]: ...
    async def record_skipped(self, rows: Sequence[dict[str, Any]]) -> None: ...
    async def delete_skipped(self, uris: Sequence[str]) -> None: ...
    async def purge_skipped(self, before: datetime) -> None: ...
    async def request_reread(self, account_id: str, at: datetime) -> None: ...
    async def reread_done(self, account_id: str, started: datetime) -> None: ...
    async def ingest_posts(self, rows: Sequence[dict[str, Any]]) -> list[StoredPost]: ...
    async def account_read(
        self,
        account_id: str,
        at: datetime,
        read_through: datetime | None,
        last_item_at: datetime | None,
        avatar: object = UNSEEN,
    ) -> None: ...
    async def account_failed(
        self,
        account_id: str,
        consecutive_failures: int,
        next_read_at: datetime,
        failure_reported: bool,
    ) -> None: ...
    async def handle_checked(self, account_id: str, at: datetime) -> None: ...
    async def handle_mismatch(self, account_id: str, at: datetime) -> None: ...
    async def insert_account_run(self, row: dict[str, Any]) -> None: ...
    async def due_count_refresh(
        self, posted_since: datetime, read_before: datetime, limit: int
    ) -> list[str]: ...
    async def refresh_counts(self, rows: Sequence[dict[str, Any]]) -> int: ...
    async def create_run(self, service: Service, instance: str) -> UUID: ...
    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None: ...
    async def record_error(
        self,
        service: Service,
        fingerprint: str,
        error_type: str,
        top_frame: str,
        message: str,
        traceback: str,
    ) -> PipelineErrorRecord: ...
    async def mark_fired(self, fingerprint: str, at: datetime) -> None: ...
    async def fires_in_last_hour(self, now: datetime) -> int: ...
    async def service_is_stale(self, service: Service, now: datetime) -> bool: ...
    async def close(self) -> None: ...


def _iso(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat()


def _when(value: Any) -> datetime | None:
    return datetime.fromisoformat(value) if isinstance(value, str) and value else None


def quoted_list(values: Sequence[str]) -> str:
    """A PostgREST `in.(...)` list. Every value is quoted, so commas, colons and brackets in
    addresses are safe."""
    quoted = ('"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"' for value in values)
    return "in.(" + ",".join(quoted) + ")"


def _chunks(values: Sequence[str]) -> list[Sequence[str]]:
    return [values[start : start + CHUNK] for start in range(0, len(values), CHUNK)]


class PostgrestNewsStore(PostgrestStorage):
    # accounts -----------------------------------------------------------------------------------

    async def list_accounts(self) -> list[Account]:
        rows = await self._send(
            "GET",
            "/source_accounts",
            params={
                "select": "id,source_id,did,handle,read_through,next_read_at,handle_checked_at,"
                "consecutive_failures,failure_reported,created_at,reread_requested_at,"
                "links_counted_at,"
                "sources!inner(slug,domain,active)",
                "active": "is.true",
                "handle_mismatch_since": "is.null",
                "sources.active": "is.true",
                "order": "handle.asc",
            },
        )
        return [
            Account(
                id=row["id"],
                source_id=row["source_id"],
                source_slug=row["sources"]["slug"],
                domain=row["sources"]["domain"],
                did=row["did"],
                handle=row["handle"],
                read_through=_when(row.get("read_through")),
                next_read_at=_when(row.get("next_read_at")),
                handle_checked_at=_when(row.get("handle_checked_at")),
                consecutive_failures=row.get("consecutive_failures") or 0,
                failure_reported=bool(row.get("failure_reported")),
                created_at=_when(row.get("created_at")),
                reread_requested_at=_when(row.get("reread_requested_at")),
                links_counted_at=_when(row.get("links_counted_at")),
            )
            for row in rows
        ]

    async def _patch_account(self, account_id: str, body: dict[str, Any], **filters: str) -> None:
        await self._send(
            "PATCH", "/source_accounts", params={"id": f"eq.{account_id}", **filters}, body=body
        )

    async def account_read(
        self,
        account_id: str,
        at: datetime,
        read_through: datetime | None,
        last_item_at: datetime | None,
        avatar: object = UNSEEN,
    ) -> None:
        body: dict[str, Any] = {
            "last_success_at": _iso(at),
            "consecutive_failures": 0,
            "failure_reported": False,
            "next_read_at": None,
        }
        if avatar is not UNSEEN:
            body["avatar_url"] = clean_avatar(avatar)
        await self._patch_account(account_id, body)
        # Each point only ever moves forward, also when two passes overlap.
        for column, value in (("read_through", read_through), ("last_item_at", last_item_at)):
            if value is not None:
                stamp = _iso(value)
                await self._patch_account(
                    account_id,
                    {column: stamp},
                    **{"or": f'({column}.is.null,{column}.lt."{stamp}")'},
                )

    async def account_failed(
        self,
        account_id: str,
        consecutive_failures: int,
        next_read_at: datetime,
        failure_reported: bool,
    ) -> None:
        await self._patch_account(
            account_id,
            {
                "consecutive_failures": consecutive_failures,
                "next_read_at": _iso(next_read_at),
                "failure_reported": failure_reported,
            },
        )

    async def handle_checked(self, account_id: str, at: datetime) -> None:
        await self._patch_account(account_id, {"handle_checked_at": _iso(at)})

    async def handle_mismatch(self, account_id: str, at: datetime) -> None:
        await self._patch_account(account_id, {"handle_mismatch_since": _iso(at)})

    async def insert_account_run(self, row: dict[str, Any]) -> None:
        await self._send("POST", "/account_runs", body=row, prefer="return=minimal")

    # posts and items ----------------------------------------------------------------------------

    async def stored_uris(self, uris: Sequence[str]) -> set[str]:
        found: set[str] = set()
        for chunk in _chunks(uris):
            rows = await self._send(
                "GET", "/item_posts", params={"select": "uri", "uri": quoted_list(chunk)}
            )
            found.update(row["uri"] for row in rows)
        return found

    async def existing_links(self, source_id: str, urls: Sequence[str]) -> set[str]:
        found: set[str] = set()
        for chunk in _chunks(urls):
            rows = await self._send(
                "GET",
                "/items",
                params={
                    "select": "external_id",
                    "platform": "eq.news",
                    "source_id": f"eq.{source_id}",
                    "external_id": quoted_list(chunk),
                },
            )
            found.update(row["external_id"] for row in rows)
        return found

    async def ingest_posts(self, rows: Sequence[dict[str, Any]]) -> list[StoredPost]:
        stored: list[StoredPost] = []
        for start in range(0, len(rows), CHUNK):
            answer = await self._send(
                "POST", "/rpc/ingest_news_posts", body={"rows": list(rows[start : start + CHUNK])}
            )
            stored.extend(
                StoredPost(
                    uri=row["post_uri"],
                    item_id=row["news_item_id"],
                    item_created=bool(row["item_created"]),
                    item_updated=bool(row["item_updated"]),
                    post_created=bool(row["post_created"]),
                )
                for row in answer
            )
        return stored

    async def due_count_refresh(
        self, posted_since: datetime, read_before: datetime, limit: int
    ) -> list[str]:
        rows = await self._send(
            "GET",
            "/item_posts",
            params={
                "select": "uri",
                "posted_at": f"gte.{_iso(posted_since)}",
                "counts_read_at": f"lt.{_iso(read_before)}",
                "order": "counts_read_at.asc",
                "limit": str(limit),
            },
        )
        return [row["uri"] for row in rows]

    async def refresh_counts(self, rows: Sequence[dict[str, Any]]) -> int:
        answer = await self._send("POST", "/rpc/refresh_post_counts", body={"rows": list(rows)})
        return int(answer or 0)

    # short links --------------------------------------------------------------------------------

    async def short_links(self, urls: Sequence[str]) -> dict[str, str]:
        found: dict[str, str] = {}
        for chunk in _chunks(urls):
            rows = await self._send(
                "GET",
                "/short_links",
                params={"select": "url,resolved_url", "url": quoted_list(chunk)},
            )
            found.update({row["url"]: row["resolved_url"] for row in rows})
        return found

    async def save_short_link(self, url: str, resolved_url: str) -> None:
        await self._send(
            "POST",
            "/short_links",
            params={"on_conflict": "url"},
            body={"url": url, "resolved_url": resolved_url},
            prefer="resolution=ignore-duplicates,return=minimal",
        )

    async def list_pending(self) -> list[Pending]:
        rows = await self._send(
            "GET",
            "/pending_posts",
            params={
                "select": "uri,account_id,short_url,first_seen_at,attempts",
                "order": "first_seen_at.asc",
            },
        )
        return [
            Pending(
                row["uri"],
                row["account_id"],
                row["short_url"],
                datetime.fromisoformat(row["first_seen_at"]),
                row["attempts"],
            )
            for row in rows
        ]

    async def add_pending(self, uri: str, account_id: str, short_url: str) -> None:
        await self._send(
            "POST",
            "/pending_posts",
            params={"on_conflict": "uri"},
            body={"uri": uri, "account_id": account_id, "short_url": short_url},
            prefer="resolution=ignore-duplicates,return=minimal",
        )

    async def bump_pending(self, uri: str, attempts: int) -> None:
        await self._send(
            "PATCH",
            "/pending_posts",
            params={"uri": quoted_list([uri])},
            body={"attempts": attempts},
        )

    async def delete_pending(self, uris: Sequence[str]) -> None:
        for chunk in _chunks(uris):
            await self._send("DELETE", "/pending_posts", params={"uri": quoted_list(chunk)})

    # short-link services (spec 123) --------------------------------------------------------------

    async def short_link_services(self) -> dict[str, str]:
        """Every known service and whether it is one outlet's `own` or `general`."""
        rows = await self._send("GET", "/short_link_services", params={"select": "host,kind"})
        return {row["host"]: row["kind"] for row in rows}

    async def outlet_short_links(self) -> list[OutletLink]:
        rows = await self._send(
            "GET",
            "/outlet_short_links",
            params={"select": "source_id,host,state,links,asked_at,check_requested_at"},
        )
        return [
            OutletLink(
                row["source_id"],
                row["host"],
                row["state"],
                tuple(row["links"]),
                _when(row["asked_at"]),
                _when(row["check_requested_at"]),
            )
            for row in rows
        ]

    async def learn_service(
        self, source_id: str, host: str, link: str, general: bool, reread: bool
    ) -> None:
        await self._send(
            "POST",
            "/rpc/learn_short_link_service",
            body={
                "p_source_id": source_id,
                "p_host": host,
                "p_link": link,
                "p_general": general,
                "p_reread": reread,
            },
        )

    async def save_outlet_link(self, row: OutletLink) -> None:
        await self._send(
            "POST",
            "/outlet_short_links",
            params={"on_conflict": "source_id,host"},
            body={
                "source_id": row.source_id,
                "host": row.host,
                "state": row.state,
                "links": list(row.links),
                "asked_at": _iso(row.asked_at) if row.asked_at else None,
                "check_requested_at": None,
            },
            prefer="resolution=merge-duplicates,return=minimal",
        )

    async def skipped_links(self, account_id: str, site: str) -> list[str]:
        rows = await self._send(
            "GET",
            "/skipped_links",
            params={
                "select": "url",
                "account_id": f"eq.{account_id}",
                "site": f"eq.{site}",
                "order": "posted_at.desc",
                "limit": "20",
            },
        )
        return [row["url"] for row in rows]

    async def record_skipped(self, rows: Sequence[dict[str, Any]]) -> None:
        for start in range(0, len(rows), CHUNK):
            await self._send(
                "POST",
                "/skipped_links",
                params={"on_conflict": "uri"},
                body=list(rows[start : start + CHUNK]),
                prefer="resolution=merge-duplicates,return=minimal",
            )

    async def delete_skipped(self, uris: Sequence[str]) -> None:
        for chunk in _chunks(uris):
            await self._send("DELETE", "/skipped_links", params={"uri": quoted_list(chunk)})

    async def purge_skipped(self, before: datetime) -> None:
        await self._send("DELETE", "/skipped_links", params={"posted_at": f"lt.{_iso(before)}"})

    async def request_reread(self, account_id: str, at: datetime) -> None:
        await self._patch_account(account_id, {"reread_requested_at": _iso(at)})

    async def reread_done(self, account_id: str, started: datetime) -> None:
        """Clear the mark, unless it was set again after the read started."""
        await self._patch_account(
            account_id,
            {"reread_requested_at": None},
            reread_requested_at=f"lte.{_iso(started)}",
        )

    # the publication registry (spec 124) ---------------------------------------------------------

    async def outlets(self) -> list[Outlet]:
        rows = await self._send(
            "GET",
            "/sources",
            params={
                "select": "id,name,active,source_domains(host,section,belongs),"
                "source_settings(keep_other_sites)"
            },
        )
        return [
            Outlet(
                row["id"],
                row["name"],
                row["active"],
                tuple(
                    Rule(row["id"], rule["host"], rule["section"], rule["belongs"])
                    for rule in row["source_domains"]
                ),
                row["source_settings"]["keep_other_sites"],
            )
            for row in rows
        ]

    async def count_links(self, rows: Sequence[dict[str, Any]]) -> None:
        await self._send("POST", "/rpc/count_source_links", body={"rows": list(rows)})

    async def links_counted(self, account_id: str, at: datetime) -> None:
        await self._patch_account(account_id, {"links_counted_at": _iso(at)})

    async def add_clear_domains(
        self, platforms: Sequence[str], publishing: Sequence[str]
    ) -> list[str]:
        """Add the suggested sites that are clearly an outlet's own, and say which."""
        rows = await self._send(
            "POST",
            "/rpc/add_clear_domains",
            body={"p_platforms": list(platforms), "p_publishing": list(publishing)},
        )
        return [f"{row['address']} ({row['outlet']})" for row in rows]

    async def listed_accounts(self) -> set[str]:
        """Every outlet account, paused ones included: their shares are not other people's."""
        rows = await self._send("GET", "/source_accounts", params={"select": "did"})
        return {row["did"] for row in rows}

    async def shared_read_through(self) -> datetime | None:
        rows = await self._send(
            "GET",
            "/shared_reads",
            params={
                "select": "read_through",
                "read_through": "not.is.null",
                "order": "read_through.desc",
                "limit": "1",
            },
        )
        return _when(rows[0]["read_through"]) if rows else None

    async def record_shares(self, rows: Sequence[dict[str, Any]]) -> None:
        await self._send("POST", "/rpc/record_shares", body={"rows": list(rows)})

    async def ready_stories(self) -> list[ReadyStory]:
        rows = await self._send("POST", "/rpc/ready_stories", body={})
        return [
            ReadyStory(row["story_id"], row["source_id"], row["url"], tuple(row["cids"]))
            for row in rows
        ]

    async def add_shared_stories(self, rows: Sequence[dict[str, Any]]) -> int:
        """Add the stories, or fill the picture of those added before. How many are new."""
        answer = await self._send("POST", "/rpc/add_shared_stories", body={"rows": list(rows)})
        return sum(bool(row["item_created"]) for row in answer)

    async def save_shared_read(self, row: dict[str, Any]) -> None:
        await self._send("POST", "/shared_reads", body=row, prefer="return=minimal")

    async def prune_shares(self) -> None:
        await self._send("POST", "/rpc/prune_shares", body={})


class DryRunStore:
    """Reads go to the real store; nothing is written (spec US6). `ingest_posts` answers with an
    estimate from what is already stored."""

    def __init__(self, inner: NewsStore) -> None:
        self._inner = inner

    async def list_accounts(self) -> list[Account]:
        return await self._inner.list_accounts()

    async def stored_uris(self, uris: Sequence[str]) -> set[str]:
        return await self._inner.stored_uris(uris)

    async def existing_links(self, source_id: str, urls: Sequence[str]) -> set[str]:
        return await self._inner.existing_links(source_id, urls)

    async def short_links(self, urls: Sequence[str]) -> dict[str, str]:
        return await self._inner.short_links(urls)

    async def list_pending(self) -> list[Pending]:
        return await self._inner.list_pending()

    async def due_count_refresh(
        self, posted_since: datetime, read_before: datetime, limit: int
    ) -> list[str]:
        return await self._inner.due_count_refresh(posted_since, read_before, limit)

    async def ingest_posts(self, rows: Sequence[dict[str, Any]]) -> list[StoredPost]:
        known: dict[str, set[str]] = {}
        for source_id in {row["source_id"] for row in rows}:
            urls = [row["url"] for row in rows if row["source_id"] == source_id]
            known[source_id] = await self._inner.existing_links(source_id, urls)
        stored: list[StoredPost] = []
        for row in sorted(rows, key=lambda r: (r["posted_at"], r["uri"])):
            seen = known[row["source_id"]]
            new = row["url"] not in seen
            seen.add(row["url"])
            stored.append(StoredPost(row["uri"], "", new, not new, True))
        return stored

    async def refresh_counts(self, rows: Sequence[dict[str, Any]]) -> int:
        return len(rows)

    async def outlets(self) -> list[Outlet]:
        return await self._inner.outlets()

    async def count_links(self, rows: Sequence[dict[str, Any]]) -> None:
        return None

    async def links_counted(self, account_id: str, at: datetime) -> None:
        return None

    async def add_clear_domains(
        self, platforms: Sequence[str], publishing: Sequence[str]
    ) -> list[str]:
        return []

    async def listed_accounts(self) -> set[str]:
        return await self._inner.listed_accounts()

    async def shared_read_through(self) -> datetime | None:
        return await self._inner.shared_read_through()

    async def record_shares(self, rows: Sequence[dict[str, Any]]) -> None:
        return None

    async def ready_stories(self) -> list[ReadyStory]:
        return []

    async def add_shared_stories(self, rows: Sequence[dict[str, Any]]) -> int:
        return 0

    async def save_shared_read(self, row: dict[str, Any]) -> None:
        return None

    async def prune_shares(self) -> None:
        return None

    async def short_link_services(self) -> dict[str, str]:
        return await self._inner.short_link_services()

    async def outlet_short_links(self) -> list[OutletLink]:
        return await self._inner.outlet_short_links()

    async def skipped_links(self, account_id: str, site: str) -> list[str]:
        return await self._inner.skipped_links(account_id, site)

    async def learn_service(
        self, source_id: str, host: str, link: str, general: bool, reread: bool
    ) -> None:
        return None

    async def save_outlet_link(self, row: OutletLink) -> None:
        return None

    async def record_skipped(self, rows: Sequence[dict[str, Any]]) -> None:
        return None

    async def delete_skipped(self, uris: Sequence[str]) -> None:
        return None

    async def purge_skipped(self, before: datetime) -> None:
        return None

    async def request_reread(self, account_id: str, at: datetime) -> None:
        return None

    async def reread_done(self, account_id: str, started: datetime) -> None:
        return None

    async def save_short_link(self, url: str, resolved_url: str) -> None:
        return None

    async def add_pending(self, uri: str, account_id: str, short_url: str) -> None:
        return None

    async def bump_pending(self, uri: str, attempts: int) -> None:
        return None

    async def delete_pending(self, uris: Sequence[str]) -> None:
        return None

    async def account_read(
        self,
        account_id: str,
        at: datetime,
        read_through: datetime | None,
        last_item_at: datetime | None,
        avatar: object = UNSEEN,
    ) -> None:
        return None

    async def account_failed(
        self,
        account_id: str,
        consecutive_failures: int,
        next_read_at: datetime,
        failure_reported: bool,
    ) -> None:
        return None

    async def handle_checked(self, account_id: str, at: datetime) -> None:
        return None

    async def handle_mismatch(self, account_id: str, at: datetime) -> None:
        return None

    async def insert_account_run(self, row: dict[str, Any]) -> None:
        return None

    async def create_run(self, service: Service, instance: str) -> UUID:
        return uuid4()

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None:
        return None

    async def record_error(
        self,
        service: Service,
        fingerprint: str,
        error_type: str,
        top_frame: str,
        message: str,
        traceback: str,
    ) -> PipelineErrorRecord:
        return PipelineErrorRecord(
            fingerprint=fingerprint,
            service=service,
            error_type=error_type,
            top_frame=top_frame,
            message=message,
            traceback=traceback,
            occurrences=1,
        )

    async def mark_fired(self, fingerprint: str, at: datetime) -> None:
        return None

    async def fires_in_last_hour(self, now: datetime) -> int:
        return 0

    async def service_is_stale(self, service: Service, now: datetime) -> bool:
        return False

    async def close(self) -> None:
        await self._inner.close()
