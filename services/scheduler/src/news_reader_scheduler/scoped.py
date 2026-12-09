"""A storage wrapper that limits a pass to chosen sources and can run without writing.

It sits between worker-core's `run_pass` and its `PostgrestStorage`, so the scheduled path and the
manual path run the same pass. Without a selection and without dry-run it hands every call to the
inner storage and only records what the report needs.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Sequence
from dataclasses import dataclass, replace
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from news_reader_contracts.generated.item_schema import Item
from news_reader_worker_core import (
    ClaimedTarget,
    FeedRunEntry,
    FetchTarget,
    PipelineErrorRecord,
    RunStatus,
    RunSummary,
    Service,
    Storage,
    TargetUpdate,
    item_key,
)

from .report import FeedFailure, host_of
from .rest import Rest

__all__ = ["ScopedStorage", "Selection", "SelectionError"]

_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
_SLUG = re.compile(r"^[a-z0-9][a-z0-9-]*$")
_FEED_COLUMNS = "id,source_id,kind,url,etag,last_modified,poll_interval_seconds,consecutive_failures,next_poll_at"
_OK = {"success", "not_modified"}


class SelectionError(ValueError):
    """A chosen source does not exist or is inactive. `names` lists the bad values."""

    def __init__(self, names: list[str]) -> None:
        super().__init__("unknown or inactive source: " + ", ".join(names))
        self.names = names


@dataclass(frozen=True)
class Selection:
    names: tuple[str, ...] = ()
    force: bool = False
    dry_run: bool = False

    @property
    def scoped(self) -> bool:
        return bool(self.names)

    def __post_init__(self) -> None:
        if self.force and not self.names:
            raise ValueError("--force needs --sources or --sources-file")


def _stamp(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat()


class ScopedStorage:
    def __init__(
        self,
        inner: Storage,
        rest: Rest,
        selection: Selection,
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
    ) -> None:
        self._inner = inner
        self._rest = rest
        self._selection = selection
        self._now = now
        self._source_ids: list[str] = []
        self._claimed_ids: set[str] = set()
        self._urls: dict[str, str] = {}
        self._unsaved: set[str] = set()
        self.failures: list[FeedFailure] = []

    async def resolve(self) -> None:
        """Check every chosen name before anything is fetched."""
        if not self._selection.scoped:
            return
        ids = [n for n in self._selection.names if _UUID.match(n)]
        slugs = [n for n in self._selection.names if _SLUG.match(n) and n not in ids]
        bad = [n for n in self._selection.names if n not in slugs and n not in ids]
        found: dict[str, dict[str, object]] = {}
        for column, values in (("slug", slugs), ("id", ids)):
            if values:
                rows = await self._rest.get(
                    "/sources",
                    {"select": "id,slug,active", column: f"in.({','.join(values)})"},
                )
                for row in rows:
                    if row["active"]:
                        found[str(row[column])] = row
        bad += [n for n in slugs + ids if n not in found]
        if bad:
            raise SelectionError(bad)
        self._source_ids = sorted({str(row["id"]) for row in found.values()})

    # -- claim ----------------------------------------------------------
    async def claim(self, kind: str, batch_size: int, lease_seconds: int) -> list[ClaimedTarget]:
        if not self._selection.scoped and not self._selection.dry_run:
            live = await self._inner.claim(kind, batch_size, lease_seconds)
            self._urls.update({c.target.id: c.target.url for c in live})
            return live
        moment = self._now()
        params = {
            "select": _FEED_COLUMNS,
            "active": "eq.true",
            "kind": "in.(rss,atom,sitemap)",
            "order": "next_poll_at.asc.nullsfirst",
            "limit": str(batch_size),
        }
        if self._selection.scoped:
            params["source_id"] = f"in.({','.join(self._source_ids)})"
        if not self._selection.force:
            params["or"] = f"(next_poll_at.is.null,next_poll_at.lte.{_stamp(moment)})"
        if self._claimed_ids:
            params["id"] = f"not.in.({','.join(sorted(self._claimed_ids))})"
        rows = await self._rest.get("/feeds", params)
        self._claimed_ids.update(str(row["id"]) for row in rows)
        if rows and not self._selection.dry_run:
            await self._rest.patch(
                "/feeds",
                {"id": f"in.({','.join(str(row['id']) for row in rows)})"},
                {"next_poll_at": _stamp(moment + timedelta(seconds=lease_seconds))},
            )
        claimed = []
        for row in rows:
            self._urls[str(row["id"])] = str(row["url"])
            claimed.append(
                ClaimedTarget(
                    target=FetchTarget(
                        str(row["id"]),
                        str(row["url"]),
                        str(row["kind"]),
                        row["etag"],
                        row["last_modified"],
                    ),
                    table="feeds",
                    source_id=str(row["source_id"]),
                    interval_seconds=int(row["poll_interval_seconds"]),
                    consecutive_failures=int(row["consecutive_failures"]),
                )
            )
        return claimed

    # -- writes (skipped in dry-run) --------------------------------------
    async def insert_items(self, items: Sequence[Item]) -> int:
        if self._selection.dry_run:
            return len({item_key(item) for item in items})
        # worker-core's bulk insert sends rows without their empty fields, and PostgREST refuses
        # a batch whose rows have different keys ("All object keys must match", found on a real
        # database). Insert rows that share the same keys together until that is fixed there.
        groups: dict[frozenset[str], list[Item]] = {}
        for item in items:
            keys = frozenset(item.root.model_dump(mode="json", exclude_none=True))
            groups.setdefault(keys, []).append(item)
        try:
            return sum([await self._inner.insert_items(group) for group in groups.values()])
        except Exception:
            # worker-core still saves the feed's etag after a failed insert, which would make the
            # next poll answer "not modified" and lose these items. Keep the old validators.
            for item in items:
                feed_id = item.root.model_dump().get("feed_id")
                if feed_id:
                    self._unsaved.add(str(feed_id))
            raise

    async def update_target(self, claimed: ClaimedTarget, update: TargetUpdate) -> None:
        if self._selection.dry_run:
            return
        if claimed.target.id in self._unsaved:
            update = replace(update, save_validators=False)
        await self._inner.update_target(claimed, update)

    async def create_run(self, service: Service, instance: str) -> UUID:
        if self._selection.dry_run:
            return uuid4()
        return await self._inner.create_run(service, instance)

    async def insert_feed_run(self, entry: FeedRunEntry) -> None:
        if entry.status.value not in _OK:
            self.failures.append(
                FeedFailure(
                    feed_id=str(entry.feed_id),
                    host=host_of(self._urls.get(str(entry.feed_id), "")),
                    status=str(entry.http_status or entry.status.value),
                    message=entry.error_message or entry.status.value,
                )
            )
        if not self._selection.dry_run:
            await self._inner.insert_feed_run(entry)

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None:
        if not self._selection.dry_run:
            await self._inner.finish_run(run_id, status, summary)

    async def record_error(
        self,
        service: Service,
        fingerprint: str,
        error_type: str,
        top_frame: str,
        message: str,
        traceback: str,
    ) -> PipelineErrorRecord:
        if self._selection.dry_run:
            return PipelineErrorRecord(
                fingerprint=fingerprint,
                service=service,
                error_type=error_type,
                top_frame=top_frame,
                message=message[:2000],
                traceback=traceback[:60000],
                occurrences=1,
            )
        return await self._inner.record_error(
            service, fingerprint, error_type, top_frame, message, traceback
        )

    async def mark_fired(self, fingerprint: str, at: datetime) -> None:
        if not self._selection.dry_run:
            await self._inner.mark_fired(fingerprint, at)

    async def fires_in_last_hour(self, now: datetime) -> int:
        return 0 if self._selection.dry_run else await self._inner.fires_in_last_hour(now)

    async def service_is_stale(self, service: Service, now: datetime) -> bool:
        return (
            False if self._selection.dry_run else await self._inner.service_is_stale(service, now)
        )

    async def close(self) -> None:
        await self._inner.close()
