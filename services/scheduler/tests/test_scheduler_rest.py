from __future__ import annotations

import httpx
import pytest
from news_reader_scheduler.rest import Rest, RestError
from scheduler_helpers import Server, settings


async def test_get_post_patch_send_the_secret_key_and_return_json() -> None:
    server = Server()
    server.reply("GET", "/items", [{"id": "x"}])
    server.reply("POST", "/enrichment_queue", [{"id": "q"}])
    rest = Rest(settings(), server.transport())
    assert await rest.get("/items", {"select": "id"}) == [{"id": "x"}]
    assert await rest.post("/enrichment_queue", [{"a": 1}], params={"on_conflict": "a"}) == [
        {"id": "q"}
    ]
    await rest.patch("/feeds", {"id": "eq.1"}, {"next_poll_at": "t"})
    await rest.aclose()
    assert [c[0] for c in server.calls] == ["GET", "POST", "PATCH"]


async def test_errors_name_the_call_and_never_hold_the_secret() -> None:
    server = Server()
    server.reply("GET", "/items", {"message": "bad SECRETKEY"}, status=500)
    rest = Rest(settings(), server.transport())
    with pytest.raises(RestError) as caught:
        await rest.get("/items", {})
    assert "500" in str(caught.value)
    assert "SECRETKEY" not in str(caught.value)


async def test_network_failures_become_rest_errors_without_the_secret() -> None:
    def boom(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route SECRETKEY")

    rest = Rest(settings(), httpx.MockTransport(boom))
    with pytest.raises(RestError) as caught:
        await rest.get("/items", {})
    assert "SECRETKEY" not in str(caught.value)


async def test_empty_bodies_return_none() -> None:
    server = Server()
    server.handlers[("POST", "/x")] = lambda _r: httpx.Response(201)
    rest = Rest(settings(), server.transport())
    assert await rest.post("/x", {}) is None
