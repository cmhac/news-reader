"""Shared test support: a recording fake of Supabase's REST API."""

from __future__ import annotations

import json
from collections.abc import Callable
from typing import Any

import httpx
from news_reader_worker_core import WorkerSettings

ENV = {
    "SUPABASE_URL": "https://db.example.test",
    "SUPABASE_SECRET_KEY": "SECRETKEY",
    "POLLER_CONTACT": "ops@example.test",
}
SRC_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
SRC_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
FEED_A = "11111111-1111-4111-8111-111111111111"
FEED_B = "22222222-2222-4222-8222-222222222222"
ITEM_1 = "33333333-3333-4333-8333-333333333331"
ITEM_2 = "33333333-3333-4333-8333-333333333332"


def settings(**over: str) -> WorkerSettings:
    return WorkerSettings.from_env({**ENV, **over})


class Server:
    """Answers REST calls from a table of handlers keyed by (method, path suffix)."""

    def __init__(self) -> None:
        self.calls: list[tuple[str, str, dict[str, str], Any]] = []
        self.handlers: dict[tuple[str, str], Callable[[httpx.Request], httpx.Response]] = {}
        self.rows: dict[tuple[str, str], Any] = {}

    def reply(self, method: str, path: str, body: Any, status: int = 200) -> None:
        self.handlers[(method, path)] = lambda _r: httpx.Response(status, json=body)

    def __call__(self, request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content) if request.content else None
        path = request.url.path.removeprefix("/rest/v1")
        self.calls.append((request.method, path, dict(request.url.params), body))
        handler = self.handlers.get((request.method, path))
        if handler is None:
            return httpx.Response(200, json=[])
        return handler(request)

    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self)

    def calls_to(self, method: str, path: str) -> list[tuple[dict[str, str], Any]]:
        return [(p, b) for m, pa, p, b in self.calls if m == method and pa == path]
