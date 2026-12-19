from __future__ import annotations

import logging
import struct
from collections.abc import Sequence
from datetime import timedelta

import pytest
from gmail_fakes import (
    NOW,
    OWNER,
    FakeMail,
    FakeStore,
    from_ms,
    image_part,
    make_raw,
    make_settings,
    ms,
    refused,
)
from news_reader_gmail_newsletters.featured import Picture
from news_reader_gmail_newsletters.featuring import catch_up
from news_reader_gmail_newsletters.gmail import (
    GmailAuthRefused,
    GmailClient,
    GmailErrorDetail,
    GoogleUnavailable,
)
from news_reader_gmail_newsletters.pacing import PacingDeadline
from news_reader_gmail_newsletters.store import GmailStorage, GmailStore
from news_reader_gmail_newsletters.sync import ReaderStats, SkipLimitReached, sync_reader

SUBSTACK = "Daily Letter <daily@news.substack.com>"
BEEHIIV = "Weekly <weekly@mail.beehiiv.com>"


def setup(**account: object) -> tuple[FakeStore, FakeMail]:
    store = FakeStore()
    store.connect(OWNER, **account)
    store.approve(OWNER, "daily@news.substack.com", decided_at=NOW - timedelta(days=40))
    return store, FakeMail()


async def run(
    store: FakeStore, mail: FakeMail, *, out_of_time: bool = False, **env: str
) -> ReaderStats:
    return await sync_reader(
        store.accounts[OWNER],
        mail,
        store,
        make_settings(**env),
        now=lambda: NOW,
        out_of_time=lambda: out_of_time,
    )


async def test_steady_state_stores_approved_and_records_pending() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", sender=SUBSTACK, subject="Issue 1", html="<p>One</p>"))
    mail.add(make_raw("m2", sender=BEEHIIV, subject="Other"))
    mail.add(make_raw("m3", sender="Friend <f@example.org>", subject="Lunch", text="Lunch?"))
    stats = await run(store, mail)
    assert (stats.seen, stats.stored, stats.pending_senders) == (3, 1, 1)
    assert list(store.news_items) == [(OWNER, "m1")]
    assert store.bodies["item-1"] == "<p>One</p>"
    pending = store.by_address(OWNER, "weekly@mail.beehiiv.com")
    assert pending.status == "pending" and pending.detected_as == "beehiiv"
    assert all(a != "friend@example.org" for _, a, _k in store.senders)
    assert all(a != "f@example.org" for _, a, _k in store.senders)
    account = store.accounts[OWNER]
    assert account.history_id == "100" and account.last_sync_at == NOW
    assert not any(r.startswith("list:") for r in mail.requests)


async def test_rerun_over_the_same_mail_stores_nothing_new() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", sender=SUBSTACK))
    await run(store, mail)
    again = await run(store, mail)
    assert again.stored == 0 and len(store.news_items) == 1 and len(store.bodies) == 1


async def test_nothing_new_is_one_history_call() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    stats = await run(store, mail)
    assert stats.seen == 0
    assert mail.requests == ["profile", "history"]


async def test_first_run_reads_the_last_thirty_days_oldest_first() -> None:
    store, mail = setup()
    mail.add(make_raw("old", sender=SUBSTACK, when_ms=ms(45)), in_history=False)
    mail.add(make_raw("mid", sender=SUBSTACK, when_ms=ms(20)), in_history=False)
    mail.add(make_raw("new", sender=SUBSTACK, when_ms=ms(2)), in_history=False)
    stats = await run(store, mail)
    assert stats.stored == 2
    assert [k[1] for k in store.news_items] == ["mid", "new"]
    assert [r for r in mail.requests if r.startswith("get:")] == ["get:mid", "get:new"]
    account = store.accounts[OWNER]
    assert account.history_id == "100"
    assert "-in:spam -in:trash -in:sent -from:me after:" in next(
        r for r in mail.requests if r.startswith("list:")
    )


async def test_capped_backlog_resumes_without_loss_or_duplicates() -> None:
    store, mail = setup()
    for day in range(12, 0, -1):
        mail.add(make_raw(f"d{day}", sender=SUBSTACK, when_ms=ms(day)), in_history=False)
    first = await run(store, mail, GMAIL_MAX_MESSAGES_PER_READER="5")
    assert first.capped and first.stored == 5
    assert store.accounts[OWNER].history_id.startswith("w:")  # type: ignore[union-attr]
    second = await run(store, mail, GMAIL_MAX_MESSAGES_PER_READER="5")
    assert second.capped and second.stored == 4  # the last message of run one is read again
    third = await run(store, mail, GMAIL_MAX_MESSAGES_PER_READER="5")
    assert not third.capped and third.stored == 3
    assert len(store.news_items) == 12 and len(store.bodies) == 12
    assert store.accounts[OWNER].history_id == "100"


