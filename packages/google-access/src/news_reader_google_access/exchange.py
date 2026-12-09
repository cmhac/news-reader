"""Exchange a reader's stored Google refresh token for a short-lived Gmail access token."""

from __future__ import annotations

import time
from collections.abc import Callable, Mapping

import httpx

from .errors import GoogleAccessError, GoogleUnavailable, GrantRevoked, NoStoredToken
from .settings import GoogleSettings

__all__ = ["GOOGLE_TOKEN_URL", "GoogleAccessExchange"]

GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
EARLY_SECONDS = 60.0


def _retry_after(response: httpx.Response) -> float | None:
    raw = response.headers.get("Retry-After")
    try:
        return float(raw) if raw is not None else None
    except ValueError:
        return None


class GoogleAccessExchange:
    def __init__(
        self,
        settings: GoogleSettings,
        transport: httpx.AsyncBaseTransport | None = None,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self._settings = settings
        self._clock = clock or time.monotonic
        self._cache: dict[str, tuple[str, float]] = {}
        self._client = httpx.AsyncClient(timeout=20, transport=transport)

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> GoogleAccessExchange:
        return cls(GoogleSettings.from_env(env))

    async def close(self) -> None:
        await self._client.aclose()

    async def access_token(self, owner_id: str) -> str:
        cached = self._cache.get(owner_id)
        if cached is not None and self._clock() < cached[1]:
            return cached[0]
        refresh = await self._stored_token(owner_id)
        token, lifetime = await self._exchange(refresh)
        self._cache[owner_id] = (token, self._clock() + max(lifetime - EARLY_SECONDS, 0.0))
        return token

    async def _stored_token(self, owner_id: str) -> str:
        url = f"{self._settings.supabase_url}/rest/v1/rpc/get_google_refresh_token"
        headers = {
            "apikey": self._settings.service_key,
            "Authorization": f"Bearer {self._settings.service_key}",
        }
        try:
            response = await self._client.post(url, json={"owner": owner_id}, headers=headers)
        except httpx.HTTPError:
            raise GoogleUnavailable("the database could not be reached") from None
        if response.status_code >= 500 or response.status_code == 429:
            raise GoogleUnavailable("the database is unavailable", _retry_after(response))
        if response.is_error:
            raise GoogleAccessError(f"reading the stored token failed ({response.status_code})")
        value = response.json()
        if not isinstance(value, str) or not value:
            raise NoStoredToken("no Gmail credential is stored for this reader")
        return value

    async def _exchange(self, refresh_token: str) -> tuple[str, float]:
        data = {
            "client_id": self._settings.client_id,
            "client_secret": self._settings.client_secret,
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        }
        try:
            response = await self._client.post(GOOGLE_TOKEN_URL, data=data)
        except httpx.HTTPError:
            raise GoogleUnavailable("Google could not be reached") from None
        if response.status_code == 429 or response.status_code >= 500:
            raise GoogleUnavailable("Google is unavailable", _retry_after(response))
        if response.is_error:
            if _error_code(response) == "invalid_grant":
                raise GrantRevoked("Google refused the credential as revoked or expired")
            raise GoogleAccessError(f"Google rejected the exchange ({response.status_code})")
        body = response.json()
        token = body.get("access_token")
        if not isinstance(token, str) or not token:
            raise GoogleAccessError("Google returned no access token")
        return token, float(body.get("expires_in", 0))


def _error_code(response: httpx.Response) -> str | None:
    try:
        code = response.json().get("error")
    except ValueError:
        return None
    return code if isinstance(code, str) else None
