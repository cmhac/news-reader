from __future__ import annotations

import logging
from dataclasses import replace
from datetime import timedelta

import pytest
from gmail_fakes import (
    NOW,
    OWNER,
    OWNER2,
    SECRET,
    FakeGoogle,
    FakeMail,
    FakeStore,
    make_raw,
    make_settings,
    ms,
    refused,
)
from news_reader_gmail_newsletters.pacing import PacingDeadline
from news_reader_gmail_newsletters.runner import run_pass
from news_reader_worker_core import RunStatus

SUBSTACK = "Daily Letter <daily@news.substack.com>"


def world(*owners: str) -> tuple[FakeStore, dict[str, FakeMail], FakeGoogle]:
    store, mails, google = FakeStore(), {}, FakeGoogle()
    for owner in owners:
        store.connect(owner, history_id="50", last_sync_at=NOW - timedelta(minutes=10))
        store.approve(owner, "daily@news.substack.com", decided_at=NOW - timedelta(days=40))
        mail = FakeMail()
        mail.add(make_raw(f"m-{owner[:2]}", sender=SUBSTACK))
        mails[f"token-for-{owner[:4]}"] = mail
    return store, mails, google


async def go(store: FakeStore, mails: dict[str, FakeMail], google: FakeGoogle, **env: str):  # type: ignore[no-untyped-def]
    return await run_pass(
        make_settings(**env), store, google, lambda token: mails[token], now=lambda: NOW
    )


async def test_healthy_pass_logs_one_run() -> None:
    store, mails, google = world(OWNER, OWNER2)
    result = await go(store, mails, google)
    assert result.status is RunStatus.success and result.exit_code == 0
    assert (result.summary.items_seen, result.summary.items_written) == (2, 2)
    assert result.summary.error_summary is None
    [run] = store.runs.values()
    assert run.service.value == "gmail" and run.status == "success"
    assert all(m.closed for m in mails.values())


async def test_revoked_reader_is_marked_and_others_finish() -> None:
    store, mails, google = world(OWNER, OWNER2)
    google.revoked.add(OWNER)
    result = await go(store, mails, google)
    assert result.exit_code == 0
    assert store.accounts[OWNER].needs_reconnect_since == NOW
    assert len(store.news_items) == 1 and (OWNER2, "m-22") in store.news_items
    assert result.summary.error_summary == "reader 11111111: revoked"
    again = await go(store, mails, google)
    assert [o.status for o in again.outcomes] == ["skipped_marked", "ok"]
    assert google.calls.count(OWNER) == 1  # no second call to Google for the marked reader


async def test_google_outage_leaves_the_position_alone() -> None:
    store, mails, google = world(OWNER, OWNER2)
    google.unavailable.add(OWNER)
    result = await go(store, mails, google)
    assert [o.status for o in result.outcomes] == ["google_unavailable", "ok"]
    assert store.accounts[OWNER].history_id == "50"
    assert store.accounts[OWNER].needs_reconnect_since is None


async def test_gmail_throttling_midway_is_an_outage_too() -> None:
    from news_reader_gmail_newsletters.gmail import GoogleUnavailable

    store, mails, google = world(OWNER)
    next(iter(mails.values())).fail = GoogleUnavailable("429", 3)
    result = await go(store, mails, google)
    assert result.outcomes[0].status == "google_unavailable"


async def test_unexpected_error_is_recorded_and_the_pass_continues() -> None:
    store, mails, google = world(OWNER, OWNER2)
    mails["token-for-1111"].fail = refused(kind="profile")
    result = await go(store, mails, google)
    assert [o.status for o in result.outcomes] == ["error", "ok"]
    assert result.exit_code == 0 and result.summary.items_written == 1
    assert len(store.errors) == 1
    assert "reader 11111111: error" in (result.summary.error_summary or "")


async def test_a_reader_who_disconnected_is_skipped() -> None:
    store, mails, google = world(OWNER)
    accounts = await store.list_accounts()

    async def stale() -> list:  # type: ignore[type-arg]
        return accounts

    del store.accounts[OWNER]
    store.list_accounts = stale  # type: ignore[method-assign]
    result = await go(store, mails, google)
    assert result.outcomes[0].status == "skipped_marked" and google.calls == []


