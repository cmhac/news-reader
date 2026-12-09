"""Fake Supabase and Google transport for the exchange tests."""

from __future__ import annotations

import json
from collections.abc import Callable

import httpx

SECRET_REFRESH = "refresh-token-SECRET-1"
ENV = {
    "SUPABASE_URL": "https://example.supabase.co",
    "SUPABASE_SECRET_KEY": "service-key-SECRET",
    "POLLER_CONTACT": "ops@example.com",
    "GOOGLE_CLIENT_ID": "client-id-SECRET",
    "GOOGLE_CLIENT_SECRET": "client-secret-SECRET",
}


class FakeServers(httpx.AsyncBaseTransport):
    """Answers the database token function and Google's token endpoint."""

    def __init__(self) -> None:
        self.stored: str | None = SECRET_REFRESH
        self.db_status = 200
        self.google_status = 200
        self.google_body: dict[str, object] = {"access_token": "access-1", "expires_in": 3600}
        self.google_headers: dict[str, str] = {}
        self.raise_on: str | None = None
        self.calls: list[str] = []
        self.settings_body: object = {"external": {"google": True}}

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        host = request.url.host
        self.calls.append(f"{host}{request.url.path}")
        if self.raise_on and self.raise_on in host:
            raise httpx.ConnectError("boom")
        if host == "oauth2.googleapis.com":
            return httpx.Response(
                self.google_status, json=self.google_body, headers=self.google_headers
            )
        if request.url.path.endswith("/auth/v1/settings"):
            return httpx.Response(200, json=self.settings_body)
        if request.url.path.endswith("get_google_refresh_token"):
            json.loads(request.content)
            body = self.stored
            return httpx.Response(self.db_status, content=json.dumps(body).encode())
        return httpx.Response(404)


Clock = Callable[[], float]


class Ticker:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now
