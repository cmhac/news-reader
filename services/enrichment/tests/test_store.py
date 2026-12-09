from __future__ import annotations

import asyncio
import json
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest
from news_reader_enrichment.store import FAR_FUTURE, PostgrestQueueStore, iso
from news_reader_enrichment.types import Entry

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
ENTRY = Entry("q1", "i1", "a.com", 2, "https://a.com/x", None, None)


class Api:
    def __init__(self, tables: dict[str, Any] | None = None) -> None:
        self.calls: list[tuple[str, str, dict[str, str], Any]] = []
        self.tables = tables or {}

    def __call__(self, request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content) if request.content else None
        params = dict(request.url.params)
        self.calls.append((request.method, request.url.path, params, body))
        assert (
            request.headers["apikey"] == "KEY" and request.headers["authorization"] == "Bearer KEY"
        )
        key = (request.method, request.url.path.rsplit("/", 1)[-1], params.get("id"))
        out = self.tables.get(key, self.tables.get((request.method, key[1]), []))
        return httpx.Response(200, json=out)


def store(api: Api) -> PostgrestQueueStore:
    return PostgrestQueueStore(
        httpx.AsyncClient(transport=httpx.MockTransport(api)), "https://x.co/", "KEY"
    )


def row(i: str, domain: str, attempts: int = 0) -> dict[str, Any]:
    return {
        "id": i,
        "item_id": f"item-{i}",
        "domain": domain,
        "attempts": attempts,
        "next_attempt_at": "2026-12-09T11:00:00+00:00",
        "items": {
            "url": f"https://{domain}/{i}",
            "description": None,
            "image_url": "https://i/x.jpg",
        },
    }


def claimed_row(i: str, domain: str, attempts: int = 1) -> dict[str, Any]:
    return {
        "id": i,
        "item_id": f"item-{i}",
        "domain": domain,
        "attempts": attempts,
        "next_attempt_at": "2026-12-09T12:05:00+00:00",
        "url": f"https://{domain}/{i}",
        "description": None,
        "image_url": "https://i/x.jpg",
    }


def test_claim_calls_the_database_function_and_maps_its_rows() -> None:
    api = Api(
        {
            ("POST", "claim_due_enrichment"): [
                claimed_row("a", "a.com", 2),
                claimed_row("c", "c.com"),
            ]
        }
    )
    got = asyncio.run(store(api).claim(5, timedelta(minutes=5), NOW))
    assert [(e.id, e.item_id, e.attempts, e.url) for e in got] == [
        ("a", "item-a", 2, "https://a.com/a"),
        ("c", "item-c", 1, "https://c.com/c"),
    ]
    assert got[0].image_url == "https://i/x.jpg" and got[0].description is None
    ((method, path, _, body),) = api.calls
    assert (method, path) == ("POST", "/rest/v1/rpc/claim_due_enrichment")
    assert body == {"max_rows": 5, "lease": "300 seconds"}


def test_claim_with_nothing_due_returns_nothing() -> None:
    assert asyncio.run(store(Api()).claim(1, timedelta(minutes=5), NOW)) == []


def test_claim_raises_when_the_function_fails() -> None:
    def failing(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500)

    client = httpx.AsyncClient(transport=httpx.MockTransport(failing))
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(
            PostgrestQueueStore(client, "https://x.co/", "KEY").claim(1, timedelta(minutes=5), NOW)
        )


def test_next_due() -> None:
    api = Api({("GET", "enrichment_queue"): [{"next_attempt_at": "2026-12-09T12:00:05+00:00"}]})
    assert asyncio.run(store(api).next_due()) == NOW + timedelta(seconds=5)
    assert api.calls[0][2]["next_attempt_at"] == f"lt.{iso(FAR_FUTURE)}"
    assert asyncio.run(store(Api()).next_due()) is None


def test_delay_siblings() -> None:
    api = Api()
    asyncio.run(store(api).delay_siblings("a.com", NOW, "q1"))
    _, _, params, body = api.calls[0]
    assert params["domain"] == "eq.a.com" and params["id"] == "neq.q1"
    assert params["status"] == "in.(pending,failed)" and body == {"next_attempt_at": iso(NOW)}


def test_mark_done_writes_only_empty_fields() -> None:
    api = Api()
    asyncio.run(store(api).mark_done(ENTRY, "Desc", "https://i/y.jpg"))
    item_patches = [c for c in api.calls if c[1].endswith("/items")]
    assert [c[3] for c in item_patches] == [
        {"description": "Desc"},
        {"image_url": "https://i/y.jpg"},
    ]
    assert item_patches[0][2]["or"] == "(description.is.null,description.eq.)"
    assert item_patches[1][2]["or"] == "(image_url.is.null,image_url.eq.)"
    assert api.calls[-1][3] == {"status": "done", "last_error": None}


def test_mark_done_with_nothing_touches_only_the_queue() -> None:
    api = Api()
    asyncio.run(store(api).mark_done(ENTRY, None, None))
    assert [c[1].rsplit("/", 1)[-1] for c in api.calls] == ["enrichment_queue"]


def test_mark_retry_failed_release() -> None:
    api = Api()
    s = store(api)
    asyncio.run(s.mark_retry(ENTRY, NOW, "e" * 3000))
    asyncio.run(s.mark_failed(ENTRY, "dead"))
    asyncio.run(s.release(ENTRY, NOW))
    retry, failed, release = (c[3] for c in api.calls)
    assert retry["status"] == "failed" and len(retry["last_error"]) == 2000
    assert failed["next_attempt_at"].startswith("9999-12-31") and failed["last_error"] == "dead"
    assert release == {"status": "pending", "next_attempt_at": iso(NOW), "attempts": 1}
