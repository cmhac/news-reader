from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

import httpx
import pytest
from gmail_fakes import NOW, OWNER, make_worker_settings
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_gmail_newsletters.store import GmailStorage
from news_reader_worker_core import ItemContext, StorageError, to_item

SENDER_ROW = {
    "id": "s1",
    "owner_id": OWNER,
    "address": "a@b.com",
    "display_name": "A",
    "detected_as": "substack",
    "status": "approved",
    "first_seen_at": "2026-12-01T00:00:00+00:00",
    "decided_at": "2026-12-02T00:00:00+00:00",
}


class Recorder:
    def __init__(self, replies: dict[tuple[str, str], httpx.Response] | None = None) -> None:
        self.replies = replies or {}
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        return self.replies.get((request.method, request.url.path), httpx.Response(200, json=[]))

    def last_json(self) -> Any:
        return json.loads(self.requests[-1].content)


def storage(recorder: Recorder) -> GmailStorage:
    return GmailStorage(make_worker_settings(), httpx.MockTransport(recorder))


async def test_accounts() -> None:
    rec = Recorder(
        {
            ("GET", "/rest/v1/gmail_accounts"): httpx.Response(
                200,
                json=[
                    {
                        "owner_id": OWNER,
                        "email": "me@example.com",
                        "history_id": "5",
                        "last_sync_at": "2026-12-09T11:00:00+00:00",
                        "needs_reconnect_since": None,
                    }
                ],
            )
        }
    )
    s = storage(rec)
    [account] = await s.list_accounts()
    assert account.history_id == "5" and account.needs_reconnect_since is None
    assert account.last_sync_at == datetime(2026, 12, 9, 11, tzinfo=UTC)
    await s.mark_needs_reconnect(OWNER, NOW)
    assert rec.requests[-1].method == "PATCH"
    assert rec.last_json() == {"needs_reconnect_since": NOW.isoformat()}
    await s.save_position(OWNER, "w:1", NOW)
    assert rec.last_json() == {"history_id": "w:1", "last_sync_at": NOW.isoformat()}
    assert rec.requests[-1].url.params["owner_id"] == f"eq.{OWNER}"


async def test_account_exists_reads_rows() -> None:
    present = storage(
        Recorder(
            {("GET", "/rest/v1/gmail_accounts"): httpx.Response(200, json=[{"owner_id": OWNER}])}
        )
    )
    assert await present.account_exists(OWNER) is True
    assert await storage(Recorder()).account_exists(OWNER) is False


async def test_senders() -> None:
    rec = Recorder({("GET", "/rest/v1/newsletter_senders"): httpx.Response(200, json=[SENDER_ROW])})
    s = storage(rec)
    sender = await s.get_sender(OWNER, "a@b.com")
    assert sender is not None and sender.status == "approved"
    assert sender.decided_at == datetime(2026, 12, 2, tzinfo=UTC)
    assert (await s.approved_since(OWNER, NOW))[0].id == "s1"
    assert rec.requests[-1].url.params["status"] == "eq.approved"
    assert (await s.list_senders(OWNER, "pending"))[0].address == "a@b.com"
    assert rec.requests[-1].url.params["status"] == "eq.pending"
    assert (await s.list_senders())[0].display_name == "A"
    assert "owner_id" not in rec.requests[-1].url.params


async def test_get_sender_missing() -> None:
    assert await storage(Recorder()).get_sender(OWNER, "x@y.com") is None


async def test_add_pending_sender_never_overwrites() -> None:
    rec = Recorder({("GET", "/rest/v1/newsletter_senders"): httpx.Response(200, json=[SENDER_ROW])})
    s = storage(rec)
    sender = await s.add_pending_sender(OWNER, "a@b.com", "N" * 300, "keyword")
    post = next(r for r in rec.requests if r.method == "POST")
    assert post.headers["Prefer"].startswith("resolution=ignore-duplicates")
    assert post.url.params["on_conflict"] == "owner_id,address"
    body = json.loads(post.content)
    assert len(body["display_name"]) == 200 and "status" not in body
    assert sender.status == "approved"  # whatever is stored wins


