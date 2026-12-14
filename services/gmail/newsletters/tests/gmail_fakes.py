"""Fakes for the Gmail worker: in-memory mail, in-memory database, message builders."""

from __future__ import annotations

import base64
import re
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
from news_reader_contracts.generated.item_schema import Item
from news_reader_gmail_newsletters.featured import Picture
from news_reader_gmail_newsletters.gmail import (
    GmailClient,
    GmailErrorDetail,
    GmailRequestError,
    GoogleUnavailable,
    GrantRevoked,
    HistoryChanges,
    HistoryExpired,
)
from news_reader_gmail_newsletters.pacing import COSTS, Pacer
from news_reader_gmail_newsletters.preview import PREVIEW_RULES_VERSION
from news_reader_gmail_newsletters.settings import GmailSettings
from news_reader_gmail_newsletters.store import (
    MAX_ATTEMPTS,
    Account,
    Sender,
    StoredImage,
    SyncChange,
)
from news_reader_worker_core import WorkerSettings
from news_reader_worker_core.testing import FakeClock, FakeStorage

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
OWNER = "11111111-1111-4111-8111-111111111111"
OWNER2 = "22222222-2222-4222-8222-222222222222"
SECRET = "service-secret-value"


def b64(data: bytes | str) -> str:
    raw = data.encode() if isinstance(data, str) else data
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def from_ms(value: int) -> datetime:
    return datetime.fromtimestamp(value / 1000, UTC)


def ms(days_ago: float = 0, *, hours_ago: float = 0) -> int:
    return int((NOW - timedelta(days=days_ago, hours=hours_ago)).timestamp() * 1000)


def make_settings(**overrides: str) -> GmailSettings:
    env = {
        "SUPABASE_URL": "https://db.example.com",
        "SUPABASE_SECRET_KEY": SECRET,
        "POLLER_CONTACT": "ops@example.com",
        "WORKER_INSTANCE": "test",
        **overrides,
    }
    return GmailSettings.from_env(env)


def make_worker_settings() -> WorkerSettings:
    return make_settings().worker