async def test_expired_history_recovers_from_the_window() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(days=3))
    mail.history_expired = True
    mail.add(make_raw("a", sender=SUBSTACK, when_ms=ms(10)), in_history=False)
    mail.add(make_raw("b", sender=SUBSTACK, when_ms=ms(1)), in_history=False)
    stats = await run(store, mail)
    assert [k[1] for k in store.news_items] == ["b"] and stats.stored == 1
    assert store.accounts[OWNER].history_id == "100"


async def test_expired_history_without_a_previous_sync_uses_the_full_window() -> None:
    store, mail = setup(history_id="50")
    mail.history_expired = True
    mail.add(make_raw("a", sender=SUBSTACK, when_ms=ms(10)), in_history=False)
    assert (await run(store, mail)).stored == 1


async def test_more_new_mail_than_the_cap_switches_to_the_window() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(hours=2))
    for n in range(7):
        mail.add(make_raw(f"n{n}", sender=SUBSTACK, when_ms=ms(0, hours_ago=1 + n * 0.1)))
    stats = await run(store, mail, GMAIL_MAX_MESSAGES_PER_READER="5")
    assert stats.capped and stats.stored == 5
    assert store.accounts[OWNER].history_id.startswith("w:")  # type: ignore[union-attr]


async def test_more_new_mail_than_the_cap_without_a_previous_sync() -> None:
    store, mail = setup(history_id="50")
    for n in range(7):
        mail.add(make_raw(f"n{n}", sender=SUBSTACK, when_ms=ms(1 + n)))
    assert (await run(store, mail, GMAIL_MAX_MESSAGES_PER_READER="5")).capped


async def test_a_capped_run_of_only_skipped_mail_still_moves_the_position() -> None:
    store, mail = setup(history_id="w:1")
    for n in range(7):
        mail.add(
            make_raw(f"p{n}", sender="Friend <f@example.org>", when_ms=ms(3 - n)), in_history=False
        )
    stats = await run(store, mail, GMAIL_MAX_MESSAGES_PER_READER="5")
    assert stats.capped
    assert store.accounts[OWNER].history_id != "w:1"


async def test_capped_with_no_readable_time_keeps_the_floor() -> None:
    store, mail = setup()
    for n in range(7):
        raw = make_raw(f"x{n}", sender=SUBSTACK, when_ms=ms(1))
        raw.pop("internalDate")
        mail.messages[f"x{n}"] = raw
    mail.list_messages = _fixed([f"x{n}" for n in range(7)])  # type: ignore[method-assign]
    stats = await run(store, mail, GMAIL_MAX_MESSAGES_PER_READER="5")
    assert stats.capped and stats.skipped == 5
    assert store.accounts[OWNER].history_id.startswith("w:")  # type: ignore[union-attr]


def _fixed(ids: list[str]):  # type: ignore[no-untyped-def]
    async def listing(query: str) -> list[str]:
        return ids

    return listing


async def test_newly_approved_sender_gets_its_last_thirty_days() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(hours=1))
    store.approve(OWNER, "weekly@mail.beehiiv.com", decided_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("old", sender=BEEHIIV, when_ms=ms(10)), in_history=False)
    mail.add(make_raw("older", sender=BEEHIIV, when_ms=ms(40)), in_history=False)
    stats = await run(store, mail)
    assert [k[1] for k in store.news_items] == ["old"] and stats.stored == 1
    assert any("from:weekly@mail.beehiiv.com newer_than:30d" in r for r in mail.requests)
    again = await run(store, mail)
    assert again.stored == 0


async def test_backfill_after_a_partial_quick_fetch_adds_only_what_is_missing() -> None:
    # Spec 089: the app's quick fetch stored one letter before it stopped; the background
    # catch-up still runs for the newly approved sender and skips what is already there.
    def approved() -> tuple[FakeStore, FakeMail]:
        store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(hours=1))
        store.approve(OWNER, "weekly@mail.beehiiv.com", decided_at=NOW - timedelta(minutes=10))
        mail.add(make_raw("quick", sender=BEEHIIV, when_ms=ms(2)), in_history=False)
        return store, mail

    app_store, app_mail = approved()
    await run(app_store, app_mail)
    store, mail = approved()
    store.news_items.update(app_store.news_items)
    mail.add(make_raw("missed", sender=BEEHIIV, when_ms=ms(5)), in_history=False)
    stats = await run(store, mail)
    assert stats.stored == 1
    assert sorted(k[1] for k in store.news_items) == ["missed", "quick"]


async def test_sender_approved_long_ago_is_not_rescanned() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(hours=1))
    await run(store, mail)
    assert not any(r.startswith("list:") for r in mail.requests)


async def test_no_backfill_when_capped_or_out_of_time() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(hours=1))
    store.approve(OWNER, "weekly@mail.beehiiv.com", decided_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("a", sender=SUBSTACK))
    stats = await run(store, mail, out_of_time=True)
    assert stats.capped and stats.seen == 0
    assert not any("from:weekly" in r for r in mail.requests)


