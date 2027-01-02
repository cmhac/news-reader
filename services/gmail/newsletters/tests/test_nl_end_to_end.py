"""The quickstart's automated scenario over the fakes (SC-001 to SC-005)."""

from __future__ import annotations

import logging
import re
from collections.abc import Callable
from datetime import datetime, timedelta

import httpx
import pytest
from gmail_fakes import (
    NOW,
    OWNER,
    OWNER2,
    FakeGoogle,
    FakeMail,
    FakeStore,
    QuotaGmail,
    TickClock,
    image_part,
    make_raw,
    ms,
    refused,
)
from news_reader_gmail_newsletters import runner, sync
from news_reader_gmail_newsletters.cli import main
from news_reader_gmail_newsletters.gmail import GmailClient
from news_reader_gmail_newsletters.store import GmailStore

ENV = {
    "SUPABASE_URL": "https://db.example.com",
    "SUPABASE_SECRET_KEY": "service-secret-value",
    "POLLER_CONTACT": "ops@example.com",
}


def test_pending_approve_store_rerun_reject(
    capsys: pytest.CaptureFixture[str], caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    store, google = FakeStore(), FakeGoogle()
    store.connect(OWNER)
    store.connect(OWNER2)
    google.revoked.add(OWNER2)
    mail = FakeMail()
    for n, day in enumerate((12, 9, 3)):
        mail.add(
            make_raw(
                f"a{n}",
                sender="Alpha Letter <hello@alpha.substack.com>",
                subject=f"Alpha secret subject {n}",
                html=f"<p>Alpha body {n}</p>",
                when_ms=ms(day),
                images=[image_part("logo", attachment_id=None, data=b"png", size=3)]
                if n == 0
                else None,
            ),
            in_history=False,
        )
    mail.add(
        make_raw("b0", sender="Beta <news@beta.beehiiv.com>", subject="Beta issue", when_ms=ms(5)),
        in_history=False,
    )
    mail.add(
        make_raw(
            "p0", sender="Friend <f@example.org>", subject="Lunch?", text="Lunch?", when_ms=ms(2)
        ),
        in_history=False,
    )
    mail.add(
        make_raw("old", sender="Alpha Letter <hello@alpha.substack.com>", when_ms=ms(40)),
        in_history=False,
    )

    def make_store(_: object) -> GmailStore:
        return store

    factory: Callable[[str], FakeMail] = lambda token: mail

    def run(*argv: str) -> int:
        return main(
            list(argv), ENV, google=google, storage_factory=make_store, gmail_factory=factory
        )

    # 1. first run: senders are noticed, nothing is stored, the revoked reader is marked
    assert run("run") == 0
    assert len(store.senders) == 2 and not store.news_items
    assert {s.status for s in store.senders.values()} == {"pending"}
    assert store.accounts[OWNER2].needs_reconnect_since is not None
    assert all(a != "f@example.org" for _, a, _k in store.senders)

    # 2. approve Alpha, then run again: its last 30 days arrive, Beta stays out
    alpha = store.by_address(OWNER, "hello@alpha.substack.com")
    assert run("senders", "approve", alpha.id) == 0
    assert run("run") == 0
    assert sorted(k[1] for k in store.news_items) == ["a0", "a1", "a2"]
    assert len(store.bodies) == 3 and len(store.images) == 1
    assert store.by_address(OWNER, "news@beta.beehiiv.com").status == "pending"

    # 3. a rerun stores nothing new
    before = dict(store.news_items)
    assert run("run") == 0
    assert store.news_items == before

    # 4. rejecting Alpha removes everything stored from it, and later mail is ignored
    assert run("senders", "reject", alpha.id) == 0
    assert not store.news_items and not store.bodies and not store.images
    mail.add(
        make_raw("a3", sender="Alpha Letter <hello@alpha.substack.com>", when_ms=ms(0, hours_ago=1))
    )
    assert run("run") == 0
    assert not store.news_items

    # 5. the worker never deleted anything itself and no content reached the logs or output
    assert store.deleted == []
    out = capsys.readouterr().out + caplog.text
    for forbidden in (
        "secret subject",
        "Alpha body",
        "hello@alpha",
        "service-secret-value",
        "token-for",
    ):
        assert forbidden not in out


@pytest.fixture(autouse=True)
def _pinned_clock(monkeypatch: pytest.MonkeyPatch) -> None:
    """The mail is dated from NOW, so the sync's 30-day window must count from NOW too."""

    class Pinned(datetime):
        @classmethod
        def now(cls, tz=None):  # type: ignore[no-untyped-def, override]
            return NOW

    for module in (runner, sync):
        monkeypatch.setattr(module, "datetime", Pinned)


def _cli(store: FakeStore, mail: FakeMail) -> Callable[..., int]:
    google = FakeGoogle()

    def run(*argv: str) -> int:
        return main(
            list(argv),
            ENV,
            google=google,
            storage_factory=lambda _: store,
            gmail_factory=lambda token: mail,
        )

    return run


def _approved_backlog(count: int) -> tuple[FakeStore, FakeMail]:
    store, mail = FakeStore(), FakeMail()
    store.connect(OWNER)
    store.approve(OWNER, "hello@alpha.substack.com", decided_at=NOW - timedelta(days=40))
    for n in range(count):
        mail.add(
            make_raw(
                f"m{n}",
                sender="Alpha Letter <hello@alpha.substack.com>",
                when_ms=ms(count - n),
            ),
            in_history=False,
        )
    return store, mail


def test_dec_9_failure_now_keeps_progress_and_counts(caplog: pytest.LogCaptureFixture) -> None:
    """Regression: a 403 part-way through the first run used to drop everything (spec 019)."""
    from news_reader_gmail_newsletters.gmail import GmailErrorDetail, GoogleUnavailable

    caplog.set_level(logging.INFO)
    store, mail = _approved_backlog(8)
    detail = GmailErrorDetail("message", 403, "userRateLimitExceeded", "Quota exceeded")
    mail.fail_on["get:m4"] = GoogleUnavailable(detail.line(), None, detail)
    run = _cli(store, mail)
    assert run("run") == 0
    assert len(store.news_items) == 4
    assert store.accounts[OWNER].history_id == f"w:{ms(5)}"  # m3, the last handled
    assert "seen=4 stored=4" in caplog.text and "userRateLimitExceeded" in caplog.text
    [run_row] = store.runs.values()
    assert run_row.summary is not None
    assert "reader 11111111: google_unavailable" in (run_row.summary.error_summary or "")

    del mail.fail_on["get:m4"]
    assert run("run") == 0
    assert len(store.news_items) == 8


def test_a_skipped_message_can_be_reprocessed_by_hand(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.WARNING)
    store, mail = _approved_backlog(4)
    mail.fail_on["get:m2"] = refused()
    run = _cli(store, mail)
    assert run("run") == 0
    assert sorted(k[1] for k in store.news_items) == ["m0", "m1", "m3"]
    found = re.search(r"skipped message m2 .*reprocess_position=(w:\d+)", caplog.text)
    assert found is not None

    # the dev reprocess step: set the reader's position to the logged value, then run again
    del mail.fail_on["get:m2"]
    account = store.accounts[OWNER]
    store.connect(OWNER, history_id=found.group(1), last_sync_at=account.last_sync_at)
    assert run("run") == 0
    assert sorted(k[1] for k in store.news_items) == ["m0", "m1", "m2", "m3"]
    assert len(store.bodies) == 4  # nothing stored twice


# --- spec 022: pacing against a fake Gmail that enforces the per-minute quota ------------


def _paced_cli(store: FakeStore, quota: QuotaGmail) -> Callable[..., int]:
    def run(*argv: str) -> int:
        return main(
            list(argv),
            ENV,
            google=FakeGoogle(),
            storage_factory=lambda _: store,
            gmail_factory=quota.client,
        )

    return run


def test_a_300_email_backlog_gets_no_refusal_and_handles_150(
    caplog: pytest.LogCaptureFixture,
) -> None:
    """SC-001: the Dec 9 backlog, now paced, never trips Gmail's 6,000 units a minute."""
    caplog.set_level(logging.INFO)
    store, mail = _approved_backlog(300)
    quota = QuotaGmail(mail, TickClock())
    assert _paced_cli(store, quota)("run") == 0
    assert quota.refusals == 0
    assert quota.gets == 150 and len(store.news_items) == 150
    assert store.accounts[OWNER].history_id is not None
    waited = re.search(r"units=(\d+) waited=(\d+)s", caplog.text)
    assert waited is not None
    assert int(waited.group(1)) == 1 + 5 + 150 * 60
    assert int(waited.group(2)) > 0


def test_unpaced_the_same_backlog_is_refused() -> None:
    """The control: without pacing the fake Gmail refuses, as the real one did on Dec 9."""
    store, mail = _approved_backlog(300)
    quota = QuotaGmail(mail, TickClock())
    run = main(
        ["run"],
        ENV,
        google=FakeGoogle(),
        storage_factory=lambda _: store,
        gmail_factory=lambda token: GmailClient(token, httpx.MockTransport(quota.handler)),
    )
    assert run == 0
    assert quota.refusals == 1 and len(store.news_items) < 150


def test_a_day_to_day_run_of_20_emails_waits_nothing(caplog: pytest.LogCaptureFixture) -> None:
    """SC-002 / US2: ordinary runs are not slowed down."""
    caplog.set_level(logging.INFO)
    store, mail = _approved_backlog(20)
    clock = TickClock()
    quota = QuotaGmail(mail, clock)
    assert _paced_cli(store, quota)("run") == 0
    assert len(store.news_items) == 20 and clock.sleeps == []
    assert "waited=0s" in caplog.text
