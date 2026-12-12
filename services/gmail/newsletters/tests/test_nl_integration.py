"""Runs the Gmail store against the local Supabase stack (FR-009, T031, T041).

Skips, with a reason, when the stack is not running or predates spec 013's columns.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_gmail_newsletters.store import GmailStorage, SyncChange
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
    auth: httpx.AsyncClient,
    api: str,
    publishable: str,
    email: str,
    password: str,
    scopes: tuple[str, ...] = ("gmail",),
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
        json={"token": "it-refresh-token", "gmail_email": email, "token_scopes": list(scopes)},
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

            sender, _ = await storage.note_sender(owner, "it@news.example.org", "IT", "other")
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


MODIFY = "https://www.googleapis.com/auth/gmail.modify"


@pytest.mark.skipif(STATUS is None, reason=SKIP_REASON)
async def test_gmail_sync_queue_against_the_local_stack() -> None:
    """Spec 040: the worker's queue calls work through PostgREST (filters, timestamps, RPC)."""
    assert STATUS is not None
    api, secret, publishable = STATUS["API_URL"], STATUS["SECRET_KEY"], STATUS["PUBLISHABLE_KEY"]
    admin = {"apikey": secret, "Authorization": f"Bearer {secret}"}
    email = f"it-sync-{os.getpid()}-{datetime.now(UTC).timestamp():.0f}@example.org"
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
            await _connect(http, api, publishable, email, password, (MODIFY,))
            [account] = [a for a in await storage.list_accounts() if a.owner_id == owner]
            assert account.sync_enabled and account.label_id is None
            await storage.save_label_id(owner, "Label_it")
            sender, _ = await storage.note_sender(owner, "it@news.example.org", "IT", "other")
            assert await storage.decide_sender(sender.id, "approved", datetime.now(UTC))
            ids = []
            for n in range(3):
                raw = RawItem.model_validate(
                    {
                        "platform": "newsletter",
                        "external_id": f"it-sync-{n}-{owner}",
                        "url": f"https://mail.google.com/mail/u/0/#all/it-{n}",
                        "title": f"Issue {n}",
                        "sender_address": "it@news.example.org",
                        "html": "<p>x</p>",
                        "published_at": "2026-12-09T00:00:00.000000Z",
                    }
                )
                item = to_item(
                    raw, ItemContext(datetime.now(UTC), owner_id=owner, sender_id=sender.id)
                )
                ids.append(await storage.insert_newsletter_item(item))
            first_page = await storage.pending_changes(owner, limit=2)
            assert [c.add_label for c in first_page] == [True, True]
            rest = await storage.pending_changes(owner, first_page[-1])
            assert len(rest) == 1 and rest[0].item_id not in {c.item_id for c in first_page}

            stale = SyncChange(rest[0].item_id, "x", True, None, "2020-01-01T00:00:00+00:00")
            await storage.finish_changes(owner, [stale])
            assert len(await storage.pending_changes(owner)) == 3
            assert await storage.count_attempt(owner, rest[0]) is False
            [bumped] = [
                c for c in await storage.pending_changes(owner) if c.item_id == rest[0].item_id
            ]
            assert bumped.attempts == 1
            await storage.finish_changes(owner, await storage.pending_changes(owner))
            assert await storage.pending_changes(owner) == []

            read, unread, skipped = await storage.apply_read_states(
                owner, [f"it-sync-0-{owner}", "unknown"], []
            )
            assert (read, unread, skipped) == (1, 0, 1)
            assert await storage.pending_changes(owner) == []  # no echo
            [account] = [a for a in await storage.list_accounts() if a.owner_id == owner]
            assert account.label_id == "Label_it"
        finally:
            await http.delete(f"{api}/auth/v1/admin/users/{owner}", headers=admin)


@pytest.mark.skipif(STATUS is None, reason=SKIP_REASON)
async def test_previews_round_trip_against_the_local_stack() -> None:
    """Spec 052: a waiting sender's preview is saved, found for filling, then marked filled."""
    assert STATUS is not None
    api, secret = STATUS["API_URL"], STATUS["SECRET_KEY"]
    admin = {"apikey": secret, "Authorization": f"Bearer {secret}"}
    email = f"pv-{os.getpid()}-{datetime.now(UTC).timestamp():.0f}@example.org"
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
                json={"email": email, "password": "pw-previews-1", "email_confirm": True},
                headers=admin,
            )
        ).json()
        owner = user["id"]
        try:
            sender, _ = await storage.note_sender(owner, "pv@news.example.org", "PV", "other")
            at = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
            await storage.note_preview(sender.id, "g1", "Subject", "First line", at)
            rows = (
                await http.get(
                    f"{api}/rest/v1/newsletter_previews",
                    params={"sender_id": f"eq.{sender.id}", "select": "subject,snippet"},
                    headers=admin,
                )
            ).json()
            assert rows == [{"subject": "Subject", "snippet": "First line"}]
            later = datetime.now(UTC) + timedelta(seconds=5)
            assert [s.id for s in await storage.senders_needing_previews(owner, later, 10)] == [
                sender.id
            ]
            await storage.mark_previews_filled(sender.id, later)
            assert await storage.senders_needing_previews(owner, later, 10) == []
        finally:
            await http.delete(f"{api}/auth/v1/admin/users/{owner}", headers=admin)