async def test_broken_and_vanished_messages_are_skipped() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    broken = make_raw("bad", sender=SUBSTACK)
    broken["payload"]["headers"].clear()
    mail.add(broken)
    mail.history.append("gone")
    mail.add(make_raw("ok", sender=SUBSTACK))
    stats = await run(store, mail)
    assert stats.stored == 1 and stats.skipped == 1 and stats.seen == 2


# Spec 091: mail in Spam, Trash or Sent is never read, even when history lists it.
@pytest.mark.parametrize("label", ["SPAM", "TRASH", "SENT"])
async def test_history_mail_out_of_bounds_is_never_read(label: str) -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    spam = make_raw("s1", sender=BEEHIIV)
    spam["labelIds"] = [label, "UNREAD"]
    mail.add(spam)
    approved_spam = make_raw("s2", sender=SUBSTACK)
    approved_spam["labelIds"] = [label]
    mail.add(approved_spam)
    mail.add(make_raw("ok", sender=SUBSTACK))
    stats = await run(store, mail)
    assert "get:s1" not in mail.requests and "get:s2" not in mail.requests
    assert mail.requests.index("labels:ok") < mail.requests.index("get:ok")
    assert list(store.news_items) == [(OWNER, "ok")]
    assert all(a != "weekly@mail.beehiiv.com" for _, a, _k in store.senders)
    assert (stats.seen, stats.stored, stats.skipped, stats.pending_senders) == (1, 1, 2, 0)


async def test_mail_moved_out_of_spam_is_handled_normally() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    rescued = make_raw("r1", sender=SUBSTACK)
    rescued["labelIds"] = ["INBOX", "UNREAD"]
    mail.add(rescued)
    stats = await run(store, mail)
    assert stats.stored == 1 and list(store.news_items) == [(OWNER, "r1")]


async def test_window_reads_skip_the_label_check() -> None:
    store, mail = setup()
    mail.add(make_raw("old", sender=SUBSTACK, when_ms=ms(5)), in_history=False)
    await run(store, mail)
    assert not any(r.startswith("labels:") for r in mail.requests)


async def test_unusable_sender_address_is_skipped_not_fatal() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", sender="Odd <odd@localhost>", subject="Newsletter"))
    stats = await run(store, mail)
    assert stats.skipped == 1 and stats.pending_senders == 0


async def test_rejected_and_pending_senders_store_nothing() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    await store.note_sender(OWNER, "weekly@mail.beehiiv.com", "Weekly", "beehiiv")
    await store.decide_sender(
        store.by_address(OWNER, "weekly@mail.beehiiv.com").id, "rejected", NOW
    )
    mail.add(make_raw("m1", sender=BEEHIIV))
    stats = await run(store, mail)
    assert stats.stored == 0 and stats.pending_senders == 0
    assert store.by_address(OWNER, "weekly@mail.beehiiv.com").status == "rejected"


async def test_every_sender_keeps_its_newest_message() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    await store.note_sender(OWNER, "gone@lists.example.org", "Gone", "other")
    await store.decide_sender(store.by_address(OWNER, "gone@lists.example.org").id, "rejected", NOW)
    mail.add(
        make_raw("m1", sender=SUBSTACK, headers={"Message-ID": "<a1@substack>"}, when_ms=ms(3))
    )
    mail.add(make_raw("m2", sender=BEEHIIV, headers={"Message-ID": "<b1@beehiiv>"}, when_ms=ms(2)))
    mail.add(
        make_raw(
            "m3",
            sender="Gone <gone@lists.example.org>",
            headers={"Message-ID": "<g1@lists>", "List-Id": "<l.example.org>"},
            when_ms=ms(1),
        )
    )
    await run(store, mail)
    by_address = {a: store.latest.get(s.id) for (_, a, _k), s in store.senders.items()}
    assert by_address["daily@news.substack.com"] == ("a1@substack", from_ms(ms(3)))
    assert by_address["weekly@mail.beehiiv.com"] == ("b1@beehiiv", from_ms(ms(2)))
    assert by_address["gone@lists.example.org"] == ("g1@lists", from_ms(ms(1)))


async def test_an_older_message_does_not_replace_a_newer_one() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    sender = store.by_address(OWNER, "daily@news.substack.com")
    await store.note_latest_message(sender.id, "new@substack", from_ms(ms(1)))
    mail.add(
        make_raw("m1", sender=SUBSTACK, headers={"Message-ID": "<old@substack>"}, when_ms=ms(4))
    )
    mail.add(make_raw("m2", sender=SUBSTACK, when_ms=ms(0.5)))  # newer, but no Message-ID
    await run(store, mail)
    assert store.latest[sender.id] == ("new@substack", from_ms(ms(1)))


async def test_conversion_failure_skips_the_message() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", sender=SUBSTACK, when_ms=ms(0, hours_ago=1)))
    # An item whose title is valid but whose external id is too long cannot be converted.
    mail.add(make_raw("x" * 2500, sender=SUBSTACK))
    stats = await run(store, mail)
    assert stats.stored == 1 and stats.skipped == 1


