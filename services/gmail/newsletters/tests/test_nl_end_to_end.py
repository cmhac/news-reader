"""The quickstart's automated scenario over the fakes (SC-001 to SC-005)."""

from __future__ import annotations

import logging
from collections.abc import Callable

import pytest
from gmail_fakes import (
    OWNER,
    OWNER2,
    FakeGoogle,
    FakeMail,
    FakeStore,
    image_part,
    make_raw,
    ms,
)
from news_reader_gmail_newsletters.cli import main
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
    assert all(a != "f@example.org" for _, a in store.senders)

    # 2. approve Alpha, then run again: its last 30 days arrive, Beta stays out
    alpha = store.senders[(OWNER, "hello@alpha.substack.com")]
    assert run("senders", "approve", alpha.id) == 0
    assert run("run") == 0
    assert sorted(k[1] for k in store.news_items) == ["a0", "a1", "a2"]
    assert len(store.bodies) == 3 and len(store.images) == 1
    assert store.senders[(OWNER, "news@beta.beehiiv.com")].status == "pending"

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
