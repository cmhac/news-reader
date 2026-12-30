"""Labelling passes against the local Supabase stack: the worker's writes as the service role land
in the spec 113 tables, newsletter rows carry their reader, and a new article is compared with
more recent articles than one API answer holds (spec 143).

Skips when the stack is not running (`supabase start`). The model is the fake labeller; the
database is real, with this branch's migrations. All text is invented.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest
from news_reader_topics.run import label_model
from news_reader_topics.store import PostgrestTopicStore
from news_reader_worker_core import WorkerSettings
from topics_fakes import FakeLabeller, unit

pytestmark = pytest.mark.integration

PATH = ["11000000", "20000574"]


def _local_status() -> dict[str, str] | None:
    if shutil.which("supabase") is None:
        return None
    try:
        out = subprocess.run(
            ["supabase", "status", "-o", "json"],
            capture_output=True,
            text=True,
            check=True,
            timeout=30,
        ).stdout
        status: dict[str, str] = json.loads(out)
    except (subprocess.SubprocessError, json.JSONDecodeError, OSError):
        return None
    return status


STATUS = _local_status()
needs_stack = pytest.mark.skipif(
    STATUS is None, reason="local Supabase stack is not running (supabase start)"
)


async def one(http: httpx.AsyncClient, table: str, row: dict[str, Any]) -> dict[str, Any]:
    response = await http.post(f"/{table}", json=row, headers={"Prefer": "return=representation"})
    assert response.status_code == 201, response.text
    stored: dict[str, Any] = response.json()[0]
    return stored


async def rows(http: httpx.AsyncClient, table: str, **params: str) -> list[dict[str, Any]]:
    response = await http.get(f"/{table}", params=params)
    response.raise_for_status()
    found: list[dict[str, Any]] = response.json()
    return found


@needs_stack
async def test_one_pass_writes_labels_sections_and_story_groups() -> None:
    assert STATUS is not None
    tag = f"it-topics-{uuid.uuid4().hex[:8]}"
    settings = WorkerSettings.from_env(
        {
            "SUPABASE_URL": STATUS["API_URL"],
            "SUPABASE_SECRET_KEY": STATUS["SECRET_KEY"],
            "POLLER_CONTACT": "https://example.org",
            "WORKER_INSTANCE": tag,
        }
    )
    service = {"apikey": settings.service_key, "Authorization": f"Bearer {settings.service_key}"}
    now = datetime.now(UTC)
    async with (
        httpx.AsyncClient(base_url=f"{settings.supabase_url}/rest/v1", headers=service) as http,
        httpx.AsyncClient(base_url=f"{STATUS['API_URL']}/auth/v1", headers=service) as auth,
    ):
        made = await auth.post(
            "/admin/users", json={"email": f"{tag}@example.test", "email_confirm": True}
        )
        made.raise_for_status()
        reader = str(made.json()["id"])
        sources = [
            await one(
                http,
                "sources",
                {
                    "slug": f"{tag}-{n}",
                    "name": f"Outlet {n}",
                    "homepage_url": f"https://{tag}-{n}.test/",
                    "domain": f"{tag}-{n}.test",
                    "paywalled": False,
                },
            )
            for n in (1, 2)
        ]
        try:
            news = [
                await one(
                    http,
                    "items",
                    {
                        "platform": "news",
                        "external_id": f"{tag}-news-{n}",
                        "url": f"https://{tag}-{n}.test/story",
                        "title": "Council race heads to a runoff vec:same",
                        "source_id": source["id"],
                        "feed_time": (now - timedelta(minutes=10 * n)).isoformat(),
                    },
                )
                for n, source in enumerate(sources, 1)
            ]
            sender = await one(
                http,
                "newsletter_senders",
                {
                    "owner_id": reader,
                    "address": f"news@{tag}.test",
                    "detected_as": "other",
                    "status": "approved",
                },
            )
            letter = await one(
                http,
                "items",
                {
                    "platform": "newsletter",
                    "external_id": f"{tag}-letter",
                    "url": f"https://{tag}.test/letter",
                    "title": "This week in the city",
                    "owner_id": reader,
                    "sender_id": sender["id"],
                    "feed_time": (now - timedelta(minutes=5)).isoformat(),
                },
            )
            html = "<h2>The runoff</h2><p>" + "The count went on late into the night. " * 8
            html += (
                "</p><h2>Weekend picks</h2><p>" + "Three gallery openings downtown. " * 8 + "</p>"
            )
            await one(
                http,
                "newsletter_bodies",
                {
                    "item_id": letter["id"],
                    "owner_id": reader,
                    "html": html,
                    "size_bytes": len(html),
                },
            )

            report = await label_model(
                FakeLabeller(path=PATH, dim=8), PostgrestTopicStore(settings), limit=500
            )
            assert report.failed == 0 and report.labelled >= 3

            ids = ",".join(i["id"] for i in [*news, letter])
            labels = await rows(http, "item_topics", item_id=f"in.({ids})", select="*")
            assert len(labels) == 3
            assert {tuple(lab["main_path"]) for lab in labels} == {tuple(PATH)}
            by_item = {lab["item_id"]: lab for lab in labels}
            assert by_item[letter["id"]]["owner_id"] == reader
            assert all(by_item[i["id"]]["owner_id"] is None for i in news)

            sections = await rows(
                http, "item_section_topics", item_id=f"eq.{letter['id']}", select="*"
            )
            assert len(sections) >= 2 and {s["owner_id"] for s in sections} == {reader}

            members = await rows(
                http,
                "story_group_items",
                item_id=f"in.({','.join(i['id'] for i in news)})",
                select="*",
            )
            assert len(members) == 2 and len({m["group_id"] for m in members}) == 1
        finally:
            await http.delete("/items", params={"external_id": f"like.{tag}-*"})
            await http.delete("/sources", params={"slug": f"like.{tag}-*"})
            await auth.delete(f"/admin/users/{reader}")


@needs_stack
async def test_an_article_joins_a_match_past_the_api_row_limit() -> None:
    assert STATUS is not None
    tag = f"it-limit-{uuid.uuid4().hex[:8]}"
    settings = WorkerSettings.from_env(
        {
            "SUPABASE_URL": STATUS["API_URL"],
            "SUPABASE_SECRET_KEY": STATUS["SECRET_KEY"],
            "POLLER_CONTACT": "https://example.org",
            "WORKER_INSTANCE": tag,
        }
    )
    service = {"apikey": settings.service_key, "Authorization": f"Bearer {settings.service_key}"}
    now = datetime.now(UTC)
    store = PostgrestTopicStore(settings)
    model = FakeLabeller(path=PATH, dim=8)
    async with httpx.AsyncClient(
        base_url=f"{settings.supabase_url}/rest/v1", headers=service
    ) as http:

        def article(n: int, source: dict[str, Any], title: str) -> dict[str, Any]:
            return {
                "platform": "news",
                "external_id": f"{tag}-{n:05}",
                "url": f"https://{tag}.test/{n}",
                "title": title,
                "source_id": source["id"],
                "feed_time": (now - timedelta(hours=2)).isoformat(),
            }

        sources = [
            await one(
                http,
                "sources",
                {
                    "slug": f"{tag}-{n}",
                    "name": f"Outlet {n}",
                    "homepage_url": f"https://{tag}-{n}.test/",
                    "domain": f"{tag}-{n}.test",
                    "paywalled": False,
                },
            )
            for n in (1, 2)
        ]
        try:
            for start in (0, 600):  # 1,200 articles, already labelled
                made = await http.post(
                    "/items",
                    json=[
                        article(n, sources[0], "A story of its own")
                        for n in range(start, start + 600)
                    ],
                    headers={"Prefer": "return=minimal"},
                )
                assert made.status_code == 201, made.text
            stored: list[str] = []
            for offset in ("0", "600"):
                page = await rows(
                    http,
                    "items",
                    external_id=f"like.{tag}-*",
                    select="id",
                    order="id.asc",
                    limit="600",
                    offset=offset,
                )
                stored.extend(r["id"] for r in page)
            assert len(stored) == 1200
            match = stored[-1]  # last in the order the worker reads
            other = [-x for x in unit("same", 8).tolist()]
            await store.save_labels(
                [
                    {
                        "item_id": i,
                        "model": model.name,
                        "model_version": model.full_version,
                        "status": "labelled",
                        "main_path": PATH,
                        "labelled_at": now.isoformat(),
                    }
                    for i in stored
                ]
            )
            await store.save_vectors(
                [
                    {
                        "item_id": i,
                        "model": model.name,
                        "section_index": -1,
                        "vector": unit("same", 8).tolist() if i == match else other,
                        "created_at": now.isoformat(),
                    }
                    for i in stored
                ]
            )
            new = await one(http, "items", article(99999, sources[1], "The runoff vec:same"))

            report = await label_model(model, store, limit=500)

            assert report.failed == 0
            members = await rows(
                http, "story_group_items", item_id=f"in.({new['id']},{match})", select="group_id"
            )
            assert len(members) == 2 and len({m["group_id"] for m in members}) == 1
        finally:
            await http.delete("/items", params={"external_id": f"like.{tag}-*"})
            await http.delete("/sources", params={"slug": f"like.{tag}-*"})
