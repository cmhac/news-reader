"""Queue enrichment for stored items (spec 014 FR-002, FR-003; research R4).

The fetchers decide which items need an Open Graph backfill (`enrichment_request`); this module
writes the `enrichment_queue` rows. Rows are inserted with ignore-duplicates on the table's
`(item_id, kind)` unique constraint, so repeating a call never creates a second row.
"""

from __future__ import annotations

from typing import Any

from news_reader_contracts.generated.item_schema import Item
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_news_fetchers import EnrichmentRequest, enrichment_request
from news_reader_worker_core import ClaimedTarget
from pydantic import ValidationError

from .rest import Rest

__all__ = ["Enqueuer", "needs_enrichment"]

_MAX_IN_LIST_CHARS = 4000
_IGNORE_DUPLICATES = "resolution=ignore-duplicates,return=representation"


def _raw(fields: dict[str, Any]) -> RawItem:
    return RawItem.model_validate(
        {
            "platform": "news",
            "external_id": fields["url"],
            "url": fields["url"],
            "title": "-",
            "description": fields.get("description") or None,
            "image_url": fields.get("image_url") or None,
        }
    )


def needs_enrichment(item: Item) -> EnrichmentRequest | None:
    news = item.root
    return enrichment_request(
        _raw({"url": news.url, "description": news.description, "image_url": news.image_url})
    )


def _quote(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


def _chunks(values: list[str]) -> list[list[str]]:
    chunks: list[list[str]] = [[]]
    size = 0
    for value in values:
        if size + len(value) > _MAX_IN_LIST_CHARS and chunks[-1]:
            chunks.append([])
            size = 0
        chunks[-1].append(value)
        size += len(value) + 1
    return chunks


def _row(item_id: str, request: EnrichmentRequest) -> dict[str, str]:
    return {"item_id": item_id, "kind": request.kind.value, "domain": request.domain}


class Enqueuer:
    def __init__(self, rest: Rest, *, dry_run: bool = False) -> None:
        self._rest = rest
        self._dry_run = dry_run
        self.queued_by_hook = 0
        self.queued_by_repair = 0

    async def _insert(self, rows: list[dict[str, str]]) -> int:
        stored = await self._rest.post(
            "/enrichment_queue",
            rows,
            params={"on_conflict": "item_id,kind"},
            prefer=_IGNORE_DUPLICATES,
        )
        return len(stored or [])

    async def after_store(self, claimed: ClaimedTarget, items: list[Item]) -> None:
        """worker-core's `after_store`: runs when a feed stored at least one new item."""
        wanted: dict[str, EnrichmentRequest] = {}
        for item in items:
            request = needs_enrichment(item)
            if request is not None:
                wanted[item.root.external_id] = request
        if not wanted:
            return
        if self._dry_run:
            self.queued_by_hook += len(wanted)
            return
        rows: list[dict[str, str]] = []
        for chunk in _chunks([_quote(external_id) for external_id in wanted]):
            found = await self._rest.get(
                "/items",
                {
                    "select": "id,external_id",
                    "source_id": f"eq.{claimed.source_id}",
                    "external_id": f"in.({','.join(chunk)})",
                },
            )
            rows += [
                _row(str(row["id"]), wanted[str(row["external_id"])])
                for row in found
                if str(row["external_id"]) in wanted
            ]
        if rows:
            self.queued_by_hook += await self._insert(rows)

    async def repair(self, limit: int = 200) -> int:
        """Queue incomplete news items that have no queue row (an earlier queueing failed)."""
        found = await self._rest.get(
            "/items",
            {
                "select": "id,url,description,image_url,enrichment_queue(id)",
                "platform": "eq.news",
                "or": "(description.is.null,image_url.is.null,description.eq.)",
                "enrichment_queue": "is.null",
                "order": "feed_time.desc",
                "limit": str(limit),
            },
        )
        rows: list[dict[str, str]] = []
        for row in found:
            try:
                request = enrichment_request(_raw(row))
            except ValidationError:
                continue
            if request is not None:
                rows.append(_row(str(row["id"]), request))
        if not rows:
            return 0
        queued = len(rows) if self._dry_run else await self._insert(rows)
        self.queued_by_repair += queued
        return queued
