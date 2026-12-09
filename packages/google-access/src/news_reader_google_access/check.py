"""`google-access check`: reports which setup pieces are ready. Prints names, never values."""

from __future__ import annotations

import os
import uuid
from collections.abc import Mapping
from dataclasses import dataclass

import httpx

from .exchange import GOOGLE_TOKEN_URL

__all__ = ["REQUIRED", "CheckResult", "run_checks"]

REQUIRED = (
    "SUPABASE_URL",
    "SUPABASE_SECRET_KEY",
    "POLLER_CONTACT",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
)

BY_HAND = (
    (
        "consent screen published to Production",
        "Google Cloud > OAuth consent screen shows 'In production' (Testing expires tokens in 7 days)",
    ),
    (
        "redirect addresses",
        "Google client lists the Supabase callback; Supabase lists the dev app's stable address (not a preview address)",
    ),
    (
        "manual identity linking",
        "Supabase > Authentication > Sign In / Providers: manual linking on",
    ),
    (
        "email sending",
        "Supabase > Authentication > SMTP uses Resend from the app's subdomain; send yourself a link and time it (under 1 minute)",
    ),
)


@dataclass(frozen=True)
class CheckResult:
    name: str
    status: str  # "ready", "missing" or "by hand"
    detail: str = ""


async def run_checks(
    env: Mapping[str, str] | None = None, transport: httpx.AsyncBaseTransport | None = None
) -> list[CheckResult]:
    source = os.environ if env is None else env
    absent = [name for name in REQUIRED if not source.get(name)]
    results = [
        CheckResult("variables", "missing", "not set: " + ", ".join(absent))
        if absent
        else CheckResult("variables", "ready")
    ]
    if absent:
        results.append(CheckResult("Google client", "missing", "needs the variables above"))
        results.append(
            CheckResult("Supabase Google provider", "missing", "needs the variables above")
        )
        results.append(CheckResult("token storage", "missing", "needs the variables above"))
    else:
        base = source["SUPABASE_URL"].rstrip("/")
        key = source["SUPABASE_SECRET_KEY"]
        async with httpx.AsyncClient(timeout=20, transport=transport) as client:
            results.append(await _google_client(client, source))
            results.append(await _provider(client, base, key))
            results.append(await _storage(client, base, key))
    results.extend(CheckResult(name, "by hand", detail) for name, detail in BY_HAND)
    return results


async def _google_client(client: httpx.AsyncClient, source: Mapping[str, str]) -> CheckResult:
    data = {
        "client_id": source["GOOGLE_CLIENT_ID"],
        "client_secret": source["GOOGLE_CLIENT_SECRET"],
        "refresh_token": "setup-check-not-a-real-token",
        "grant_type": "refresh_token",
    }
    try:
        response = await client.post(GOOGLE_TOKEN_URL, data=data)
        code = response.json().get("error")
    except (httpx.HTTPError, ValueError):
        return CheckResult("Google client", "missing", "Google could not be reached")
    if code == "invalid_grant":
        return CheckResult("Google client", "ready", "client id and secret accepted")
    return CheckResult(
        "Google client", "missing", f"Google answered {code or response.status_code}"
    )


async def _provider(client: httpx.AsyncClient, base: str, key: str) -> CheckResult:
    try:
        response = await client.get(f"{base}/auth/v1/settings", headers={"apikey": key})
        enabled = bool(response.json().get("external", {}).get("google"))
    except (httpx.HTTPError, ValueError, AttributeError):
        return CheckResult("Supabase Google provider", "missing", "settings could not be read")
    if enabled:
        return CheckResult("Supabase Google provider", "ready")
    return CheckResult("Supabase Google provider", "missing", "Google provider is off")


async def _storage(client: httpx.AsyncClient, base: str, key: str) -> CheckResult:
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    try:
        response = await client.post(
            f"{base}/rest/v1/rpc/get_google_refresh_token",
            json={"owner": str(uuid.uuid4())},
            headers=headers,
        )
    except httpx.HTTPError:
        return CheckResult("token storage", "missing", "the database could not be reached")
    if response.status_code == 200 and response.json() is None:
        return CheckResult("token storage", "ready")
    return CheckResult("token storage", "missing", f"function answered {response.status_code}")