async def test_whole_pass_failure_closes_the_run_as_failed() -> None:
    store, mails, google = world(OWNER)
    store.fail_on.add("list_accounts")
    result = await go(store, mails, google)
    assert result.status is RunStatus.error and result.exit_code == 1
    assert result.summary.error_summary == "StorageError"
    [run] = store.runs.values()
    assert run.status == "error"


async def test_run_that_cannot_start_returns_one_without_closing() -> None:
    store, mails, google = world(OWNER)
    store.fail_on.add("create_run")
    result = await go(store, mails, google)
    assert result.exit_code == 1 and not store.runs


async def test_run_that_cannot_be_closed_returns_one() -> None:
    store, mails, google = world(OWNER)
    store.fail_on.add("finish_run")
    result = await go(store, mails, google)
    assert result.exit_code == 1


async def test_deadline_stops_new_readers() -> None:
    store, mails, google = world(OWNER, OWNER2)
    ticks = iter([0.0, 0.0, 1000.0, 1000.0, 1000.0, 1000.0])
    result = await run_pass(
        make_settings(),
        store,
        google,
        lambda token: mails[token],
        now=lambda: NOW,
        monotonic=lambda: next(ticks),
    )
    assert len(result.outcomes) == 1


async def test_error_summary_is_capped() -> None:
    store, mails, google = world(OWNER)
    result = await go(store, mails, google)
    assert result.summary.error_summary is None
    google.revoked.add(OWNER)
    store.accounts[OWNER] = store.accounts[OWNER].__class__(OWNER, "x@example.com", "50", NOW, None)
    again = await go(store, mails, google)
    assert len(again.summary.error_summary or "") <= 2000


async def test_logs_hold_ids_and_counts_only(caplog: pytest.LogCaptureFixture) -> None:
    store, mails, google = world(OWNER)
    mails["token-for-1111"].messages["m-11"] = make_raw(
        "m-11", sender=SUBSTACK, subject="Top secret subject", text="secret body text"
    )
    caplog.set_level(logging.DEBUG)
    result = await go(store, mails, google)
    blob = caplog.text + (result.summary.error_summary or "") + repr(result)
    for forbidden in ("secret", "daily@news.substack.com", "token-for-1111"):
        assert forbidden not in blob
    assert "reader 11111111: ok seen=1 stored=1" in caplog.text


# Spec 019: Google's detail reaches logs and pipeline errors; counts survive a stop.


def backlog_world(count: int = 6) -> tuple[FakeStore, dict[str, FakeMail], FakeGoogle, FakeMail]:
    store, mails, google = FakeStore(), {}, FakeGoogle()
    store.connect(OWNER)
    store.approve(OWNER, "daily@news.substack.com", decided_at=NOW - timedelta(days=40))
    mail = FakeMail()
    for n in range(count):
        mail.add(make_raw(f"m{n}", sender=SUBSTACK, when_ms=ms(count - n)), in_history=False)
    mails["token-for-1111"] = mail
    return store, mails, google, mail


async def test_rate_limit_stop_logs_google_detail_and_keeps_counts(
    caplog: pytest.LogCaptureFixture,
) -> None:
    from news_reader_gmail_newsletters.gmail import GmailErrorDetail, GoogleUnavailable

    caplog.set_level(logging.INFO)
    store, mails, google, mail = backlog_world()
    detail = GmailErrorDetail("message", 403, "userRateLimitExceeded", "Quota exceeded")
    mail.fail_on["get:m3"] = GoogleUnavailable(detail.line(), None, detail)
    result = await go(store, mails, google)
    [outcome] = result.outcomes
    assert outcome.status == "google_unavailable"
    assert (result.summary.items_seen, result.summary.items_written) == (3, 3)
    messages = [r.getMessage() for r in caplog.records]
    assert (
        "reader 11111111: google_unavailable seen=3 stored=3 pending=0 skipped=0 skipped_errors=0"
        " featured=0/3 previews=0 scored=0 suggested=0 dropped=0 fallbacks=0 units=0 waited=0s"
        in messages
    )
    assert (
        "reader 11111111 stopped: gmail message 403 userRateLimitExceeded: Quota exceeded"
        in messages
    )
    assert not store.errors  # an outage is not a bug