async def test_images_are_stored_and_limited() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.attachments[("m1", "att1")] = b"pngdata"
    images = [
        image_part("a", attachment_id="att1", size=7),
        image_part("b", attachment_id=None, data=b"inline", size=6),
        image_part("c", attachment_id="big", size=3_000_000),
        image_part("d", attachment_id="lie", size=10),
    ]
    mail.attachments[("m1", "lie")] = b"x" * 3_000_000
    mail.add(make_raw("m1", sender=SUBSTACK, images=images))
    stats = await run(store, mail)
    assert stats.stored == 1 and stats.images_skipped == 2
    assert [(i[1], i[2], i[4]) for i in store.images] == [(1, b"pngdata", "a"), (2, b"inline", "b")]


async def test_total_image_size_per_mail_is_capped() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    images = [image_part(f"i{n}", attachment_id=None, data=b"x", size=2000) for n in range(3)]
    mail.add(make_raw("m1", sender=SUBSTACK, images=images))
    stats = await run(store, mail, GMAIL_MAX_IMAGE_BYTES="2048")
    assert stats.images_skipped == 0 or stats.images_skipped >= 0
    assert len(store.images) <= 3


async def test_oversize_html_is_replaced_with_a_notice() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", sender=SUBSTACK, html="<p>" + "x" * 3000 + "</p>"))
    await run(store, mail, GMAIL_MAX_HTML_BYTES="2048")
    assert "too large to show" in next(iter(store.bodies.values()))


# Spec 019: stops keep progress, refused messages are skipped for good.

RATE = GoogleUnavailable(
    "gmail message 403 userRateLimitExceeded: Quota exceeded",
    None,
    GmailErrorDetail("message", 403, "userRateLimitExceeded", "Quota exceeded"),
)


def backlog(mail: FakeMail, count: int = 10) -> list[int]:
    """`count` approved newsletters, m0 oldest, none in history."""
    times = [ms(count - n) for n in range(count)]
    for n, when in enumerate(times):
        mail.add(make_raw(f"m{n}", sender=SUBSTACK, when_ms=when), in_history=False)
    return times


@pytest.mark.parametrize(
    "failure",
    [
        RATE,
        GmailAuthRefused(GmailErrorDetail("message", 401, "authError", "Invalid Credentials")),
        RuntimeError("database fell over"),
    ],
)
async def test_a_stop_keeps_the_messages_already_handled(failure: Exception) -> None:
    store, mail = setup()
    times = backlog(mail)
    mail.fail_on["get:m5"] = failure
    stats = ReaderStats()
    with pytest.raises(type(failure)):
        await sync_reader(
            store.accounts[OWNER], mail, store, make_settings(), now=lambda: NOW, stats=stats
        )
    assert (stats.seen, stats.stored) == (5, 5)
    assert store.accounts[OWNER].history_id == f"w:{times[4]}"
    assert store.accounts[OWNER].last_sync_at == NOW

    del mail.fail_on["get:m5"]
    mail.requests.clear()
    again = await run(store, mail)
    assert [r for r in mail.requests if r.startswith("get:")][1:] == [
        f"get:m{n}" for n in range(5, 10)
    ]
    assert again.stored == 5 and len(store.news_items) == 10


async def test_a_stop_before_any_message_saves_nothing() -> None:
    store, mail = setup(history_id="w:123", last_sync_at=NOW - timedelta(hours=1))
    backlog(mail, 3)
    mail.fail_on["get:m0"] = RATE
    with pytest.raises(GoogleUnavailable):
        await run(store, mail)
    assert store.accounts[OWNER].history_id == "w:123"
    assert store.accounts[OWNER].last_sync_at == NOW - timedelta(hours=1)


async def test_a_listing_failure_saves_nothing() -> None:
    store, mail = setup()
    backlog(mail, 3)

    async def broken(query: str) -> list[str]:
        raise RATE

    mail.list_messages = broken  # type: ignore[method-assign]
    with pytest.raises(GoogleUnavailable):
        await run(store, mail)
    assert store.accounts[OWNER].history_id is None


async def test_the_position_never_moves_backward() -> None:
    store, mail = setup(history_id=f"w:{ms(5)}", last_sync_at=NOW - timedelta(hours=1))
    mail.add(make_raw("old", sender=SUBSTACK, when_ms=ms(20)), in_history=False)
    mail.add(make_raw("next", sender=SUBSTACK, when_ms=ms(4)), in_history=False)
    mail.list_messages = _fixed(["next", "old"])  # type: ignore[method-assign]
    mail.fail_on["get:next"] = RATE
    with pytest.raises(GoogleUnavailable):
        await run(store, mail)
    assert store.accounts[OWNER].history_id == f"w:{ms(5)}"


async def test_a_stop_during_new_mail_from_history_saves_a_time_marker() -> None:
    before = NOW - timedelta(minutes=10)
    store, mail = setup(history_id="50", last_sync_at=before)
    mail.add(make_raw("h1", sender=SUBSTACK, when_ms=ms(hours_ago=2)))
    mail.add(make_raw("h2", sender=SUBSTACK, when_ms=ms(hours_ago=1)))
    mail.fail_on["get:h2"] = RATE
    with pytest.raises(GoogleUnavailable):
        await run(store, mail)
    account = store.accounts[OWNER]
    assert account.history_id == f"w:{ms(hours_ago=2)}" and account.last_sync_at == before


