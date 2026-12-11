"""Pushing queued app changes to Gmail: the label and the UNREAD flag (spec 040)."""

from __future__ import annotations

import pytest
from gmail_fakes import OWNER, OWNER2, FakeMail, FakeStore, refused
from news_reader_gmail_newsletters.gmail import GmailErrorDetail, GoogleUnavailable
from news_reader_gmail_newsletters.gmail_sync import (
    LABEL_NAME,
    SyncStats,
    ensure_label,
    label_changes,
    push_changes,
)
from news_reader_gmail_newsletters.store import SyncChange


def world(**account: object) -> tuple[FakeStore, FakeMail]:
    store = FakeStore()
    store.connect(OWNER, sync_enabled=True, **account)
    return store, FakeMail()


async def push(store: FakeStore, mail: FakeMail, **kwargs: object) -> SyncStats:
    return await push_changes(store.accounts[OWNER], mail, store, SyncStats(), **kwargs)  # type: ignore[arg-type]


# the label (FR-007, FR-008, research R8) -------------------------------------------------------


async def test_creates_the_label_once_and_keeps_its_id() -> None:
    store, mail = world()
    label = await ensure_label(store.accounts[OWNER], mail, store)
    assert mail.labels == [{"id": label, "name": LABEL_NAME}]
    assert store.label_ids == {OWNER: label}


async def test_a_renamed_label_is_kept_by_id() -> None:
    store, mail = world(label_id="Label_9")
    mail.labels = [{"id": "Label_9", "name": "My newsletters"}]
    assert await ensure_label(store.accounts[OWNER], mail, store) == "Label_9"
    assert "label_create" not in mail.requests
    assert store.label_ids == {}


async def test_a_lost_id_finds_the_label_by_name() -> None:
    store, mail = world(label_id="Label_gone")
    mail.labels = [{"id": "Label_3", "name": LABEL_NAME}]
    assert await ensure_label(store.accounts[OWNER], mail, store) == "Label_3"
    assert "label_create" not in mail.requests
    assert store.label_ids == {OWNER: "Label_3"}


async def test_a_deleted_label_is_made_again() -> None:
    store, mail = world(label_id="Label_gone")
    label = await ensure_label(store.accounts[OWNER], mail, store)
    assert mail.requests.count("label_create") == 1
    assert store.label_ids == {OWNER: label}


class RacingMail(FakeMail):
    """Another run created the label between our list and our create."""

    async def create_label(self, name: str) -> str:
        self.labels.append({"id": "Label_other", "name": name})
        raise refused(409, "conflict", "label_create")


async def test_a_create_conflict_lists_again() -> None:
    store = FakeStore()
    store.connect(OWNER, sync_enabled=True)
    mail = RacingMail()
    assert await ensure_label(store.accounts[OWNER], mail, store) == "Label_other"
    assert mail.requests.count("labels") == 2


class StubbornMail(FakeMail):
    def __init__(self, status: int) -> None:
        super().__init__()
        self.status = status

    async def create_label(self, name: str) -> str:
        raise refused(self.status, "nope", "label_create")


@pytest.mark.parametrize("status", [400, 409])
async def test_other_create_refusals_propagate(status: int) -> None:
    store = FakeStore()
    store.connect(OWNER, sync_enabled=True)
    with pytest.raises(Exception, match="nope"):
        await ensure_label(store.accounts[OWNER], StubbornMail(status), store)


# mapping rows to label changes (contracts/gmail-api.md) ----------------------------------------


@pytest.mark.parametrize(
    ("add_label", "want_read", "add", "remove"),
    [
        (True, None, ["L"], []),
        (True, True, ["L"], ["UNREAD"]),
        (True, False, ["L", "UNREAD"], []),
        (False, True, [], ["UNREAD"]),
        (False, False, ["UNREAD"], []),
    ],
)
def test_rows_map_to_label_changes(
    add_label: bool, want_read: bool | None, add: list[str], remove: list[str]
) -> None:
    change = SyncChange("i", "m", add_label, want_read, "t")
    assert label_changes(change, "L") == (add, remove)


# pushing ---------------------------------------------------------------------------------------


async def test_nothing_queued_makes_no_gmail_call() -> None:
    store, mail = world()
    stats = await push(store, mail)
    assert mail.requests == []
    assert stats == SyncStats()


async def test_identical_changes_go_in_one_batch_and_are_removed() -> None:
    store, mail = world()
    for n in range(3):
        store.queue(f"m{n}", add_label=True)
    store.queue("m9", want_read=True)
    stats = await push(store, mail)
    label = store.label_ids[OWNER]
    assert sorted(mail.batches) == sorted(
        [(["m0", "m1", "m2"], [label], []), (["m9"], [], ["UNREAD"])]
    )
    assert store.changes == {}
    assert (stats.labelled, stats.read, stats.unread) == (3, 1, 0)


async def test_read_and_unread_only_rows_need_no_label() -> None:
    store, mail = world()
    store.queue("m1", want_read=False)
    stats = await push(store, mail)
    assert mail.batches == [(["m1"], ["UNREAD"], [])]
    assert "labels" not in mail.requests
    assert stats.unread == 1


async def test_a_change_queued_meanwhile_is_kept() -> None:
    store, _ = world()
    store.queue("m1", want_read=True)

    class ChangingMail(FakeMail):
        async def batch_modify(self, ids: list[str], add: list[str], remove: list[str]) -> None:
            await super().batch_modify(ids, add, remove)
            store.queue("m1", want_read=False, queued_at="2026-12-11T13:00:00+00:00")

    await push_changes(store.accounts[OWNER], ChangingMail(), store, SyncStats())
    [kept] = store.changes.values()
    assert kept.want_read is False


