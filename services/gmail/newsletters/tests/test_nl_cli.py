from __future__ import annotations

import sys
from collections.abc import Callable
from datetime import timedelta
from typing import Any

import pytest
from gmail_fakes import (
    NOW,
    OWNER,
    OWNER2,
    FakeGoogle,
    FakeMail,
    FakeStore,
    make_raw,
)
from news_reader_gmail_newsletters.cli import main
from news_reader_gmail_newsletters.store import GmailStore
from news_reader_worker_core import SettingsError

ENV = {
    "SUPABASE_URL": "https://db.example.com",
    "SUPABASE_SECRET_KEY": "service-secret-value",
    "POLLER_CONTACT": "ops@example.com",
}
SUBSTACK = "Daily Letter <daily@news.substack.com>"


def factory(store: FakeStore) -> Callable[[object], GmailStore]:
    def make(settings: object) -> GmailStore:
        return store

    return make


def test_invalid_configuration_exits_two_naming_variables_only(
    capsys: pytest.CaptureFixture[str],
) -> None:
    assert main(["run"], {}) == 2
    err = capsys.readouterr().err
    assert "SUPABASE_URL" in err and "service-secret-value" not in err


def test_run_without_the_token_exchange_exits_two(
    capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setitem(sys.modules, "news_reader_google_access", None)
    assert main([], ENV, storage_factory=factory(FakeStore())) == 2
    assert "spec 015" in capsys.readouterr().err


def test_run_prints_counts_only(capsys: pytest.CaptureFixture[str]) -> None:
    store = FakeStore()
    store.connect(OWNER, history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail = FakeMail()
    mail.add(make_raw("m1", sender=SUBSTACK, subject="Private subject"))
    code = main(
        ["run"],
        ENV,
        google=FakeGoogle(),
        storage_factory=factory(store),
        gmail_factory=lambda token: mail,
    )
    out = capsys.readouterr().out
    assert code == 0
    assert out.strip() == ("readers=1 pending_senders=1 items_stored=0 messages_seen=1 problems=0")
    assert "Private" not in out and "substack" not in out


def test_senders_list_approve_reject(capsys: pytest.CaptureFixture[str]) -> None:
    import asyncio

    store = FakeStore()
    sender = asyncio.run(store.add_pending_sender(OWNER, "a@news.example.com", "Name", "keyword"))

    def run(*argv: str) -> int:
        return main(list(argv), ENV, storage_factory=factory(store))

    assert run("senders", "list", "--status", "pending", "--reader", OWNER) == 0
    out = capsys.readouterr().out
    assert sender.id in out and "a@news.example.com (Name)" in out and "pending" in out
    assert run("senders", "approve", sender.id) == 0
    assert store.senders[(OWNER, "a@news.example.com")].status == "approved"
    assert run("senders", "reject", sender.id) == 0
    assert store.senders[(OWNER, "a@news.example.com")].status == "rejected"
    assert run("senders", "list") == 0
    assert "rejected" in capsys.readouterr().out


def test_unknown_sender_ids_exit_nonzero(capsys: pytest.CaptureFixture[str]) -> None:
    store = FakeStore()
    code = main(["senders", "approve", "nope"], ENV, storage_factory=factory(store))
    assert code == 1 and "no such sender: nope" in capsys.readouterr().err


def test_senders_without_a_nameless_sender_prints_no_parentheses(
    capsys: pytest.CaptureFixture[str],
) -> None:
    import asyncio

    store = FakeStore()
    asyncio.run(store.add_pending_sender(OWNER, "b@news.example.com", None, "other"))
    main(["senders", "list"], ENV, storage_factory=factory(store))
    assert "(" not in capsys.readouterr().out


def test_default_storage_and_missing_exchange(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    for name, value in ENV.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setitem(sys.modules, "news_reader_google_access", None)
    assert main([]) == 2
    assert "not installed" in capsys.readouterr().err


def _fake_package(monkeypatch: pytest.MonkeyPatch, from_env: Any) -> None:
    import sys
    import types

    module = types.ModuleType("news_reader_google_access")
    module.GoogleAccessExchange = type(  # type: ignore[attr-defined]
        "GoogleAccessExchange", (), {"from_env": staticmethod(from_env)}
    )
    module.GoogleAccessError = type("GoogleAccessError", (Exception,), {})  # type: ignore[attr-defined]
    module.GrantRevoked = type("GrantRevoked", (module.GoogleAccessError,), {})  # type: ignore[attr-defined]
    module.GoogleUnavailable = type("GoogleUnavailable", (module.GoogleAccessError,), {})  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "news_reader_google_access", module)


def test_real_google_exchange_is_used_when_installed(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _fake_package(monkeypatch, lambda: FakeGoogle())
    store = FakeStore()
    assert main(["run"], ENV, storage_factory=factory(store)) == 0


def test_missing_exchange_variables_exit_two(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def refuse() -> None:
        raise SettingsError(["GOOGLE_CLIENT_ID"])

    _fake_package(monkeypatch, refuse)
    assert main(["run"], ENV, storage_factory=factory(FakeStore())) == 2
    assert "GOOGLE_CLIENT_ID" in capsys.readouterr().err


def test_python_dash_m_entry_point(monkeypatch: pytest.MonkeyPatch) -> None:
    import runpy

    for name in ENV:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr("sys.argv", ["gmail-newsletters", "run"])
    with pytest.raises(SystemExit) as raised:
        runpy.run_module("news_reader_gmail_newsletters", run_name="__main__")
    assert raised.value.code == 2


def test_default_gmail_client_is_paced_per_reader(monkeypatch: pytest.MonkeyPatch) -> None:
    """Spec 022 FR-004: each reader gets its own pacer with the run deadline."""
    import time

    from news_reader_gmail_newsletters import cli
    from news_reader_gmail_newsletters.pacing import Pacer

    pacers: list[Pacer] = []

    def fake_client(token: str, *, pacer: Pacer) -> FakeMail:
        pacers.append(pacer)
        return FakeMail()

    monkeypatch.setattr(cli, "GmailClient", fake_client)
    store = FakeStore()
    store.connect(OWNER, history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    store.connect(OWNER2, history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    before = time.monotonic()
    env = {**ENV, "GMAIL_QUOTA_UNITS_PER_MINUTE": "3000", "GMAIL_RUN_DEADLINE_SECONDS": "300"}
    assert main(["run"], env, google=FakeGoogle(), storage_factory=factory(store)) == 0
    assert len(pacers) == 2 and pacers[0] is not pacers[1]
    assert all(p.budget == 3000 for p in pacers)
    assert all(before + 300 <= p.deadline <= time.monotonic() + 300 for p in pacers)
    assert pacers[0].deadline == pacers[1].deadline


def test_senders_list_prints_the_address_label() -> None:
    # Spec 020 FR-003a: a sender found by its address is listed with the new label.
    from news_reader_gmail_newsletters.senders import format_sender
    from news_reader_gmail_newsletters.store import Sender

    sender = Sender(
        "00000000-0000-4000-8000-000000000099", OWNER, "newsletter@example.org", "Club",
        "address", "pending", NOW.isoformat(), None,
    )  # fmt: skip
    line = format_sender(sender)
    assert "address " in line
    assert line.endswith("newsletter@example.org (Club)")