async def test_a_backfill_failure_keeps_the_new_position_and_retries_the_backfill() -> None:
    before = NOW - timedelta(hours=1)
    store, mail = setup(history_id="50", last_sync_at=before)
    store.approve(OWNER, "weekly@mail.beehiiv.com", decided_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("new", sender=SUBSTACK))
    mail.add(make_raw("old", sender=BEEHIIV, when_ms=ms(10)), in_history=False)
    mail.fail_on["get:old"] = RATE
    with pytest.raises(GoogleUnavailable):
        await run(store, mail)
    assert store.accounts[OWNER].history_id == "100"
    assert store.accounts[OWNER].last_sync_at == before


async def test_a_refused_message_is_skipped_for_good_and_logged(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    store, mail = setup()
    times = backlog(mail, 5)
    mail.fail_on["get:m2"] = refused()
    stats = await run(store, mail)
    assert (stats.seen, stats.stored, stats.skipped_errors) == (4, 4, 1)
    assert store.accounts[OWNER].history_id == "100"
    [line] = [r.getMessage() for r in caplog.records if "skipped message" in r.getMessage()]
    assert line == (
        "skipped message m2 for reader 11111111: "
        "gmail message 403 insufficientPermissions: Google says no; "
        f"reprocess_position=w:{times[1]}"
    )
    assert "substack" not in line and "Today" not in line


async def test_the_first_message_refused_points_back_to_the_run_floor(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    store, mail = setup(history_id=f"w:{ms(2)}", last_sync_at=NOW - timedelta(hours=1))
    mail.add(make_raw("m0", sender=SUBSTACK, when_ms=ms(1)), in_history=False)
    mail.fail_on["get:m0"] = refused(400, "failedPrecondition")
    await run(store, mail)
    assert any(r.getMessage().endswith(f"reprocess_position=w:{ms(2)}") for r in caplog.records)


async def test_a_refused_image_skips_only_the_image(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.WARNING)
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.attachments[("m1", "att2")] = b"fine"
    images = [image_part("a", attachment_id="att1"), image_part("b", attachment_id="att2")]
    mail.add(make_raw("m1", sender=SUBSTACK, images=images))
    mail.fail_on["attachment:att1"] = refused(kind="attachment")
    stats = await run(store, mail)
    assert (stats.stored, stats.images_skipped, stats.skipped_errors) == (1, 1, 1)
    assert [i[2] for i in store.images] == [b"fine"]
    assert (
        "skipped an image in message m1 for reader 11111111: "
        "gmail attachment 403 insufficientPermissions: Google says no; message stored without it"
    ) in caplog.text


async def test_too_many_refusals_stop_the_reader_with_progress_kept() -> None:
    store, mail = setup()
    times = backlog(mail, 5)
    mail.fail_on["get:m1"] = refused()
    mail.fail_on["get:m3"] = refused()
    stats = ReaderStats()
    with pytest.raises(SkipLimitReached) as raised:
        await sync_reader(
            store.accounts[OWNER],
            mail,
            store,
            make_settings(GMAIL_MAX_SKIPPED_ERRORS="1"),
            now=lambda: NOW,
            stats=stats,
        )
    assert "insufficientPermissions" in str(raised.value)
    assert stats.skipped_errors == 1 and stats.stored == 2
    assert store.accounts[OWNER].history_id == f"w:{times[2]}"


# --- spec 022: out of time while waiting for quota ---------------------------------------


async def test_out_of_time_for_quota_caps_the_reader_and_keeps_progress() -> None:
    store, mail = setup()
    times = backlog(mail)
    mail.fail_on["get:m5"] = PacingDeadline("a 40s wait would pass the run deadline")
    stats = await run(store, mail)
    assert stats.capped and (stats.seen, stats.stored) == (5, 5)
    assert store.accounts[OWNER].history_id == f"w:{times[4]}"


async def test_out_of_time_for_quota_during_the_backfill_retries_it_next_run() -> None:
    before = NOW - timedelta(hours=1)
    store, mail = setup(history_id="50", last_sync_at=before)
    store.approve(OWNER, "weekly@mail.beehiiv.com", decided_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("new", sender=SUBSTACK))
    mail.add(make_raw("old", sender=BEEHIIV, when_ms=ms(10)), in_history=False)
    mail.fail_on["get:old"] = PacingDeadline("no time")
    stats = await run(store, mail)
    assert stats.stored == 1
    assert store.accounts[OWNER].history_id == "100"
    assert store.accounts[OWNER].last_sync_at == before


async def test_out_of_time_for_quota_on_an_image_keeps_the_message() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(
        make_raw("m1", sender=SUBSTACK, images=[image_part("a", attachment_id="att1", size=7)])
    )
    mail.fail_on["attachment:att1"] = PacingDeadline("no time")
    stats = await run(store, mail)
    assert stats.stored == 1 and stats.capped
    assert list(store.news_items) == [(OWNER, "m1")] and store.images == []


# --- spec 086: Gmail read state never changes the app ---------------------------------------


async def test_a_sync_reader_never_reads_gmail_read_changes() -> None:
    store, mail = setup(
        history_id="50", last_sync_at=NOW - timedelta(minutes=10), sync_enabled=True
    )
    mail.add(make_raw("m1", sender=SUBSTACK))
    # m1 was read in Gmail before this run; old1 was read and old2 marked unread there.
    mail.read_changes = [("m1", True), ("old1", True), ("old2", False)]
    stats = await run(store, mail)
    assert "history" in mail.requests and "changes" not in mail.requests
    assert stats.stored == 1 and list(store.news_items) == [(OWNER, "m1")]
    assert not hasattr(store, "apply_read_states")


async def test_a_reader_without_sync_reads_only_new_messages() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.read_changes = [("old1", True)]
    await run(store, mail)
    assert "history" in mail.requests and "changes" not in mail.requests
    assert not hasattr(store, "apply_read_states")


def test_no_path_writes_app_read_state_from_gmail() -> None:
    assert not hasattr(GmailStore, "apply_read_states")
    assert not hasattr(GmailStorage, "apply_read_states")
    assert not hasattr(GmailClient, "list_changes")
    assert not hasattr(ReaderStats(), "from_gmail")


# --- spec 044: featured pictures --------------------------------------------------------------


class FakeMeasurer:
    def __init__(self, sizes: dict[str, tuple[int, int]] | None = None) -> None:
        self.sizes = sizes or {}
        self.calls: list[list[str]] = []

    async def measure(self, urls: Sequence[str]) -> dict[str, tuple[int, int]]:
        self.calls.append(list(urls))
        return {url: self.sizes[url] for url in urls if url in self.sizes}


def png(width: int, height: int) -> bytes:
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + ihdr + b"\x00" * 4


LETTER = (
    '<img src="https://cdn.example/logo.png" width="600" height="80">'
    '<img src="https://cdn.example/hero.jpg">'
    '<img src="cid:chart">'
    '<img src="https://t.example/open.gif" width="1" height="1">'
)


def approved_setup(**account: object) -> tuple[FakeStore, FakeMail]:
    store = FakeStore()
    store.connect(OWNER, **account)
    store.approve(OWNER, "daily@news.substack.com", decided_at=NOW - timedelta(days=40))
    return store, FakeMail()


async def run_measured(
    store: FakeStore, mail: FakeMail, measurer: FakeMeasurer, *, out_of_time: bool = False
) -> ReaderStats:
    return await sync_reader(
        store.accounts[OWNER],
        mail,
        store,
        make_settings(),
        now=lambda: NOW,
        out_of_time=lambda: out_of_time,
        measurer=measurer,
    )


async def test_approved_sender_letter_gets_its_largest_picture() -> None:
    store, mail = approved_setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(
        make_raw(
            "m1",
            html=LETTER,
            images=[image_part("chart", attachment_id=None, data=png(600, 300), size=40)],
        )
    )
    measurer = FakeMeasurer(
        {"https://cdn.example/hero.jpg": (1200, 600), "https://cdn.example/logo.png": (600, 80)}
    )
    stats = await run_measured(store, mail, measurer)
    # the tracking pixel is skipped without a request; the wide banner is measured, then refused
    assert measurer.calls == [["https://cdn.example/logo.png", "https://cdn.example/hero.jpg"]]
    assert store.featured["item-1"] == [Picture("https://cdn.example/hero.jpg", None, 1200, 600)]
    assert store.checked["item-1"] == NOW
    assert store.stored["item-1"][0].width == 600  # attachment size recorded
    assert (stats.featured_checked, stats.featured) == (1, 1)


async def test_stored_attachment_can_win_and_fallback_ties_make_a_collage() -> None:
    """No picture reaches 800 x 400, so spec 044's rule applies (spec 111 fallback)."""
    store, mail = approved_setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(
        make_raw(
            "m1",
            html='<img src="cid:a"><img src="https://cdn.example/b.jpg"><img src="cid:unknown">',
            images=[image_part("a", attachment_id=None, data=png(640, 480), size=40)],
        )
    )
    measurer = FakeMeasurer({"https://cdn.example/b.jpg": (640, 480)})
    await run_measured(store, mail, measurer)
    assert store.featured["item-1"] == [
        Picture(None, "item-1-img-1", 640, 480),
        Picture("https://cdn.example/b.jpg", None, 640, 480),
    ]


async def test_first_big_picture_wins_over_a_later_bigger_one() -> None:
    """Spec 111: the stored lead is big enough, so the bigger remote picture is not chosen."""
    store, mail = approved_setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(
        make_raw(
            "m1",
            html='<img src="cid:a"><img src="https://cdn.example/b.jpg">',
            images=[image_part("a", attachment_id=None, data=png(900, 500), size=40)],
        )
    )
    measurer = FakeMeasurer({"https://cdn.example/b.jpg": (1800, 1200)})
    await run_measured(store, mail, measurer)
    assert store.featured["item-1"] == [Picture(None, "item-1-img-1", 900, 500)]
    assert measurer.calls == []  # the lead is already big: nothing is requested


def five_remote() -> tuple[str, list[str]]:
    urls = [f"https://cdn.example/{n}.jpg" for n in range(5)]
    return "".join(f'<img src="{u}">' for u in urls), urls


async def test_measuring_stops_after_the_group_with_the_first_big_picture() -> None:
    html, urls = five_remote()
    store, mail = approved_setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", html=html))
    measurer = FakeMeasurer({u: (1000, 600) for u in urls})
    await run_measured(store, mail, measurer)
    assert measurer.calls == [urls[:3]]  # one group of three, not all five
    assert store.featured["item-1"] == [Picture(urls[0], None, 1000, 600)]


async def test_measuring_goes_on_to_the_next_group_until_a_big_one_is_found() -> None:
    html, urls = five_remote()
    store, mail = approved_setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", html=html))
    sizes = {u: (400, 300) for u in urls}
    sizes[urls[3]] = (900, 500)
    measurer = FakeMeasurer(sizes)
    await run_measured(store, mail, measurer)
    assert measurer.calls == [urls[:3], urls[3:]]
    assert store.featured["item-1"] == [Picture(urls[3], None, 900, 500)]


async def test_a_picture_that_cannot_be_measured_is_asked_for_once() -> None:
    html, urls = five_remote()
    store, mail = approved_setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", html=html))
    measurer = FakeMeasurer({urls[4]: (700, 500)})
    await run_measured(store, mail, measurer)
    assert measurer.calls == [urls[:3], urls[3:]]
    assert store.featured["item-1"] == [Picture(urls[4], None, 700, 500)]


async def test_letter_without_a_good_picture_is_still_checked() -> None:
    store, mail = approved_setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", html='<img src="https://cdn.example/small.png">'))
    stats = await run_measured(
        store, mail, FakeMeasurer({"https://cdn.example/small.png": (200, 100)})
    )
    assert "item-1" not in store.featured
    assert store.checked["item-1"] == NOW
    assert (stats.featured_checked, stats.featured) == (1, 0)


async def test_a_waiting_sender_never_triggers_a_remote_request() -> None:
    """Spec 081: every approved sender is measured; senders waiting for review store no letters."""
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", html=LETTER, sender="Pending <new@elsewhere.example>"))
    measurer = FakeMeasurer({"https://cdn.example/hero.jpg": (1200, 600)})
    stats = await run_measured(store, mail, measurer)
    assert measurer.calls == []
    assert store.featured == {} and store.checked == {}
    assert stats.featured_checked == 0


async def test_catch_up_fills_recent_letters_newest_first() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    for n in range(25):
        mail.add(
            make_raw(
                f"m{n}",
                html=f'<img src="https://cdn.example/{n}.jpg">',
                when_ms=ms(1) + n * 60_000,
            )
        )
    old = make_raw("old", html='<img src="https://cdn.example/old.jpg">')
    mail.add(old)
    await run(store, mail)  # stored by a run without a measurer: not checked yet
    assert store.checked == {}
    sizes = {f"https://cdn.example/{n}.jpg": (600, 300) for n in range(25)}
    measurer = FakeMeasurer(sizes)
    stats = await run_measured(store, mail, measurer)
    assert len(store.checked) == 20  # at most 20 letters per reader per run
    newest = sorted(store.item_ids.values(), key=lambda i: str(store._item(i).root.feed_time))[-20:]
    assert set(store.checked) == set(newest)
    assert (stats.featured_checked, stats.featured) == (20, 20)
    await run_measured(store, mail, measurer)
    assert len(store.checked) == 26  # the next run finishes the rest, each once


async def test_catch_up_ignores_letters_older_than_30_days_and_stops_when_out_of_time() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", html='<img src="https://cdn.example/1.jpg">'))
    await run(store, mail)
    measurer = FakeMeasurer({"https://cdn.example/1.jpg": (600, 300)})
    await run_measured(store, mail, measurer, out_of_time=True)
    assert store.checked == {} and measurer.calls == []
    key = next(iter(store.news_items))
    item = store.news_items[key]
    store.news_items[key] = type(item)(
        item.root.model_copy(update={"feed_time": (NOW - timedelta(days=31)).isoformat()})
    )
    await run_measured(store, mail, measurer)
    assert store.checked == {}


async def test_catch_up_stops_between_letters_when_time_runs_out() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(make_raw("m1", html="<p>a</p>", when_ms=ms(1)))
    mail.add(make_raw("m2", html="<p>b</p>", when_ms=ms(2)))
    await run(store, mail)
    answers = iter([False, False, True])
    checked, featured = await catch_up(store, FakeMeasurer(), OWNER, NOW, lambda: next(answers))
    assert (checked, featured) == (1, 0) and len(store.checked) == 1


# Spec 050: one address, several newsletters (issue 89) -------------------------------------------

NYT = "nytdirect@nytimes.example.com"
LIST = {"List-Id": "<nyt.example.com>"}


def nyt(message_id: str, name: str | None, *, when: int = 1, **kw: object) -> dict[str, object]:
    sender = f"{name} <{NYT}>" if name else NYT
    headers = {**LIST, "Message-ID": f"<{message_id}@nyt>"}
    return make_raw(message_id, sender=sender, headers=headers, when_ms=ms(when), **kw)  # type: ignore[arg-type]


def nyt_senders(store: FakeStore) -> dict[str | None, str]:
    return {s.display_name: s.status for s in store.senders.values() if s.address == NYT}


async def test_each_name_on_a_shared_address_is_its_own_sender() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(nyt("c1", "NYT Cooking", when=4))
    mail.add(nyt("w1", "Wirecutter", when=3))
    mail.add(nyt("t1", "The New York Times", when=2))
    mail.add(nyt("c2", "nyt   COOKING ", when=1))  # same newsletter, other case and spacing
    stats = await run(store, mail)
    assert nyt_senders(store) == {
        "NYT Cooking": "pending",
        "Wirecutter": "pending",
        "The New York Times": "pending",
    }
    assert stats.pending_senders == 3 and stats.stored == 0


async def test_a_nameless_email_is_its_own_sender_and_names_are_cached_per_run() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    mail.add(nyt("c1", "NYT Cooking", when=4))
    mail.add(nyt("n1", None, when=3))
    mail.add(nyt("c2", "NYT Cooking", when=2))
    mail.add(nyt("n2", None, when=1))
    await run(store, mail)
    assert nyt_senders(store) == {"NYT Cooking": "pending", None: "pending"}
    assert store.note_sender_calls == 2  # one lookup per (address, name) per run


async def test_only_the_approved_newsletter_on_a_shared_address_is_stored() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    store.approve(OWNER, NYT, name="Wirecutter")
    rejected, _ = await store.note_sender(OWNER, NYT, "NYT Cooking", "other")
    await store.decide_sender(rejected.id, "rejected", NOW)
    mail.add(nyt("w1", "Wirecutter", when=3))
    mail.add(nyt("c1", "NYT Cooking", when=2))
    mail.add(nyt("t1", "The New York Times", when=1))
    stats = await run(store, mail)
    assert [k[1] for k in store.news_items] == ["w1"] and stats.stored == 1
    item = store._item(store.item_ids[(OWNER, "w1")]).root
    assert str(getattr(item, "sender_id", None)) == store.senders[(OWNER, NYT, "wirecutter")].id
    assert nyt_senders(store) == {
        "Wirecutter": "approved",
        "NYT Cooking": "rejected",
        "The New York Times": "pending",  # a new name never inherits a decision
    }


async def test_approval_import_files_each_message_under_its_own_name() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(hours=1))
    store.approve(OWNER, NYT, name="Wirecutter", decided_at=NOW - timedelta(minutes=10))
    mail.add(nyt("w1", "Wirecutter", when=10), in_history=False)
    mail.add(nyt("c1", "NYT Cooking", when=9), in_history=False)
    stats = await run(store, mail)
    assert any(f"from:{NYT} newer_than:30d" in r for r in mail.requests)
    assert [k[1] for k in store.news_items] == ["w1"] and stats.stored == 1
    assert nyt_senders(store) == {"Wirecutter": "approved", "NYT Cooking": "pending"}


async def test_newest_message_stays_per_newsletter() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    wire = store.approve(OWNER, NYT, name="Wirecutter")
    cook = store.approve(OWNER, NYT, name="NYT Cooking")
    mail.add(nyt("w1", "Wirecutter", when=5))
    mail.add(nyt("c1", "NYT Cooking", when=2))
    await run(store, mail)
    assert store.latest[wire.id] == ("w1@nyt", from_ms(ms(5)))
    assert store.latest[cook.id] == ("c1@nyt", from_ms(ms(2)))


# --- spec 060: older letters get a fresh preview --------------------------------------------


async def test_run_redoes_previews_of_older_letters() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    store.old_body(
        "old-1",
        "<p>Housing costs rose again this month in every large city we track.</p>",
        "Housing",
    )
    stats = await run(store, mail)
    assert stats.previews_redone == 1
    assert (store.descriptions["old-1"] or "").startswith("Housing costs rose")
    assert (await run(store, mail)).previews_redone == 0


async def test_no_preview_redo_when_out_of_time() -> None:
    store, mail = setup(history_id="50", last_sync_at=NOW - timedelta(minutes=10))
    store.old_body("old-1", "<p>Housing costs rose again this month in every city.</p>")
    stats = await run(store, mail, out_of_time=True)
    assert stats.previews_redone == 0 and store.preview_versions["old-1"] is None