async def test_only_this_readers_rows_are_pushed() -> None:
    store, mail = world()
    store.queue("theirs", want_read=True, owner_id=OWNER2)
    await push(store, mail)
    assert mail.batches == []
    assert len(store.changes) == 1


async def test_large_queues_are_split_and_paged() -> None:
    store, mail = world()
    for n in range(2500):
        store.queue(f"m{n:04d}", want_read=True, queued_at=f"2026-12-11T12:00:00.{n:06d}+00:00")
    stats = await push(store, mail)
    assert [len(ids) for ids, _, _ in mail.batches] == [1000, 1000, 500]
    assert stats.read == 2500
    assert store.changes == {}


async def test_at_most_five_pages_per_run() -> None:
    mail = FakeMail()

    class EndlessStore(FakeStore):
        async def pending_changes(
            self, owner_id: str, after: SyncChange | None = None, limit: int = 1000
        ) -> list[SyncChange]:
            self.pages_read += 1
            base = self.pages_read * limit
            return [
                SyncChange(f"i{base + n}", f"m{base + n}", False, True, f"t{base + n}")
                for n in range(limit)
            ]

    endless = EndlessStore()
    endless.connect(OWNER, sync_enabled=True)
    await push_changes(endless.accounts[OWNER], mail, endless, SyncStats())
    assert endless.pages_read == 5
    assert len(mail.batches) == 5


async def test_out_of_time_stops_before_the_next_call() -> None:
    store, mail = world()
    store.queue("m1", want_read=True)
    stats = await push(store, mail, out_of_time=lambda: True)
    assert mail.batches == []
    assert stats.stopped == "out of time"
    assert len(store.changes) == 1


# refusals (FR-015, research R9) -----------------------------------------------------------------


@pytest.mark.parametrize("status", [400, 404])
async def test_a_refused_batch_is_retried_one_by_one(status: int) -> None:
    store, mail = world()
    store.queue("m1", want_read=True)
    store.queue("gone", want_read=True)
    store.queue("bad", want_read=True)
    mail.batch_fail = refused(status, "invalidArgument", "batch_modify")
    mail.modify_fail = {
        "gone": refused(404, "notFound", "modify"),
        "bad": refused(400, "failedPrecondition", "modify"),
    }
    stats = await push(store, mail)
    assert mail.modified == [("m1", [], ["UNREAD"])]
    assert (stats.read, stats.dropped, stats.failed) == (1, 1, 1)
    [left] = store.changes.values()
    assert (left.message_id, left.attempts) == ("bad", 1)


async def test_a_fifth_refusal_drops_the_row_and_logs_it(caplog: pytest.LogCaptureFixture) -> None:
    store, mail = world()
    store.queue("bad", want_read=True, attempts=4)
    mail.batch_fail = refused(400, "failedPrecondition", "batch_modify")
    mail.modify_fail = {"bad": refused(400, "failedPrecondition", "modify")}
    stats = await push(store, mail)
    assert stats.dropped == 1
    assert store.changes == {}
    assert any("dropped a Gmail change" in r.getMessage() for r in caplog.records)


async def test_other_batch_refusals_stop_the_step_and_keep_rows() -> None:
    store, mail = world()
    store.queue("m1", want_read=True)
    mail.batch_fail = refused(403, "insufficientPermissions", "batch_modify")
    with pytest.raises(Exception, match="insufficientPermissions"):
        await push(store, mail)
    assert len(store.changes) == 1


async def test_rate_limits_propagate_and_keep_rows() -> None:
    store, mail = world()
    store.queue("m1", want_read=True)
    detail = GmailErrorDetail("batch_modify", 429, "rateLimitExceeded", "slow down")
    mail.batch_fail = GoogleUnavailable(detail.line(), None, detail)
    with pytest.raises(GoogleUnavailable):
        await push(store, mail)
    assert len(store.changes) == 1


# a clean stop and nothing destructive (US4, FR-009, SC-005) ------------------------------------


async def test_no_request_ever_removes_labels_other_than_unread_or_deletes() -> None:
    store, mail = world()
    for n, (add_label, want_read) in enumerate(
        [(True, None), (True, True), (True, False), (False, True), (False, False)]
    ):
        store.queue(f"m{n}", add_label=add_label, want_read=want_read)
    store.queue("solo", want_read=True)
    mail.modify_fail = {}
    await push(store, mail)
    label = store.label_ids[OWNER]
    writes = [(add, remove) for _, add, remove in mail.batches] + [
        (add, remove) for _, add, remove in mail.modified
    ]
    assert writes
    assert all(set(add) <= {label, "UNREAD"} for add, _ in writes)
    assert all(set(remove) <= {"UNREAD"} for _, remove in writes)
    assert {r.split(":")[0] for r in mail.requests} <= {"labels", "label_create", "batch_modify"}


async def test_a_reader_waiting_to_reconnect_is_not_pushed() -> None:
    from gmail_fakes import NOW, FakeGoogle, make_settings
    from news_reader_gmail_newsletters.runner import run_pass

    store, mail = world()
    store.connect(OWNER, sync_enabled=True, needs_reconnect_since=NOW)
    store.queue("m1", want_read=True)
    result = await run_pass(
        make_settings(), store, FakeGoogle(), lambda token: mail, now=lambda: NOW
    )
    assert result.outcomes[0].status == "skipped_marked"
    assert mail.requests == []
    assert len(store.changes) == 1
