"""Spec 052: text-only previews of waiting senders' newest emails."""

from __future__ import annotations

from datetime import timedelta

from gmail_fakes import NOW, OWNER, FakeMail, FakeStore, make_raw, make_settings, ms, refused
from news_reader_gmail_newsletters.message import parse_message
from news_reader_gmail_newsletters.pacing import PacingDeadline
from news_reader_gmail_newsletters.sync import ReaderStats, _fill_previews, sync_reader

WEEKLY = "Weekly <weekly@mail.beehiiv.com>"
DAILY = "Daily Letter <daily@news.substack.com>"


def setup() -> tuple[FakeStore, FakeMail]:
    store = FakeStore()
    store.connect(OWNER, history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    store.approve(OWNER, "daily@news.substack.com", decided_at=NOW - timedelta(days=40))
    return store, FakeMail()


async def run(store: FakeStore, mail: FakeMail, *, out_of_time: bool = False) -> ReaderStats:
    return await sync_reader(
        store.accounts[OWNER], mail, store, make_settings(), now=lambda: NOW,
        out_of_time=lambda: out_of_time,
    )  # fmt: skip


def test_the_snippet_is_plain_text_cut_to_200() -> None:
    raw = make_raw("m1", sender=WEEKLY)
    raw["snippet"] = "Tom &amp; Jerry&#39;s   week\n" + "x" * 300
    snippet = parse_message(raw).snippet
    assert snippet.startswith("Tom & Jerry's week x")
    assert len(snippet) == 200


def test_a_message_without_a_snippet_has_an_empty_one() -> None:
    assert parse_message(make_raw("m1", sender=WEEKLY)).snippet == ""


async def test_a_waiting_sender_gets_a_preview_and_an_approved_one_does_not() -> None:
    store, mail = setup()
    weekly = make_raw("w1", sender=WEEKLY, subject="Week 1", when_ms=ms(1))
    weekly["snippet"] = "First line"
    mail.add(weekly)
    mail.add(make_raw("d1", sender=DAILY, subject="Daily", when_ms=ms(1)))
    await run(store, mail)
    sender = store.by_address(OWNER, "weekly@mail.beehiiv.com")
    assert store.previews == {sender.id: [("w1", "Week 1", "First line", NOW - timedelta(days=1))]}


async def test_existing_waiting_senders_are_filled_once_from_the_lookback() -> None:
    store, mail = setup()
    sender = store.wait(OWNER, "weekly@mail.beehiiv.com", first_seen=NOW - timedelta(days=3))
    for n in range(12):
        mail.add(make_raw(f"w{n}", sender=WEEKLY, subject=f"Week {n}", when_ms=ms(n + 1)))
    mail.add(make_raw("old", sender=WEEKLY, when_ms=ms(40)))
    mail.history = []  # nothing new arrives this run
    await run(store, mail)
    kept = [row[0] for row in store.previews[sender.id]]
    assert kept == ["w0", "w1", "w2", "w3", "w4"]
    assert store.filled == {sender.id: NOW}
    reads = [r for r in mail.requests if r.startswith("get:")]
    assert len(reads) == 10  # the newest 10 only
    mail.requests.clear()
    await run(store, mail)
    assert not any(r.startswith("list:from:") for r in mail.requests)


async def test_senders_first_seen_in_this_run_wait_for_the_next_run() -> None:
    store, mail = setup()
    mail.add(make_raw("w1", sender=WEEKLY, when_ms=ms(1)))
    await run(store, mail)
    assert store.filled == {}
    assert not any(r.startswith("list:from:") for r in mail.requests)


async def test_the_fill_skips_a_capped_or_late_run() -> None:
    store, mail = setup()
    store.wait(OWNER, "weekly@mail.beehiiv.com", first_seen=NOW - timedelta(days=3))
    mail.add(make_raw("w1", sender=WEEKLY, when_ms=ms(1)))
    mail.history = []
    await run(store, mail, out_of_time=True)
    assert store.filled == {} and store.previews == {}


async def test_a_pacing_stop_leaves_the_sender_unfilled() -> None:
    store, mail = setup()
    sender = store.wait(OWNER, "weekly@mail.beehiiv.com", first_seen=NOW - timedelta(days=3))
    mail.add(make_raw("w1", sender=WEEKLY, when_ms=ms(1)))
    mail.history = []
    original = mail.list_messages

    async def deadline(query: str) -> list[str]:
        if query.startswith("from:"):
            raise PacingDeadline("out of time")
        return await original(query)

    mail.list_messages = deadline  # type: ignore[method-assign]
    await run(store, mail)
    assert sender.id not in store.filled
    assert store.accounts[OWNER].last_sync_at == NOW


async def test_a_refused_message_leaves_the_sender_for_the_next_run() -> None:
    store, mail = setup()
    sender = store.wait(OWNER, "weekly@mail.beehiiv.com", first_seen=NOW - timedelta(days=3))
    mail.add(make_raw("w1", sender=WEEKLY, when_ms=ms(1)))
    mail.history = []
    mail.fail_on["get:w1"] = refused()
    stats = await run(store, mail)
    assert sender.id not in store.filled and stats.skipped_errors == 1


async def test_at_most_ten_senders_are_filled_per_run() -> None:
    store, mail = setup()
    for n in range(12):
        store.wait(
            OWNER, f"n{n}@letters.example.com", name=f"N{n}", first_seen=NOW - timedelta(days=2)
        )
    mail.history = []
    await run(store, mail)
    assert len(store.filled) == 10


async def test_the_fill_stops_when_time_runs_out_between_senders() -> None:
    store, mail = setup()
    store.wait(OWNER, "weekly@mail.beehiiv.com", first_seen=NOW - timedelta(days=3))
    await _fill_previews(
        store.accounts[OWNER], mail, store, make_settings(), ReaderStats(), NOW,
        lambda: True, None,
    )  # fmt: skip
    assert store.filled == {} and mail.requests == []