async def test_auth_refusal_is_an_error_not_a_reconnect() -> None:
    from news_reader_gmail_newsletters.gmail import GmailAuthRefused, GmailErrorDetail

    store, mails, google, mail = backlog_world()
    mail.fail_on["get:m2"] = GmailAuthRefused(
        GmailErrorDetail("message", 401, "authError", "Invalid Credentials")
    )
    result = await go(store, mails, google)
    assert result.outcomes[0].status == "error"
    assert store.accounts[OWNER].needs_reconnect_since is None
    [error] = store.errors.values()
    assert "gmail message 401 authError: Invalid Credentials" in error.record.message
    assert result.summary.items_written == 2


async def test_pipeline_error_holds_google_detail_line() -> None:
    store, mails, google, mail = backlog_world()
    mail.fail = refused(kind="profile")
    await go(store, mails, google)
    [error] = store.errors.values()
    assert error.record.message == "gmail profile 403 insufficientPermissions: Google says no"


async def test_skip_limit_ends_the_reader_as_an_error(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.INFO)
    store, mails, google, mail = backlog_world()
    mail.fail_on["get:m1"] = refused()
    mail.fail_on["get:m2"] = refused()
    result = await go(store, mails, google, GMAIL_MAX_SKIPPED_ERRORS="1")
    assert result.outcomes[0].status == "error"
    assert result.outcomes[0].stats.skipped_errors == 1
    assert any(
        r.getMessage().startswith("reader 11111111 stopped: SkipLimitReached: more than 1")
        for r in caplog.records
    )
    assert len(store.errors) == 1


# --- spec 022 ------------------------------------------------------------------------------


async def test_out_of_time_for_quota_outside_the_loop_is_not_an_error(
    caplog: pytest.LogCaptureFixture,
) -> None:
    from news_reader_gmail_newsletters.pacing import PacingDeadline

    caplog.set_level(logging.INFO)
    store, mails, google = world(OWNER)
    mail = mails["token-for-1111"]
    mail.fail = PacingDeadline("no time")
    result = await go(store, mails, google)
    [outcome] = result.outcomes
    assert outcome.status == "out_of_time" and outcome.detail is None
    assert not store.errors
    assert store.accounts[OWNER].history_id == "50"
    assert mail.closed


async def test_the_reader_line_reports_units_and_whole_seconds_waited(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO)
    store, mails, google = world(OWNER)
    mail = mails["token-for-1111"]
    mail.units_spent, mail.seconds_waited = 1234, 61.4
    result = await go(store, mails, google)
    assert (result.outcomes[0].units, result.outcomes[0].waited) == (1234, 61.4)
    assert "units=1234 waited=61s" in caplog.text


# --- spec 040: Gmail changes after ingest, in their own error boundary (FR-015, FR-018) ------


def sync_world() -> tuple[FakeStore, dict[str, FakeMail], FakeGoogle]:
    store, mails, google = FakeStore(), {}, FakeGoogle()
    store.connect(
        OWNER, history_id="50", last_sync_at=NOW - timedelta(minutes=10), sync_enabled=True
    )
    store.approve(OWNER, "daily@news.substack.com", decided_at=NOW - timedelta(days=40))
    mail = FakeMail()
    mail.add(make_raw("m-new", sender=SUBSTACK))
    mails["token-for-1111"] = mail
    store.queue("m-old", add_label=True, want_read=True)
    return store, mails, google


async def test_a_sync_reader_gets_its_changes_pushed_and_logged(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO)
    store, mails, google = sync_world()
    result = await go(store, mails, google)
    [outcome] = result.outcomes
    assert outcome.status == "ok"
    assert (outcome.sync.labelled, outcome.sync.read) == (1, 1)
    assert store.changes == {}
    assert (
        "reader 11111111 gmail: labelled=1 marked_read=1 marked_unread=0 moved=0 dropped=0 failed=0"
        in [r.getMessage() for r in caplog.records]
    )


