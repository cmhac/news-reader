"""One run of the topics worker for one model (contracts/worker.md)."""

from __future__ import annotations

import logging
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol

import numpy as np

from .decode import Decoded
from .facets import facets
from .models import Kind, Labelled
from .rollup import rollup
from .sections import Section, split
from .store import TopicStore, WorkItem
from .stories import WINDOW, NewsVector, SectionVector, assign, match_sections
from .trends import match_trends

__all__ = ["Labeller", "ModelReport", "label_model"]

log = logging.getLogger("news_reader_topics")

BACKFILL_DAYS = 30
MAX_FAILURES = 5
VECTOR_DAYS = 7
BATCH = 64


class Labeller(Protocol):
    name: str
    story_cutoff: float

    @property
    def full_version(self) -> str: ...

    def label(self, texts: Sequence[str], kind: Kind) -> list[Labelled]: ...


@dataclass
class ModelReport:
    model: str
    labelled: int = 0
    no_topic: int = 0
    failed: int = 0
    sections: int = 0
    groups_items: int = 0
    section_matches: int = 0
    trends: int = 0
    problems: list[str] = field(default_factory=list)

    def render(self) -> str:
        return (
            f"topics {self.model}: {self.labelled} labelled, {self.no_topic} no topic, "
            f"{self.failed} failed, {self.sections} sections, {self.groups_items} story items, "
            f"{self.section_matches} newsletter matches, {self.trends} trends"
        )


def _vector(values: np.ndarray[Any, Any]) -> list[float]:
    return [round(float(v), 5) for v in values]


def _row(
    item: WorkItem, model: Labeller, decoded: Decoded | None, extra: list[str], now: datetime
) -> dict[str, Any]:
    return {
        "item_id": item.id,
        "model": model.name,
        "owner_id": item.owner_id if item.platform == "newsletter" else None,
        "status": "labelled" if decoded and decoded.main else "no_topic",
        "main_path": decoded.main if decoded else [],
        "second_path": decoded.second if decoded else None,
        "facets": extra,
        "model_version": model.full_version,
        "failures": 0,
        "labelled_at": now.isoformat(),
    }


def _failed(item: WorkItem, model: Labeller, now: datetime) -> dict[str, Any]:
    return {
        "item_id": item.id,
        "model": model.name,
        "owner_id": item.owner_id if item.platform == "newsletter" else None,
        "status": "failed",
        "main_path": [],
        "second_path": None,
        "facets": [],
        "model_version": model.full_version,
        "failures": min(item.failures + 1, MAX_FAILURES),
        "labelled_at": now.isoformat(),
    }


async def _match_trends(model: str, store: TopicStore, now: datetime) -> int:
    """All of Bluesky's trends are matched again when one of them has something new (spec 141).
    Saving nothing still tells the database that this worker looked."""
    work = await store.trend_work(model)
    rows: list[dict[str, Any]] = []
    if any(w.open for w in work):
        items = sorted({i.item_id for w in work for i in w.items})
        rows = match_trends(work, await store.news_vectors(model, items))
    await store.save_trends(rows, now)
    return len(rows)


async def label_model(
    model: Labeller,
    store: TopicStore,
    *,
    limit: int,
    days: int = BACKFILL_DAYS,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
) -> ModelReport:
    """Labels the model's queue, groups new news items, matches newsletter sections. Per-item
    failures are counted and retried later; a store failure raises to the caller."""
    report = ModelReport(model.name)
    started = now()
    items = await store.queue(model.name, model.full_version, started - timedelta(days=days), limit)
    news = [i for i in items if i.platform == "news"]
    letters = [i for i in items if i.platform == "newsletter"]
    labels: list[dict[str, Any]] = []
    vectors: list[dict[str, Any]] = []
    new_news: list[NewsVector] = []
    section_vectors: list[SectionVector] = []

    for start in range(0, len(news), BATCH):
        batch = news[start : start + BATCH]
        try:
            out = model.label([i.text for i in batch], "news")
        except Exception as error:  # noqa: BLE001 - counted, retried on a later run
            report.problems.append(f"news batch: {type(error).__name__}")
            labels.extend(_failed(i, model, started) for i in batch)
            report.failed += len(batch)
            continue
        for item, result in zip(batch, out, strict=True):
            d = result.decoded
            labels.append(
                _row(item, model, d, facets(item.text, [d.main, d.second or []]), started)
            )
            vectors.append(
                {
                    "item_id": item.id,
                    "model": model.name,
                    "section_index": -1,
                    "owner_id": None,
                    "vector": _vector(result.vector),
                    "created_at": started.isoformat(),
                }
            )
            new_news.append(NewsVector(item.id, item.source_id, item.feed_time, result.vector))

    bodies = await store.bodies([i.id for i in letters])
    for item in letters:
        try:
            html = bodies.get(item.id, "")
            sections = split(html) or [Section(0, item.text, item.title[:80], 1.0)]
            out = model.label([s.text for s in sections], "newsletter")
            issue = rollup([(r.decoded, s.weight) for r, s in zip(out, sections, strict=True)])
            full = " ".join(s.text for s in sections)
            extra = facets(full, [issue.main, issue.second or []] if issue else [])
            await store.save_sections(
                item.id,
                model.name,
                [
                    {
                        "item_id": item.id,
                        "model": model.name,
                        "owner_id": item.owner_id,
                        "section_index": s.index,
                        "anchor": s.anchor,
                        "main_path": r.decoded.main,
                        "second_path": r.decoded.second,
                        "weight": round(s.weight, 4),
                    }
                    for r, s in zip(out, sections, strict=True)
                ],
            )
        except Exception as error:  # noqa: BLE001 - counted, retried on a later run
            report.problems.append(f"newsletter: {type(error).__name__}")
            labels.append(_failed(item, model, started))
            report.failed += 1
            continue
        report.sections += len(sections)
        labels.append(_row(item, model, issue, extra, started))
        for r, s in zip(out, sections, strict=True):
            vectors.append(
                {
                    "item_id": item.id,
                    "model": model.name,
                    "section_index": s.index,
                    "owner_id": item.owner_id,
                    "vector": _vector(r.vector),
                    "created_at": started.isoformat(),
                }
            )
            if item.owner_id:
                section_vectors.append(
                    SectionVector(item.id, item.owner_id, s.index, item.feed_time, r.vector)
                )

    # Read before the labels are saved: a labelled item leaves the queue, so if this read fails the
    # next run tries the same items again (spec 143).
    recent: list[NewsVector] = []
    first: dict[str, datetime] = {}
    if new_news:
        recent, first = await store.recent_news(model.name, min(n.time for n in new_news) - WINDOW)

    await store.save_labels(labels)
    await store.save_vectors(vectors)
    report.labelled = sum(1 for r in labels if r["status"] == "labelled")
    report.no_topic = sum(1 for r in labels if r["status"] == "no_topic")

    if new_news:
        fresh = {n.item_id for n in new_news}
        recent = [r for r in recent if r.item_id not in fresh]
        changes = assign(new_news, recent, first, model.story_cutoff)
        report.groups_items = await store.save_groups(model.name, model.full_version, changes)
    if section_vectors:
        # Real group ids for the matches: read what is grouped now.
        since = min(s.time for s in section_vectors) - WINDOW
        grouped, _ = await store.recent_news(model.name, since)
        matches = match_sections(section_vectors, grouped, model.story_cutoff)
        await store.save_section_matches(matches)
        report.section_matches = len(matches)
    await store.prune_vectors(started - timedelta(days=VECTOR_DAYS))
    report.trends = await _match_trends(model.name, store, started)
    return report