def make_raw(
    message_id: str,
    *,
    sender: str = "Daily Letter <daily@news.substack.com>",
    subject: str = "Today's issue",
    text: str | None = "Hello reader.\n\nSecond paragraph.",
    html: str | None = None,
    headers: dict[str, str] | None = None,
    when_ms: int | None = None,
    images: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """A Gmail `messages.get` (format=full) response."""
    head = [{"name": "From", "value": sender}, {"name": "Subject", "value": subject}]
    head += [{"name": name, "value": value} for name, value in (headers or {}).items()]
    parts: list[dict[str, Any]] = []
    if text is not None:
        parts.append(
            {
                "mimeType": "text/plain",
                "headers": [{"name": "Content-Type", "value": "text/plain; charset=utf-8"}],
                "body": {"data": b64(text), "size": len(text)},
            }
        )
    if html is not None:
        parts.append({"mimeType": "text/html", "body": {"data": b64(html), "size": len(html)}})
    parts.extend(images or [])
    return {
        "id": message_id,
        "internalDate": str(when_ms if when_ms is not None else ms(1)),
        "payload": {"mimeType": "multipart/alternative", "headers": head, "parts": parts},
    }


def image_part(
    content_id: str | None = "logo",
    *,
    attachment_id: str | None = "att1",
    data: bytes | None = None,
    size: int = 10,
    mime: str = "image/png",
) -> dict[str, Any]:
    headers = [{"name": "Content-ID", "value": f"<{content_id}>"}] if content_id else []
    body: dict[str, Any] = {"size": size}
    if attachment_id:
        body["attachmentId"] = attachment_id
    if data is not None:
        body["data"] = b64(data)
    return {"mimeType": mime, "filename": "x.png", "headers": headers, "body": body}


class FakeMail:
    """An in-memory inbox that answers like Gmail's REST API."""

    def __init__(self) -> None:
        self.messages: dict[str, dict[str, Any]] = {}
        self.attachments: dict[tuple[str, str], bytes] = {}
        self.history: list[str] = []
        self.history_id = "100"
        self.history_expired = False
        self.fail: Exception | None = None
        self.fail_on: dict[str, Exception] = {}
        self.requests: list[str] = []
        self.closed = False
        self.units_spent = 0
        self.seconds_waited = 0.0
        # spec 040: labels, read-state history and the writes made
        self.labels: list[dict[str, str]] = []
        self.read_changes: list[tuple[str, bool]] = []  # (message id, now read) in history order
        self.batches: list[tuple[list[str], list[str], list[str]]] = []
        self.modified: list[tuple[str, list[str], list[str]]] = []
        self.batch_fail: Exception | None = None
        self.modify_fail: dict[str, Exception] = {}

    def add(self, raw: dict[str, Any], *, in_history: bool = True) -> None:
        self.messages[raw["id"]] = raw
        if in_history:
            self.history.append(raw["id"])

    async def close(self) -> None:
        self.closed = True

    def _check(self, name: str) -> None:
        self.requests.append(name)
        if self.fail is not None:
            raise self.fail
        if name in self.fail_on:
            raise self.fail_on[name]

    async def profile(self) -> dict[str, str]:
        self._check("profile")
        return {"email": "me@example.com", "history_id": self.history_id}

    async def list_messages(self, query: str) -> list[str]:
        self._check(f"list:{query}")
        after = re.search(r"after:(\d+)", query)
        sender = re.search(r"from:(\S+)", query)
        newer = re.search(r"newer_than:(\d+)d", query)
        found = []
        for message_id, raw in self.messages.items():
            when = int(raw["internalDate"]) / 1000
            if after and when < int(after.group(1)):
                continue
            if newer and when < (NOW - timedelta(days=int(newer.group(1)))).timestamp():
                continue
            headers = {h["name"]: h["value"] for h in raw["payload"]["headers"]}
            if sender and sender.group(1) not in headers["From"] and sender.group(1) != "me":
                continue
            found.append((when, message_id))
        return [message_id for _, message_id in sorted(found, reverse=True)]

    async def list_history(self, start_history_id: str) -> tuple[list[str], str]:
        self._check("history")
        if self.history_expired:
            raise HistoryExpired("/history")
        return list(self.history), self.history_id

    async def list_changes(self, start_history_id: str) -> HistoryChanges:
        self._check("changes")
        if self.history_expired:
            raise HistoryExpired("/history")
        state: dict[str, bool] = {}
        for message_id, now_read in self.read_changes:
            state.pop(message_id, None)
            state[message_id] = now_read
        return HistoryChanges(
            list(self.history),
            [m for m, r in state.items() if r],
            [m for m, r in state.items() if not r],
            self.history_id,
        )

    async def list_labels(self) -> list[dict[str, str]]:
        self._check("labels")
        return [dict(label) for label in self.labels]

    async def create_label(self, name: str) -> str:
        self._check("label_create")
        label = {"id": f"Label_{len(self.labels) + 1}", "name": name}
        self.labels.append(label)
        return label["id"]

    async def modify(self, message_id: str, add: list[str], remove: list[str]) -> None:
        self._check(f"modify:{message_id}")
        if message_id in self.modify_fail:
            raise self.modify_fail[message_id]
        self.modified.append((message_id, add, remove))

    async def batch_modify(self, message_ids: list[str], add: list[str], remove: list[str]) -> None:
        self._check("batch_modify")
        if self.batch_fail is not None:
            raise self.batch_fail
        self.batches.append((list(message_ids), add, remove))

    async def get_message(self, message_id: str) -> dict[str, Any] | None:
        self._check(f"get:{message_id}")
        return self.messages.get(message_id)

    async def get_attachment(self, message_id: str, attachment_id: str) -> bytes:
        self._check(f"attachment:{attachment_id}")
        return self.attachments[(message_id, attachment_id)]


def refused(
    status: int = 403, reason: str = "insufficientPermissions", kind: str = "message"
) -> GmailRequestError:
    """A Gmail refusal as the client raises it."""
    return GmailRequestError(GmailErrorDetail(kind, status, reason, "Google says no"))


def google_error_body(
    status: int, reason: str, message: str = "Request had a problem"
) -> dict[str, Any]:
    """Google's standard JSON error body."""
    return {
        "error": {
            "code": status,
            "message": message,
            "errors": [{"message": message, "domain": "global", "reason": reason}],
            "status": "PERMISSION_DENIED",
        }
    }


class FakeGoogle:
    def __init__(self) -> None:
        self.revoked: set[str] = set()
        self.unavailable: set[str] = set()
        self.calls: list[str] = []

    async def access_token(self, owner_id: str) -> str:
        self.calls.append(owner_id)
        if owner_id in self.revoked:
            raise GrantRevoked("revoked")
        if owner_id in self.unavailable:
            raise GoogleUnavailable("down")
        return f"token-for-{owner_id[:4]}"


# From names of the senders the tests use, so `approve` makes the sender their mail matches.
KNOWN_NAMES = {
    "daily@news.substack.com": "Daily Letter",
    "weekly@mail.beehiiv.com": "Weekly",
    "hello@alpha.substack.com": "Alpha Letter",
    "news@beta.beehiiv.com": "Beta",
}


def name_key(name: str | None) -> str:
    """Mirror of the database's generated name_key (spec 050): case and spaces ignored."""
    return " ".join((name or "").split()).lower()


class FakeStore(FakeStorage):
    """worker-core's in-memory storage plus the Gmail tables."""

    def __init__(self) -> None:
        super().__init__(FakeClock(NOW))
        self.accounts: dict[str, Account] = {}
        self.senders: dict[tuple[str, str, str], Sender] = {}  # (owner, address, name_key)
        self.news_items: dict[tuple[str, str], Item] = {}
        self.note_sender_calls = 0
        self.item_ids: dict[tuple[str, str], str] = {}
        self.bodies: dict[str, str] = {}
        self.images: list[tuple[str, int, bytes, str, str | None]] = []
        self.deleted: list[str] = []
        self.latest: dict[str, tuple[str, datetime]] = {}
        # spec 040: the Gmail sync queue and read changes applied from Gmail
        self.changes: dict[tuple[str, str], SyncChange] = {}
        self.label_ids: dict[str, str] = {}
        self.applied: list[tuple[str, list[str], list[str]]] = []
        self.pages_read = 0
        # spec 044: picture sizes, chosen pictures and checked letters
        self.stored: dict[str, list[StoredImage]] = {}
        self.featured: dict[str, list[Picture]] = {}
        self.checked: dict[str, datetime] = {}
        # spec 052: previews of waiting senders' newest emails, and when each was filled
        self.previews: dict[str, list[tuple[str, str, str, datetime]]] = {}
        self.filled: dict[str, datetime] = {}
        # spec 060: the preview rules version each body was written with, and new previews
        self.preview_versions: dict[str, int | None] = {}
        self.descriptions: dict[str, str | None] = {}
        self.subjects: dict[str, str] = {}

    def connect(self, owner_id: str = OWNER, **fields: Any) -> Account:
        account = Account(
            owner_id,
            f"{owner_id[:4]}@example.com",
            fields.get("history_id"),
            fields.get("last_sync_at"),
            fields.get("needs_reconnect_since"),
            fields.get("sync_enabled", False),
            fields.get("label_id"),
        )
        self.accounts[owner_id] = account
        return account

    def approve(
        self,
        owner_id: str,
        address: str,
        *,
        decided_at: datetime = NOW,
        always_load: bool = False,
        name: str | None = None,
    ) -> Sender:
        sender = Sender(
            f"00000000-0000-4000-8000-{len(self.senders):012d}", owner_id, address,
            name or KNOWN_NAMES.get(address), "other", "approved", NOW.isoformat(), decided_at,
            always_load,
        )  # fmt: skip
        return self.put(sender)

    def wait(
        self, owner_id: str, address: str, *, name: str | None = None, first_seen: datetime = NOW
    ) -> Sender:
        """A sender already waiting for review before this run (spec 052)."""
        sender = Sender(
            f"00000000-0000-4000-8000-{len(self.senders):012d}", owner_id, address,
            name or KNOWN_NAMES.get(address), "other", "pending", first_seen.isoformat(), None,
        )  # fmt: skip
        return self.put(sender)

    def put(self, sender: Sender) -> Sender:
        self.senders[(sender.owner_id, sender.address, name_key(sender.display_name))] = sender
        return sender

    def by_address(self, owner_id: str, address: str) -> Sender:
        """The one sender on this address (tests with a single name per address)."""
        [sender] = [
            s for s in self.senders.values() if (s.owner_id, s.address) == (owner_id, address)
        ]
        return sender

    async def list_accounts(self) -> list[Account]:
        self._maybe_fail("list_accounts")
        return list(self.accounts.values())

    async def account_exists(self, owner_id: str) -> bool:
        return owner_id in self.accounts

    async def mark_needs_reconnect(self, owner_id: str, at: datetime) -> None:
        old = self.accounts[owner_id]
        self.accounts[owner_id] = Account(
            owner_id,
            old.email,
            old.history_id,
            old.last_sync_at,
            at,
            old.sync_enabled,
            old.label_id,
        )

    async def save_position(
        self, owner_id: str, history_id: str | None, synced_at: datetime
    ) -> None:
        self._maybe_fail("save_position")
        old = self.accounts[owner_id]
        self.accounts[owner_id] = Account(
            owner_id, old.email, history_id, synced_at, old.needs_reconnect_since,
            old.sync_enabled, old.label_id,
        )  # fmt: skip

    async def note_sender(
        self, owner_id: str, address: str, display_name: str | None, detected_as: str
    ) -> tuple[Sender, bool]:
        self.note_sender_calls += 1
        name = (display_name or "").strip()[:200] or None
        found = self.senders.get((owner_id, address, name_key(name)))
        if found is not None:
            return found, False
        sender = Sender(
            f"00000000-0000-4000-8000-{len(self.senders):012d}", owner_id, address, name, detected_as, "pending",
            NOW.isoformat(), None,
        )  # fmt: skip
        return self.put(sender), True

    async def note_latest_message(self, sender_id: str, message_id: str, at: datetime) -> None:
        self._maybe_fail("note_latest_message")
        old = self.latest.get(sender_id)
        if old is None or old[1] < at:
            self.latest[sender_id] = (message_id, at)

    async def note_preview(
        self, sender_id: str, message_id: str, subject: str, snippet: str, at: datetime
    ) -> None:
        """Like `note_newsletter_preview`: waiting senders only, a repeat ignored, 5 newest kept."""
        self._maybe_fail("note_preview")
        sender = next((s for s in self.senders.values() if s.id == sender_id), None)
        if sender is None or sender.status != "pending":
            return
        rows = self.previews.setdefault(sender_id, [])
        if all(row[0] != message_id for row in rows):
            rows.append((message_id, subject[:300], snippet[:200], at))
        rows.sort(key=lambda row: row[3], reverse=True)
        del rows[5:]

    async def senders_needing_previews(
        self, owner_id: str, before: datetime, limit: int
    ) -> list[Sender]:
        self._maybe_fail("senders_needing_previews")
        found = [
            s
            for s in self.senders.values()
            if s.owner_id == owner_id
            and s.status == "pending"
            and s.id not in self.filled
            and datetime.fromisoformat(s.first_seen_at) < before
        ]
        return sorted(found, key=lambda s: s.first_seen_at, reverse=True)[:limit]

    async def mark_previews_filled(self, sender_id: str, at: datetime) -> None:
        self._maybe_fail("mark_previews_filled")
        self.filled[sender_id] = at

    async def approved_since(self, owner_id: str, since: datetime) -> list[Sender]:
        return [
            s
            for s in self.senders.values()
            if s.owner_id == owner_id
            and s.status == "approved"
            and s.decided_at is not None
            and s.decided_at > since
        ]

    async def list_senders(
        self, owner_id: str | None = None, status: str | None = None
    ) -> list[Sender]:
        return [
            s
            for s in self.senders.values()
            if (owner_id is None or s.owner_id == owner_id)
            and (status is None or s.status == status)
        ]

    async def decide_sender(self, sender_id: str, status: str, at: datetime) -> bool:
        for key, sender in self.senders.items():
            if sender.id == sender_id:
                self.senders[key] = Sender(
                    sender.id, sender.owner_id, sender.address, sender.display_name,
                    sender.detected_as, status, sender.first_seen_at, at,
                )  # fmt: skip
                if status == "rejected":
                    for item_key in [k for k in self.news_items if k[0] == sender.owner_id]:
                        self._delete(item_key)
                return True
        return False

    def _delete(self, key: tuple[str, str]) -> None:
        item_id = self.item_ids.pop(key)
        del self.news_items[key]
        self.bodies.pop(item_id, None)
        self.images = [i for i in self.images if i[0] != item_id]
        self.stored.pop(item_id, None)
        self.featured.pop(item_id, None)
        self.checked.pop(item_id, None)

    async def insert_newsletter_item(self, item: Item) -> str | None:
        self._maybe_fail("insert_item")
        root = item.root
        key = (str(root.owner_id), root.external_id)  # type: ignore[union-attr]
        if key in self.news_items:
            return None
        self.news_items[key] = item
        item_id = f"item-{len(self.news_items)}"
        self.item_ids[key] = item_id
        return item_id

    async def insert_body(self, item_id: str, owner_id: str, html: str) -> None:
        self.bodies[item_id] = html
        self.preview_versions[item_id] = PREVIEW_RULES_VERSION

    # spec 060 ------------------------------------------------------------------------------------

    def old_body(self, item_id: str, html: str, subject: str = "", owner_id: str = OWNER) -> None:
        """A body stored before the preview rules existed (no rules version)."""
        self.bodies[item_id] = html
        self.preview_versions[item_id] = None
        self.item_ids[(owner_id, f"ext-{item_id}")] = item_id
        self.subjects[item_id] = subject

    async def preview_backlog(
        self, owner_id: str, version: int, limit: int
    ) -> list[tuple[str, str, str]]:
        self._maybe_fail("preview_backlog")
        found = [
            (item_id, self.bodies[item_id], self.subjects.get(item_id, ""))
            for (owner, _), item_id in self.item_ids.items()
            if owner == owner_id
            and item_id in self.bodies
            and (self.preview_versions.get(item_id) or 0) < version
        ]
        return found[: max(limit, 0)]

    async def save_preview(
        self, item_id: str, description: str | None, version: int, keep_description: bool
    ) -> None:
        self._maybe_fail(f"save_preview:{item_id}")
        if not keep_description:
            self.descriptions[item_id] = description
        self.preview_versions[item_id] = version

    async def store_image(
        self,
        item_id: str,
        owner_id: str,
        number: int,
        data: bytes,
        content_type: str,
        content_id: str | None,
        size: tuple[int, int] | None = None,
    ) -> StoredImage:
        self.images.append((item_id, number, data, content_type, content_id))
        width, height = size if size is not None else (None, None)
        stored = StoredImage(f"{item_id}-img-{number}", content_id, width, height)
        self.stored.setdefault(item_id, []).append(stored)
        return stored

    # spec 044 ------------------------------------------------------------------------------------

    async def save_featured(
        self, item_id: str, owner_id: str, chosen: Sequence[Picture], at: datetime
    ) -> None:
        self._maybe_fail("save_featured")
        if chosen:
            self.featured[item_id] = list(chosen)
        self.checked[item_id] = at

    def _item(self, item_id: str) -> Item:
        key = next(k for k, v in self.item_ids.items() if v == item_id)
        return self.news_items[key]

    async def featured_backlog(
        self, owner_id: str, since: datetime, limit: int
    ) -> list[tuple[str, str]]:
        allowed = {
            s.id
            for s in self.senders.values()
            if s.owner_id == owner_id and s.status == "approved" and s.always_load_remote_images
        }
        found = []
        for (owner, _), item_id in self.item_ids.items():
            root = self._item(item_id).root
            when = root.feed_time
            when = datetime.fromisoformat(when) if isinstance(when, str) else when
            if (
                owner == owner_id
                and item_id in self.bodies
                and item_id not in self.checked
                and str(root.sender_id) in allowed  # type: ignore[union-attr]
                and when >= since
            ):
                found.append((when, item_id))
        found.sort(reverse=True)
        return [(item_id, self.bodies[item_id]) for _, item_id in found[: max(limit, 0)]]

    async def stored_images(self, item_ids: Sequence[str]) -> dict[str, list[StoredImage]]:
        return {item_id: list(self.stored.get(item_id, [])) for item_id in item_ids}

    # spec 040 ------------------------------------------------------------------------------------

    def queue(
        self,
        message_id: str,
        *,
        add_label: bool = False,
        want_read: bool | None = None,
        owner_id: str = OWNER,
        attempts: int = 0,
        queued_at: str | None = None,
    ) -> SyncChange:
        change = SyncChange(
            f"item-{message_id}", message_id, add_label, want_read,
            queued_at or f"2026-12-11T12:00:{len(self.changes):02d}+00:00", attempts,
        )  # fmt: skip
        self.changes[(owner_id, change.item_id)] = change
        return change

    async def save_label_id(self, owner_id: str, label_id: str) -> None:
        self.label_ids[owner_id] = label_id

    async def pending_changes(
        self, owner_id: str, after: SyncChange | None = None, limit: int = 1000
    ) -> list[SyncChange]:
        self._maybe_fail("pending_changes")
        self.pages_read += 1
        rows = sorted(
            (c for (o, _), c in self.changes.items() if o == owner_id),
            key=lambda c: (c.queued_at, c.item_id),
        )
        if after is not None:
            rows = [c for c in rows if (c.queued_at, c.item_id) > (after.queued_at, after.item_id)]
        return rows[:limit]

    async def finish_changes(self, owner_id: str, done: list[SyncChange]) -> None:
        for change in done:
            current = self.changes.get((owner_id, change.item_id))
            if current is not None and current.queued_at == change.queued_at:
                del self.changes[(owner_id, change.item_id)]

    async def count_attempt(self, owner_id: str, change: SyncChange) -> bool:
        key = (owner_id, change.item_id)
        if change.attempts + 1 >= MAX_ATTEMPTS:
            self.changes.pop(key, None)
            return True
        self.changes[key] = SyncChange(
            change.item_id, change.message_id, change.add_label, change.want_read,
            change.queued_at, change.attempts + 1,
        )  # fmt: skip
        return False

    async def apply_read_states(
        self, owner_id: str, read: list[str], unread: list[str]
    ) -> tuple[int, int, int]:
        self._maybe_fail("apply_read_states")
        self.applied.append((owner_id, list(read), list(unread)))
        skipped = sum(1 for m in read + unread if m.startswith("pending"))
        return (
            len(read) - sum(m.startswith("pending") for m in read),
            len(unread) - sum(m.startswith("pending") for m in unread),
            skipped,
        )


class TickClock:
    """A monotonic clock in seconds whose async sleep only moves the clock forward (spec 022)."""

    def __init__(self, start: float = 1000.0) -> None:
        self.now = start
        self.sleeps: list[float] = []

    def __call__(self) -> float:
        return self.now

    async def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)
        self.now += seconds

    def pacer(self, budget: int = 5000, deadline: float = 480.0) -> Pacer:
        return Pacer(budget, self.now + deadline, clock=self, sleep=self.sleep)


