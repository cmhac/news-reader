"""Runs a pass against the local Supabase stack. Skips when the stack is not running."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from typing import Any

import httpx
import pytest
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_worker_core import (
    FetchResult,
    PostgrestStorage,
    Service,
    WorkerSettings,
    run_pass,
)
from news_reader_worker_core.testing import FakeFetcher

pytestmark = pytest.mark.integration


def _local_env() -> dict[str, str] | None:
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
    return {
        "SUPABASE_URL": status["API_URL"],
        "SUPABASE_SECRET_KEY": status["SECRET_KEY"],
        "POLLER_CONTACT": "https://example.org",
    }


ENV = _local_env()


@pytest.mark.skipif(ENV is None, reason="local Supabase stack is not running (supabase start)")
async def test_pass_against_the_local_stack() -> None:
    assert ENV is not None
    settings = WorkerSettings.from_env({**ENV, "WORKER_INSTANCE": f"it-{os.getpid()}"})
    storage = PostgrestStorage(settings)
    headers = {"apikey": settings.service_key, "Authorization": f"Bearer {settings.service_key}"}
    async with httpx.AsyncClient(
        base_url=f"{settings.supabase_url}/rest/v1", headers=headers
    ) as http:
        source = (
            await http.post(
                "/sources",
                json={
                    "slug": f"it-{os.getpid()}",
                    "name": "IT",
                    "homepage_url": "https://it.example.test",
                    "domain": "it.example.test",
                    "paywalled": False,
                },
                headers={"Prefer": "return=representation"},
            )
        ).json()[0]
        feed = (
            await http.post(
                "/feeds",
                json={
                    "source_id": source["id"],
                    "kind": "rss",
                    "url": "https://it.example.test/rss",
                },
                headers={"Prefer": "return=representation"},
            )
        ).json()[0]
        raw = RawItem.model_validate_json(
            json.dumps(
                {
                    "platform": "news",
                    "external_id": "it-1",
                    "url": "https://it.example.test/a",
                    "title": "Integration",
                }
            ),
            strict=True,
        )
        extra = RawItem.model_validate_json(
            json.dumps(
                {
                    "platform": "news",
                    "external_id": "it-2",
                    "url": "https://it.example.test/b",
                    "title": "Integration with description",
                    "description": "Rows with different keys share one request",
                }
            ),
            strict=True,
        )
        fetcher = FakeFetcher(
            results={feed["id"]: FetchResult(items=[raw, extra], http_status=200)}
        )
        try:
            result = await run_pass(Service.news, fetcher, storage, settings)
            assert result.exit_code == 0 and result.summary.items_written == 2
            again = await http.get("/items", params={"external_id": "eq.it-1", "select": "id"})
            assert len(again.json()) == 1
            await http.patch(
                "/feeds", params={"id": f"eq.{feed['id']}"}, json={"next_poll_at": None}
            )
            second = await run_pass(Service.news, fetcher, storage, settings)
            assert second.exit_code == 0 and second.summary.items_written == 0
            assert second.summary.items_seen == 2
            runs: list[Any] = (
                await http.get("/feed_runs", params={"feed_id": f"eq.{feed['id']}"})
            ).json()
            assert len(runs) == 2 and {r["status"] for r in runs} == {"success"}
        finally:
            await http.delete("/sources", params={"id": f"eq.{source['id']}"})
            await storage.close()


@pytest.mark.skipif(ENV is None, reason="local Supabase stack is not running (supabase start)")
async def test_two_concurrent_passes_never_share_a_feed() -> None:
    import asyncio
    from collections import Counter

    assert ENV is not None
    settings = WorkerSettings.from_env(
        {
            **ENV,
            "WORKER_INSTANCE": f"it2-{os.getpid()}",
            "WORKER_BATCH_SIZE": "7",
            "WORKER_CONCURRENCY": "4",
        }
    )
    headers = {"apikey": settings.service_key, "Authorization": f"Bearer {settings.service_key}"}
    async with httpx.AsyncClient(
        base_url=f"{settings.supabase_url}/rest/v1", headers=headers
    ) as http:
        source = (
            await http.post(
                "/sources",
                json={
                    "slug": f"it2-{os.getpid()}",
                    "name": "IT2",
                    "homepage_url": "https://it2.example.test",
                    "domain": "it2.example.test",
                    "paywalled": False,
                },
                headers={"Prefer": "return=representation"},
            )
        ).json()[0]
        feeds = (
            await http.post(
                "/feeds",
                json=[
                    {
                        "source_id": source["id"],
                        "kind": "rss",
                        "url": f"https://it2.example.test/{i}",
                    }
                    for i in range(60)
                ],
                headers={"Prefer": "return=representation"},
            )
        ).json()
        ids = {feed["id"] for feed in feeds}
        calls: Counter[str] = Counter()

        class Counting(FakeFetcher):
            async def fetch(self, target):  # type: ignore[no-untyped-def]
                calls[target.id] += 1
                await asyncio.sleep(0.01)
                return FetchResult(not_modified=True, http_status=304)

        storages = [PostgrestStorage(settings), PostgrestStorage(settings)]
        try:

            async def drain(storage: PostgrestStorage) -> None:
                for _ in range(10):
                    await run_pass(Service.news, Counting(), storage, settings)

            await asyncio.gather(*(drain(s) for s in storages))
            assert set(calls) >= ids and all(calls[i] == 1 for i in ids)
        finally:
            await http.delete("/sources", params={"id": f"eq.{source['id']}"})
            for storage in storages:
                await storage.close()