async def test_add_pending_sender_without_name() -> None:
    rec = Recorder({("GET", "/rest/v1/newsletter_senders"): httpx.Response(200, json=[SENDER_ROW])})
    await storage(rec).add_pending_sender(OWNER, "a@b.com", None, "other")
    post = next(r for r in rec.requests if r.method == "POST")
    assert json.loads(post.content)["display_name"] is None


async def test_decide_sender() -> None:
    rec = Recorder(
        {("PATCH", "/rest/v1/newsletter_senders"): httpx.Response(200, json=[{"id": "s1"}])}
    )
    s = storage(rec)
    assert await s.decide_sender("s1", "approved", NOW) is True
    assert rec.last_json() == {"status": "approved", "decided_at": NOW.isoformat()}
    assert await storage(Recorder()).decide_sender("nope", "rejected", NOW) is False


async def test_note_latest_message_keeps_the_newest() -> None:
    rec = Recorder()
    await storage(rec).note_latest_message("s1", "abc@example.com", NOW)
    patch = rec.requests[-1]
    assert patch.method == "PATCH" and patch.url.path == "/rest/v1/newsletter_senders"
    assert patch.url.params["id"] == "eq.s1"
    assert patch.url.params["or"] == (
        f"(latest_message_at.is.null,latest_message_at.lt.{NOW.isoformat()})"
    )
    assert patch.headers["Prefer"] == "return=minimal"
    assert rec.last_json() == {
        "latest_message_id": "abc@example.com",
        "latest_message_at": NOW.isoformat(),
    }


def make_item() -> Any:
    raw = RawItem.model_validate(
        {
            "platform": "newsletter",
            "external_id": "m1",
            "url": "https://mail.google.com/mail/u/0/#all/m1",
            "title": "T",
            "sender_address": "a@b.com",
            "html": "<p>x</p>",
            "published_at": "2026-12-08T00:00:00.000000Z",
        }
    )
    return to_item(
        raw,
        ItemContext(NOW, owner_id=OWNER, sender_id="33333333-3333-4333-8333-333333333333"),
    )


async def test_insert_item_returns_id_or_none_on_duplicate() -> None:
    path = ("POST", "/rest/v1/rpc/insert_items_ignore")
    rec = Recorder({path: httpx.Response(200, json=[{"id": "i1"}])})
    assert await storage(rec).insert_newsletter_item(make_item()) == "i1"
    row = rec.last_json()["rows"][0]
    assert "html" not in row and row["external_id"] == "m1"
    dup = Recorder({path: httpx.Response(200, json=[])})
    assert await storage(dup).insert_newsletter_item(make_item()) is None


async def test_body_and_image() -> None:
    rec = Recorder()
    s = storage(rec)
    await s.insert_body("i1", OWNER, "<p>é</p>")
    assert rec.last_json() == {
        "item_id": "i1",
        "owner_id": OWNER,
        "html": "<p>é</p>",
        "size_bytes": 9,
    }
    await s.store_image("i1", OWNER, 2, b"png", "image/png", "logo")
    upload, row = rec.requests[-2], rec.requests[-1]
    assert upload.url.path == f"/storage/v1/object/newsletter-images/{OWNER}/i1/2"
    assert upload.headers["Content-Type"] == "image/png" and upload.content == b"png"
    assert json.loads(row.content) == {
        "item_id": "i1",
        "owner_id": OWNER,
        "storage_path": f"{OWNER}/i1/2",
        "content_id": "logo",
        "content_type": "image/png",
        "size_bytes": 3,
    }


async def test_image_upload_failures_do_not_leak() -> None:
    bad = Recorder(
        {
            ("POST", f"/storage/v1/object/newsletter-images/{OWNER}/i1/1"): httpx.Response(
                413, text="service-secret-value"
            )
        }
    )
    with pytest.raises(StorageError) as raised:
        await storage(bad).store_image("i1", OWNER, 1, b"x", "image/png", None)
    assert "413" in str(raised.value) and "service-secret-value" not in str(raised.value)

    def boom(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("service-secret-value")

    s = GmailStorage(make_worker_settings(), httpx.MockTransport(boom))
    with pytest.raises(StorageError) as raised:
        await s.store_image("i1", OWNER, 1, b"x", "image/png", None)
    assert "service-secret-value" not in str(raised.value)
