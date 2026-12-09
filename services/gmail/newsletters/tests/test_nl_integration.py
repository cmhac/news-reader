"""Runs the Gmail store against the local Supabase stack (FR-009, T031, T041).

Skips, with a reason, when the stack is not running or predates spec 013's columns.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from datetime import UTC, datetime

import httpx
import pytest
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_gmail_newsletters.store import GmailStorage
from news_reader_worker_core import ItemContext, WorkerSettings, to_item

pytestmark = pytest.mark.integration


def _status() -> dict[str, str] | None:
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


def _has_spec_013(status: dict[str, str]) -> bool:
    key = status["SECRET_KEY"]
    response = httpx.get(
        f"{status['API_URL']}/rest/v1/gmail_accounts",
        params={"select": "needs_reconnect_since", "limit": "1"},
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
        timeout=10,
    )
    return response.status_code == 200


STATUS = _status()
SKIP_REASON = "local Supabase stack is not running (supabase start)"
if STATUS is not None and not _has_spec_013(STATUS):
    SKIP_REASON = "local database predates spec 013 (run supabase migration up --local)"
    STATUS = None


async def _connect(
    auth: httpx.AsyncClient, api: str, publishable: str, email: str, password: str
) -> None:
    """Sign in as the reader and run connect_gmail, as the sign-in page does."""
    token = (
        await auth.post(
            f"{api}/auth/v1/token",
            params={"grant_type": "password"},
            json={"email": email, "password": password},
            headers={"apikey": publishable},
        )
    ).json()["access_token"]
    response = await auth.post(
        f"{api}/rest/v1/rpc/connect_gmail",
        json={"token": "it-refresh-token", "gmail_email": email, "token_scopes": ["gmail"]},
        headers={"apikey": publishable, "Authorization": f"Bearer {token}"},
    )
    assert response.status_code in (200, 204), response.text


@pytest.mark.skipif(STATUS is None, reason=SKIP_REASON)
async def test_reconnect_flag_and_item_insert_against_the_local_stack() -> None:
    assert STATUS is not None
    api, secret, publishable = STATUS["API_URL"], STATUS["SECRET_KEY"], STATUS["PUBLISHABLE_KEY"]
    admin = {"apikey": secret, "Authorization": f"Bearer {secret}"}
    email = f"it-{os.getpid()}-{datetime.now(UTC).timestamp():.0f}@example.org"
    password = f"pw-{os.getpid()}-integration"
    settings = WorkerSettings.from_env(
        {
            "SUPABASE_URL": api,
            "SUPABASE_SECRET_KEY": secret,
            "POLLER_CONTACT": "https://example.org",
        }
    )
    storage = GmailStorage(settings)
    async with httpx.AsyncClient(timeout=20) as http:
        user = (
            await http.post(
                f"{api}/auth/v1/admin/users",
                json={"email": email, "password": password, "email_confirm": True},
                headers=admin,
            )
        ).json()
        owner = user["id"]
        try:
            await _connect(http, api, publishable, email, password)
            mine = [a for a in await storage.list_accounts() if a.owner_id == owner]
            assert [a.needs_reconnect_since for a in mine] == [None]

            flagged_at = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
            await storage.mark_needs_reconnect(owner, flagged_at)
            mine = [a for a in await storage.list_accounts() if a.owner_id == owner]
            assert [a.needs_reconnect_since for a in mine] == [flagged_at]

            await _connect(http, api, publishable, email, password)
            mine = [a for a in await storage.list_accounts() if a.owner_id == owner]
            assert [a.needs_reconnect_since for a in mine] == [None]

            sender = await storage.add_pending_sender(owner, "it@news.example.org", "IT", "other")
            assert await storage.decide_sender(sender.id, "approved", datetime.now(UTC))
            raw = RawItem.model_validate(
                {
                    "platform": "newsletter",
                    "external_id": f"it-{owner}",
                    "url": f"https://mail.google.com/mail/u/0/#all/it-{owner}",
                    "title": "Integration issue",
                    "sender_address": "it@news.example.org",
                    "html": "<p>x</p>",
                    "published_at": "2026-12-09T00:00:00.000000Z",
                }
            )
            item = to_item(raw, ItemContext(datetime.now(UTC), owner_id=owner, sender_id=sender.id))
            first = await storage.insert_newsletter_item(item)
            assert first is not None
            assert await storage.insert_newsletter_item(item) is None
        finally:
            await http.delete(f"{api}/auth/v1/admin/users/{owner}", headers=admin)
