from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

import httpx
import pytest
from gmail_fakes import NOW, OWNER, make_worker_settings
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_gmail_newsletters.featured import Picture
from news_reader_gmail_newsletters.store import GmailStorage, StoredImage, SyncChange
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
    sender = (await s.approved_since(OWNER, NOW))[0]
    assert sender.id == "s1" and sender.status == "approved"
    assert sender.decided_at == datetime(2026, 12, 2, tzinfo=UTC)
    assert rec.requests[-1].url.params["status"] == "eq.approved"
    assert (await s.list_senders(OWNER, "pending"))[0].address == "a@b.com"
    assert rec.requests[-1].url.params["status"] == "eq.pending"
    assert (await s.list_senders())[0].display_name == "A"
    assert "owner_id" not in rec.requests[-1].url.params


async def test_note_sender_finds_or_creates_by_address_and_name() -> None:
    """Spec 050: one call to the database function, which owns the name rule."""
    rpc = ("POST", "/rest/v1/rpc/note_newsletter_sender")
    rec = Recorder({rpc: httpx.Response(200, json={"sender": SENDER_ROW, "created": False})})
    sender, created = await storage(rec).note_sender(OWNER, "a@b.com", "Wirecutter", "keyword")
    assert (sender.id, sender.status, created) == ("s1", "approved", False)
    assert rec.last_json() == {
        "p_owner_id": OWNER,
        "p_address": "a@b.com",
        "p_display_name": "Wirecutter",
        "p_detected_as": "keyword",
        "p_found_by": "rules",
        "p_model_version": None,
        "p_model_score": None,
    }
    pending = {**SENDER_ROW, "status": "pending", "decided_at": None}
    rec = Recorder({rpc: httpx.Response(200, json={"sender": pending, "created": True})})
    sender, created = await storage(rec).note_sender(OWNER, "a@b.com", None, "other")
    assert (sender.status, sender.decided_at, created) == ("pending", None, True)
    assert rec.last_json()["p_display_name"] is None


async def test_note_sender_records_the_model() -> None:
    """Spec 095: a sender the model suggested records its version and score."""
    rpc = ("POST", "/rest/v1/rpc/note_newsletter_sender")
    pending = {**SENDER_ROW, "status": "pending", "decided_at": None}
    rec = Recorder({rpc: httpx.Response(200, json={"sender": pending, "created": True})})
    await storage(rec).note_sender(OWNER, "a@b.com", "A", "keyword", "model", "2026-12-17.1", 0.5)
    sent = rec.last_json()
    assert (sent["p_found_by"], sent["p_model_version"], sent["p_model_score"]) == (
        "model",
        "2026-12-17.1",
        0.5,
    )


async def test_has_address_asks_for_one_row_at_the_address() -> None:
    table = ("GET", "/rest/v1/newsletter_senders")
    rec = Recorder({table: httpx.Response(200, json=[{"id": "s1"}])})
    assert await storage(rec).has_address(OWNER, "a@b.com") is True
    params = rec.requests[-1].url.params
    assert (params["address"], params["owner_id"], params["limit"]) == (
        "eq.a@b.com",
        f"eq.{OWNER}",
        "1",
    )
    assert await storage(Recorder()).has_address(OWNER, "a@b.com") is False


async def test_model_bundle_reads_the_private_bucket() -> None:
    path = "/storage/v1/object/classifier-models/newsletter-sender/v.json"
    rec = Recorder({("GET", path): httpx.Response(200, content=b"{}")})
    assert await storage(rec).model_bundle("newsletter-sender/v.json") == b"{}"
    assert rec.requests[-1].url.path == path


@pytest.mark.parametrize("status", [400, 404])
async def test_model_bundle_missing_is_none(status: int) -> None:
    path = "/storage/v1/object/classifier-models/m.json"
    rec = Recorder({("GET", path): httpx.Response(status, json={"error": "not found"})})
    assert await storage(rec).model_bundle("m.json") is None