class QuotaGmail:
    """Gmail's REST API over an in-memory inbox that refuses above a per-minute quota.

    Costs follow Google's quota page; the window uses the shared fake clock.
    """

    def __init__(self, mail: FakeMail, clock: TickClock, limit: int = 6000) -> None:
        self.mail = mail
        self.clock = clock
        self.limit = limit
        self.spent: list[tuple[float, int]] = []
        self.refusals = 0
        self.gets = 0

    def _cost(self, path: str) -> int:
        if path.endswith("/profile"):
            return COSTS["profile"]
        if path.endswith("/history"):
            return COSTS["history"]
        if path.endswith("/messages"):
            return COSTS["list"]
        if "/attachments/" in path:
            return COSTS["attachment"]
        return COSTS["message"]

    def handler(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        cost = self._cost(path)
        now = self.clock()
        used = sum(units for at, units in self.spent if at > now - 60)
        if used + cost > self.limit:
            self.refusals += 1
            return httpx.Response(403, json=google_error_body(403, "userRateLimitExceeded"))
        self.spent.append((now, cost))
        if path.endswith("/profile"):
            return httpx.Response(200, json={"emailAddress": "me@example.com", "historyId": 100})
        if path.endswith("/messages"):
            ids = sorted(
                self.mail.messages, key=lambda i: -int(self.mail.messages[i]["internalDate"])
            )
            return httpx.Response(200, json={"messages": [{"id": i} for i in ids]})
        if path.endswith("/history"):
            added = [{"messagesAdded": [{"message": {"id": i}}]} for i in self.mail.history]
            return httpx.Response(200, json={"history": added, "historyId": self.mail.history_id})
        message_id = path.rsplit("/", 1)[-1]
        self.gets += 1
        return httpx.Response(200, json=self.mail.messages[message_id])

    def client(self, token: str, budget: int = 5000) -> GmailClient:
        return GmailClient(token, httpx.MockTransport(self.handler), pacer=self.clock.pacer(budget))