async def test_a_reader_without_sync_is_not_pushed(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.INFO)
    store, mails, google = world(OWNER)
    store.queue("m-old", want_read=True)
    result = await go(store, mails, google)
    assert mails["token-for-1111"].batches == []
    assert result.outcomes[0].sync_enabled is False
    assert not any(" gmail: " in r.getMessage() for r in caplog.records)


async def test_a_failed_push_never_fails_the_ingest(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.INFO)
    store, mails, google = sync_world()
    mails["token-for-1111"].batch_fail = refused(403, "insufficientPermissions", "batch_modify")
    result = await go(store, mails, google)
    [outcome] = result.outcomes
    assert outcome.status == "ok" and result.exit_code == 0
    assert result.summary.items_written == 1
    assert len(store.changes) == 1
    assert "insufficientPermissions" in (outcome.sync.stopped or "")
    assert any("gmail changes stopped" in r.getMessage() for r in caplog.records)


async def test_running_out_of_quota_time_during_the_push_keeps_the_rows() -> None:
    from news_reader_gmail_newsletters.pacing import PacingDeadline

    store, mails, google = sync_world()
    mails["token-for-1111"].batch_fail = PacingDeadline()
    result = await go(store, mails, google)
    [outcome] = result.outcomes
    assert outcome.status == "ok"
    assert outcome.sync.stopped == "out of time"
    assert len(store.changes) == 1


async def test_a_given_measurer_is_used_and_left_open() -> None:
    store, mails, google = world(OWNER)
    store.approve(OWNER, "daily@news.substack.com")
    mails["token-for-1111"].add(make_raw("m-pic", html='<img src="https://cdn.example/a.jpg">'))
    seen: list[list[str]] = []

    class Measurer:
        async def measure(self, urls):  # type: ignore[no-untyped-def]
            seen.append(list(urls))
            return {url: (600, 300) for url in urls}

    result = await run_pass(
        make_settings(), store, google, lambda token: mails[token], now=lambda: NOW,
        measurer=Measurer(),
    )  # fmt: skip
    assert result.exit_code == 0
    assert ["https://cdn.example/a.jpg"] in seen
    assert result.outcomes[0].stats.featured >= 1


# --- spec 118: clearing the inbox after a reader turns moving on ------------------------------

SINCE = "2026-12-09T11:00:00+00:00"


def raising(error: Exception):  # type: ignore[no-untyped-def]
    async def fail(owner_id: str) -> None:
        raise error

    return fail


async def test_turning_on_moving_clears_stored_newsletters_in_the_same_run(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO)
    store, mails, google = sync_world()
    store.accounts[OWNER] = replace(store.accounts[OWNER], move_since=SINCE)
    result = await go(store, mails, google)
    [outcome] = result.outcomes
    moved = [ids for ids, _, remove in mails["token-for-1111"].batches if "INBOX" in remove]
    assert moved == [["m-new"]]
    assert outcome.sync.moved == 1
    assert store.accounts[OWNER].inbox_cleared is True
    assert any("moved=1" in r.getMessage() for r in caplog.records)


async def test_a_failed_clear_out_keeps_the_other_changes_and_the_ingest(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO)
    store, mails, google = sync_world()
    store.accounts[OWNER] = replace(store.accounts[OWNER], move_since=SINCE)
    store.oldest_newsletter = raising(RuntimeError(f"no {SECRET}"))  # type: ignore[method-assign]
    result = await go(store, mails, google)
    [outcome] = result.outcomes
    assert outcome.status == "ok" and result.exit_code == 0
    assert outcome.sync.labelled == 1 and store.changes == {}
    assert store.accounts[OWNER].inbox_cleared is False  # tried again next run
    lines = [r.getMessage() for r in caplog.records if "inbox clear-out" in r.getMessage()]
    assert len(lines) == 1 and SECRET not in lines[0]


async def test_a_clear_out_out_of_time_waits_for_the_next_run() -> None:
    store, mails, google = sync_world()
    store.accounts[OWNER] = replace(store.accounts[OWNER], move_since=SINCE)
    store.oldest_newsletter = raising(PacingDeadline())  # type: ignore[method-assign]
    result = await go(store, mails, google)
    assert result.outcomes[0].sync.stopped == "out of time"
    assert store.accounts[OWNER].inbox_cleared is False