async def test_model_bundle_errors() -> None:
    path = "/storage/v1/object/classifier-models/m.json"
    rec = Recorder({("GET", path): httpx.Response(500, json={})})
    with pytest.raises(StorageError, match="returned 500"):
        await storage(rec).model_bundle("m.json")

    def broken(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("down", request=request)

    failing = GmailStorage(make_worker_settings(), httpx.MockTransport(broken))
    with pytest.raises(StorageError, match="model download failed: ConnectError"):
        await failing.model_bundle("m.json")


async def test_note_sender_without_a_row_is_an_error() -> None:
    rpc = ("POST", "/rest/v1/rpc/note_newsletter_sender")
    rec = Recorder({rpc: httpx.Response(200, json={"sender": None, "created": False})})
    with pytest.raises(StorageError, match="sender was not stored"):
        await storage(rec).note_sender(OWNER, "a@b.com", "A", "other")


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


IMAGE_ROW = ("POST", "/rest/v1/newsletter_images")


async def test_body_and_image() -> None:
    rec = Recorder({IMAGE_ROW: httpx.Response(201, json=[{"id": "img-1"}])})
    s = storage(rec)
    await s.insert_body("i1", OWNER, "<p>é</p>")
    assert rec.last_json() == {
        "item_id": "i1",
        "owner_id": OWNER,
        "html": "<p>é</p>",
        "size_bytes": 9,
        "preview_version": 1,
    }
    stored = await s.store_image("i1", OWNER, 2, b"png", "image/png", "logo")
    assert stored == StoredImage("img-1", "logo", None, None)
    upload, row = rec.requests[-2], rec.requests[-1]
    assert row.headers["Prefer"] == "return=representation"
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


async def test_image_size_is_sent_when_known() -> None:
    rec = Recorder({IMAGE_ROW: httpx.Response(201, json=[{"id": "img-2"}])})
    stored = await storage(rec).store_image(
        "i1", OWNER, 1, b"x", "image/png", None, size=(640, 320)
    )
    assert stored == StoredImage("img-2", None, 640, 320)
    body = rec.last_json()
    assert body["width"] == 640 and body["height"] == 320


async def test_sender_has_no_per_sender_images_setting() -> None:
    """Spec 081: images load for every approved sender; a stale column in a row is ignored."""
    rows = [SENDER_ROW, {**SENDER_ROW, "id": "s2", "always_load_remote_images": True}]
    rec = Recorder({("GET", "/rest/v1/newsletter_senders"): httpx.Response(200, json=rows)})
    senders = await storage(rec).list_senders(OWNER)
    assert [s.id for s in senders] == [SENDER_ROW["id"], "s2"]
    assert not hasattr(senders[0], "always_load_remote_images")


# --- spec 044: featured pictures -------------------------------------------------------------


async def test_save_featured_writes_rows_and_marks_checked() -> None:
    rec = Recorder()
    chosen = [
        Picture("https://a.example/1.jpg", None, 600, 300),
        Picture(None, "img-1", 600, 300),
    ]
    await storage(rec).save_featured("i1", OWNER, chosen, NOW)
    clear, insert, mark = rec.requests
    assert clear.method == "DELETE" and clear.url.path == "/rest/v1/newsletter_featured_images"
    assert (
        clear.url.params["item_id"] == "eq.i1"
    )  # a re-choice replaces the earlier rows (spec 111)
    assert insert.method == "POST" and insert.url.path == "/rest/v1/newsletter_featured_images"
    assert json.loads(insert.content) == [
        {
            "item_id": "i1",
            "owner_id": OWNER,
            "position": 1,
            "url": "https://a.example/1.jpg",
            "image_id": None,
            "width": 600,
            "height": 300,
        },
        {
            "item_id": "i1",
            "owner_id": OWNER,
            "position": 2,
            "url": None,
            "image_id": "img-1",
            "width": 600,
            "height": 300,
        },
    ]
    assert mark.method == "PATCH" and mark.url.path == "/rest/v1/newsletter_bodies"
    assert mark.url.params["item_id"] == "eq.i1"
    assert json.loads(mark.content) == {"featured_checked_at": NOW.astimezone(UTC).isoformat()}


async def test_save_featured_without_pictures_clears_old_rows_and_marks_checked() -> None:
    rec = Recorder()
    await storage(rec).save_featured("i1", OWNER, [], NOW)
    assert [r.method for r in rec.requests] == ["DELETE", "PATCH"]


async def test_featured_backlog_and_stored_images() -> None:
    rec = Recorder(
        {
            ("POST", "/rest/v1/rpc/featured_image_backlog"): httpx.Response(
                200, json=[{"item_id": "i2", "html": "<p>b</p>"}, {"item_id": "i1", "html": "a"}]
            ),
            ("GET", "/rest/v1/newsletter_images"): httpx.Response(
                200,
                json=[
                    {"id": "m1", "item_id": "i1", "content_id": "c1", "width": 600, "height": 300},
                    {
                        "id": "m2",
                        "item_id": "i1",
                        "content_id": None,
                        "width": None,
                        "height": None,
                    },
                ],
            ),
        }
    )
    s = storage(rec)
    since = datetime(2026, 11, 11, tzinfo=UTC)
    assert await s.featured_backlog(OWNER, since, 20) == [("i2", "<p>b</p>"), ("i1", "a")]
    assert rec.last_json() == {"p_owner": OWNER, "p_since": since.isoformat(), "p_limit": 20}
    found = await s.stored_images(["i1", "i2"])
    assert found == {
        "i1": [StoredImage("m1", "c1", 600, 300), StoredImage("m2", None, None, None)],
        "i2": [],
    }
    assert rec.requests[-1].url.params["item_id"] == "in.(i1,i2)"
    before = len(rec.requests)
    assert await s.stored_images([]) == {}
    assert len(rec.requests) == before


async def test_empty_backlog_reply() -> None:
    rec = Recorder({("POST", "/rest/v1/rpc/featured_image_backlog"): httpx.Response(200)})
    assert await storage(rec).featured_backlog(OWNER, NOW, 20) == []


# --- spec 060: preview backfill -----------------------------------------------------------


async def test_preview_backlog_reads_only_bodies_with_old_rules() -> None:
    rec = Recorder(
        {
            ("GET", "/rest/v1/newsletter_bodies"): httpx.Response(
                200,
                json=[
                    {"item_id": "i2", "html": "<p>b</p>", "items": {"title": "Two"}},
                    {"item_id": "i1", "html": "a", "items": None},
                ],
            )
        }
    )
    found = await storage(rec).preview_backlog(OWNER, 1, 50)
    assert found == [("i2", "<p>b</p>", "Two"), ("i1", "a", "")]
    params = rec.requests[-1].url.params
    assert params["select"] == "item_id,html,items(title)"
    assert params["owner_id"] == f"eq.{OWNER}"
    assert params["or"] == "(preview_version.is.null,preview_version.lt.1)"
    assert params["order"] == "created_at.desc" and params["limit"] == "50"


async def test_preview_backlog_empty_reply() -> None:
    rec = Recorder({("GET", "/rest/v1/newsletter_bodies"): httpx.Response(200)})
    assert await storage(rec).preview_backlog(OWNER, 1, 50) == []


async def test_save_preview_writes_description_then_version() -> None:
    rec = Recorder()
    await storage(rec).save_preview("i1", "A clean line.", 1, keep_description=False)
    item, body = rec.requests
    assert item.method == "PATCH" and item.url.path == "/rest/v1/items"
    assert item.url.params["id"] == "eq.i1" and item.url.params["platform"] == "eq.newsletter"
    assert json.loads(item.content) == {"description": "A clean line."}
    assert body.method == "PATCH" and body.url.path == "/rest/v1/newsletter_bodies"
    assert body.url.params["item_id"] == "eq.i1"
    assert json.loads(body.content) == {"preview_version": 1}


async def test_save_preview_can_keep_the_description() -> None:
    rec = Recorder()
    await storage(rec).save_preview("i1", None, 1, keep_description=True)
    assert [r.url.path for r in rec.requests] == ["/rest/v1/newsletter_bodies"]


# --- spec 040: the Gmail sync queue ---------------------------------------------------------


QUEUE_ROW = {
    "item_id": "i1",
    "message_id": "m1",
    "add_label": True,
    "want_read": None,
    "leave_inbox": True,
    "queued_at": "2026-12-11T12:00:00.123456+00:00",
    "attempts": 2,
}


async def test_accounts_carry_sync_and_label() -> None:
    rec = Recorder(
        {
            ("GET", "/rest/v1/gmail_accounts"): httpx.Response(
                200,
                json=[
                    {
                        "owner_id": OWNER,
                        "email": "me@example.com",
                        "history_id": None,
                        "last_sync_at": None,
                        "needs_reconnect_since": None,
                        "sync_enabled_at": "2026-12-11T12:00:00+00:00",
                        "label_id": "Label_1",
                    }
                ],
            )
        }
    )
    [account] = await storage(rec).list_accounts()
    assert (account.sync_enabled, account.label_id) == (True, "Label_1")
    assert (account.move_since, account.inbox_cleared) == (None, False)
    assert "sync_enabled_at,label_id" in rec.requests[0].url.params["select"]


async def test_save_label_id() -> None:
    rec = Recorder()
    await storage(rec).save_label_id(OWNER, "Label_2")
    assert rec.requests[-1].method == "PATCH"
    assert rec.last_json() == {"label_id": "Label_2"}


async def test_pending_changes_pages_in_queue_order() -> None:
    rec = Recorder({("GET", "/rest/v1/gmail_sync_changes"): httpx.Response(200, json=[QUEUE_ROW])})
    s = storage(rec)
    [change] = await s.pending_changes(OWNER)
    assert change == SyncChange("i1", "m1", True, None, QUEUE_ROW["queued_at"], 2, True)
    first = rec.requests[0].url.params
    assert (first["owner_id"], first["order"], first["limit"]) == (
        f"eq.{OWNER}",
        "queued_at.asc,item_id.asc",
        "1000",
    )
    assert "or" not in first
    await s.pending_changes(OWNER, change, limit=10)
    second = rec.requests[1].url.params
    when = '"2026-12-11T12:00:00.123456+00:00"'
    assert second["or"] == f"(queued_at.gt.{when},and(queued_at.eq.{when},item_id.gt.i1))"


async def test_finish_changes_deletes_only_unchanged_rows_in_chunks() -> None:
    rec = Recorder()
    done = [SyncChange(f"i{n}", f"m{n}", False, True, f"t{n}") for n in range(120)]
    await storage(rec).finish_changes(OWNER, done)
    assert [r.method for r in rec.requests] == ["DELETE"] * 3
    params = rec.requests[0].url.params
    assert params["owner_id"] == f"eq.{OWNER}"
    assert params["or"].startswith('(and(item_id.eq.i0,queued_at.eq."t0"),')
    assert params["or"].count("and(") == 50
    await storage(rec).finish_changes(OWNER, [])
    assert len(rec.requests) == 3


async def test_count_attempt_bumps_then_drops_at_five() -> None:
    rec = Recorder()
    s = storage(rec)
    assert await s.count_attempt(OWNER, SyncChange("i1", "m1", False, True, "t", 3)) is False
    assert rec.requests[-1].method == "PATCH"
    assert rec.last_json() == {"attempts": 4}
    assert rec.requests[-1].url.params["queued_at"] == "eq.t"
    assert await s.count_attempt(OWNER, SyncChange("i1", "m1", False, True, "t", 4)) is True
    assert rec.requests[-1].method == "DELETE"
    assert rec.requests[-1].url.params["item_id"] == "eq.i1"


async def test_previews_go_through_the_database_function() -> None:
    """Spec 052: the database keeps only waiting senders' 5 newest; the worker just sends one."""
    rec = Recorder()
    await storage(rec).note_preview("s1", "g1", "Subject", "First line", NOW)
    call = rec.requests[-1]
    assert call.method == "POST" and call.url.path == "/rest/v1/rpc/note_newsletter_preview"
    assert rec.last_json() == {
        "p_sender_id": "s1",
        "p_message_id": "g1",
        "p_subject": "Subject",
        "p_snippet": "First line",
        "p_received_at": NOW.isoformat(),
    }


async def test_senders_needing_previews_and_marking_them_filled() -> None:
    rec = Recorder({("GET", "/rest/v1/newsletter_senders"): httpx.Response(200, json=[SENDER_ROW])})
    s = storage(rec)
    [sender] = await s.senders_needing_previews(OWNER, NOW, 10)
    assert sender.id == "s1"
    params = rec.requests[-1].url.params
    assert params["status"] == "eq.pending" and params["previews_filled_at"] == "is.null"
    assert params["first_seen_at"] == f"lt.{NOW.isoformat()}" and params["limit"] == "10"
    assert params["owner_id"] == f"eq.{OWNER}"
    await s.mark_previews_filled("s1", NOW)
    patch = rec.requests[-1]
    assert patch.method == "PATCH" and patch.url.params["id"] == "eq.s1"
    assert rec.last_json() == {"previews_filled_at": NOW.isoformat()}


# moving out of the inbox (spec 118) ------------------------------------------------------------

SINCE = "2026-12-23T17:00:00.123456+00:00"


async def test_accounts_carry_the_move_setting_as_the_database_wrote_it() -> None:
    row = {
        "owner_id": OWNER,
        "email": "me@example.com",
        "history_id": None,
        "last_sync_at": None,
        "needs_reconnect_since": None,
        "sync_enabled_at": "2026-12-11T12:00:00+00:00",
        "label_id": None,
        "move_newsletters_since": SINCE,
        "inbox_cleared_at": "2026-12-23T17:10:00+00:00",
    }
    rec = Recorder({("GET", "/rest/v1/gmail_accounts"): httpx.Response(200, json=[row])})
    [account] = await storage(rec).list_accounts()
    assert (account.move_since, account.inbox_cleared) == (SINCE, True)
    select = rec.requests[0].url.params["select"]
    assert "move_newsletters_since,inbox_cleared_at" in select


@pytest.mark.parametrize(("rows", "moving"), [([{"owner_id": OWNER}], True), ([], False)])
async def test_still_moving_asks_the_database(rows: list[dict[str, str]], moving: bool) -> None:
    rec = Recorder({("GET", "/rest/v1/gmail_accounts"): httpx.Response(200, json=rows)})
    assert await storage(rec).still_moving(OWNER) is moving
    params = rec.requests[0].url.params
    assert params["owner_id"] == f"eq.{OWNER}"
    assert params["move_newsletters_since"] == "not.is.null"


@pytest.mark.parametrize(
    ("rows", "oldest"),
    [
        ([{"published_at": "2026-12-01T08:30:00+00:00"}], datetime(2026, 12, 1, 8, 30, tzinfo=UTC)),
        ([], None),
    ],
)
async def test_oldest_newsletter(rows: list[dict[str, str]], oldest: datetime | None) -> None:
    rec = Recorder({("GET", "/rest/v1/items"): httpx.Response(200, json=rows)})
    assert await storage(rec).oldest_newsletter(OWNER) == oldest
    params = rec.requests[0].url.params
    assert (params["owner_id"], params["platform"]) == (f"eq.{OWNER}", "eq.newsletter")
    assert (params["order"], params["limit"]) == ("published_at.asc", "1")
    assert params["published_at"] == "not.is.null"


async def test_inbox_moves_go_through_the_database_function() -> None:
    path = ("POST", "/rest/v1/rpc/gmail_queue_inbox_moves")
    rec = Recorder({path: httpx.Response(200, json=2)})
    assert await storage(rec).queue_inbox_moves(OWNER, SINCE, ["a", "b", "c"]) == 2
    assert rec.last_json() == {
        "p_owner": OWNER,
        "p_since": SINCE,
        "p_message_ids": ["a", "b", "c"],
    }
