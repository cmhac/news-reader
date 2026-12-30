"""Database access for the topics worker, service role only (data-model.md)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Protocol

import numpy as np
from news_reader_worker_core import PostgrestStorage
from news_reader_worker_core.storage import RunStorage
from numpy.typing import NDArray

from .stories import GroupChange, NewsVector, SectionMatch
from .trends import TrendArticle, TrendWork

__all__ = ["PostgrestTopicStore", "TopicStore", "WorkItem"]


@dataclass(frozen=True)
class WorkItem:
    id: str
    platform: str
    owner_id: str | None
    source_id: str | None
    feed_time: datetime
    title: str
    description: str | None
    failures: int = 0

    @property
    def text(self) -> str:
        return f"{self.title}. {self.description}" if self.description else self.title


def _time(value: str) -> datetime:
    return datetime.fromisoformat(value)


PAGE = 1000

CORRECTION_COLUMNS = (
    "item_id,section_index,model,model_version,old_main,old_second,picked_code,created_at"
)


class TopicStore(RunStorage, Protocol):
    async def queue(
        self, model: str, version: str, since: datetime, limit: int
    ) -> list[WorkItem]: ...
    async def bodies(self, ids: Sequence[str]) -> dict[str, str]: ...
    async def save_labels(self, rows: Sequence[dict[str, Any]]) -> None: ...
    async def save_sections(
        self, item_id: str, model: str, rows: Sequence[dict[str, Any]]
    ) -> None: ...
    async def save_vectors(self, rows: Sequence[dict[str, Any]]) -> None: ...
    async def recent_news(
        self, model: str, since: datetime
    ) -> tuple[list[NewsVector], dict[str, datetime]]: ...
    async def save_groups(
        self, model: str, version: str, changes: Sequence[GroupChange]
    ) -> int: ...
    async def save_section_matches(self, rows: Sequence[SectionMatch]) -> None: ...
    async def prune_vectors(self, before: datetime) -> None: ...
    async def trend_work(self, model: str) -> list[TrendWork]: ...
    async def news_vectors(
        self, model: str, ids: Sequence[str]
    ) -> dict[str, NDArray[np.float32]]: ...
    async def save_trends(self, rows: Sequence[dict[str, Any]], at: datetime) -> None: ...
    async def corrections(self, since: datetime) -> list[dict[str, Any]]: ...
    async def close(self) -> None: ...


class PostgrestTopicStore(PostgrestStorage):
    async def queue(self, model: str, version: str, since: datetime, limit: int) -> list[WorkItem]:
        rows: list[dict[str, Any]] = (
            await self._send(
                "POST",
                "/rpc/topic_work_queue",
                body={
                    "p_model": model,
                    "p_version": version,
                    "p_since": since.isoformat(),
                    "p_limit": limit,
                },
            )
            or []
        )
        return [
            WorkItem(
                str(r["id"]),
                str(r["platform"]),
                r.get("owner_id"),
                r.get("source_id"),
                _time(str(r["feed_time"])),
                str(r["title"]),
                r.get("description"),
                int(r.get("failures") or 0),
            )
            for r in rows
        ]

    async def bodies(self, ids: Sequence[str]) -> dict[str, str]:
        if not ids:
            return {}
        rows: list[dict[str, Any]] = (
            await self._send(
                "GET",
                "/newsletter_bodies",
                params={"select": "item_id,html", "item_id": f"in.({','.join(ids)})"},
            )
            or []
        )
        return {str(r["item_id"]): str(r["html"] or "") for r in rows}

    async def save_labels(self, rows: Sequence[dict[str, Any]]) -> None:
        if rows:
            await self._send(
                "POST",
                "/item_topics",
                params={"on_conflict": "item_id,model"},
                body=list(rows),
                prefer="resolution=merge-duplicates,return=minimal",
            )

    async def save_sections(self, item_id: str, model: str, rows: Sequence[dict[str, Any]]) -> None:
        await self._send(
            "DELETE",
            "/item_section_topics",
            params={"item_id": f"eq.{item_id}", "model": f"eq.{model}"},
        )
        if rows:
            await self._send(
                "POST", "/item_section_topics", body=list(rows), prefer="return=minimal"
            )

    async def save_vectors(self, rows: Sequence[dict[str, Any]]) -> None:
        if rows:
            await self._send(
                "POST",
                "/topic_vectors",
                params={"on_conflict": "item_id,model,section_index"},
                body=list(rows),
                prefer="resolution=merge-duplicates,return=minimal",
            )

    async def recent_news(
        self, model: str, since: datetime
    ) -> tuple[list[NewsVector], dict[str, datetime]]:
        """Every stored article since `since`. The API cuts a longer answer to its row limit without
        an error, so this asks for the rows after the last one until none come back (spec 143)."""
        rows: list[dict[str, Any]] = []
        after: dict[str, str] = {}
        while page := await self._send(
            "POST",
            "/rpc/topic_recent_news",
            params={"order": "item_id.asc", "limit": str(PAGE), **after},
            body={"p_model": model, "p_since": since.isoformat()},
        ):
            rows.extend(page)
            after = {"item_id": f"gt.{page[-1]['item_id']}"}
        items: list[NewsVector] = []
        first: dict[str, datetime] = {}
        for r in rows:
            group = r.get("group_id")
            items.append(
                NewsVector(
                    str(r["item_id"]),
                    r.get("source_id"),
                    _time(str(r["feed_time"])),
                    np.asarray(r["vector"], dtype=np.float32),
                    str(group) if group else None,
                )
            )
            if group and r.get("group_first_time"):
                first[str(group)] = _time(str(r["group_first_time"]))
        return items, first

    async def save_groups(self, model: str, version: str, changes: Sequence[GroupChange]) -> int:
        """Creates new groups and adds items; returns how many items were added."""
        added = 0
        for change in changes:
            group = change.group_id
            if group.startswith("new:"):
                created: list[dict[str, Any]] = await self._send(
                    "POST",
                    "/story_groups",
                    body={
                        "model": model,
                        "model_version": version,
                        "first_time": change.first_time.isoformat(),
                    },
                    prefer="return=representation",
                )
                group = str(created[0]["id"])
            else:
                await self._send(
                    "PATCH",
                    "/story_groups",
                    params={"id": f"eq.{group}"},
                    body={"first_time": change.first_time.isoformat()},
                    prefer="return=minimal",
                )
            rows = [
                {"group_id": group, "item_id": item, "model": model, "similarity": round(sim, 4)}
                for item, sim in change.added.items()
            ]
            await self._send(
                "POST",
                "/story_group_items",
                params={"on_conflict": "item_id,model"},
                body=rows,
                prefer="resolution=ignore-duplicates,return=minimal",
            )
            added += len(rows)
        return added

    async def save_section_matches(self, rows: Sequence[SectionMatch]) -> None:
        if rows:
            await self._send(
                "POST",
                "/story_group_sections",
                body=[
                    {
                        "group_id": r.group_id,
                        "item_id": r.item_id,
                        "section_index": r.section_index,
                        "owner_id": r.owner_id,
                        "similarity": round(r.similarity, 4),
                    }
                    for r in rows
                ],
                prefer="resolution=ignore-duplicates,return=minimal",
            )

    async def prune_vectors(self, before: datetime) -> None:
        await self._send(
            "DELETE", "/topic_vectors", params={"created_at": f"lt.{before.isoformat()}"}
        )

    async def trend_work(self, model: str) -> list[TrendWork]:
        """The trends on Bluesky's list now, with their articles that have a vector (spec 141)."""
        rows = await self._send("POST", "/rpc/trend_match_work", body={"p_model": model})
        return [
            TrendWork(
                str(r["trend_id"]),
                r["name"],
                _time(str(r["named_at"])),
                bool(r["open"]),
                tuple(
                    TrendArticle(str(i["item_id"]), i["source_id"], tuple(i["codes"]), i["main"])
                    for i in r["items"]
                ),
            )
            for r in rows or []
        ]

    async def news_vectors(self, model: str, ids: Sequence[str]) -> dict[str, NDArray[np.float32]]:
        out: dict[str, NDArray[np.float32]] = {}
        for start in range(0, len(ids), 100):
            rows = await self._send(
                "GET",
                "/topic_vectors",
                params={
                    "select": "item_id,vector",
                    "model": f"eq.{model}",
                    "section_index": "eq.-1",
                    "item_id": f"in.({','.join(ids[start : start + 100])})",
                },
            )
            for r in rows or []:
                out[str(r["item_id"])] = np.asarray(r["vector"], dtype=np.float32)
        return out

    async def save_trends(self, rows: Sequence[dict[str, Any]], at: datetime) -> None:
        await self._send(
            "POST",
            "/rpc/save_trend_matches",
            body={"p_rows": list(rows), "p_at": at.isoformat()},
            prefer="return=minimal",
        )

    async def corrections(self, since: datetime) -> list[dict[str, Any]]:
        """Wrong topic fixes on news items since `since`, oldest first, for retraining (research R8).

        Readers are left out: a row names the item, the model and the codes only. Fixes on
        newsletters never leave the reader's own labels: Google's Workspace user data policy bars
        using Gmail data to train a shared model, so they are filtered out here.
        """
        rows: list[dict[str, Any]] = (
            await self._send(
                "GET",
                "/topic_corrections",
                params={
                    "select": f"{CORRECTION_COLUMNS},items!inner(platform)",
                    "items.platform": "eq.news",
                    "created_at": f"gte.{since.isoformat()}",
                    "order": "created_at.asc",
                },
            )
            or []
        )
        return [{k: v for k, v in r.items() if k != "items"} for r in rows]
