"""The daily handle check inside the pass (research R9, spec US3 scenario 7)."""

from datetime import timedelta

from bsky_fakes import NOW, World, account
from news_reader_news_bluesky.api import BlueskyError
from test_bsky_ingest import recent, run


async def test_checked_at_most_once_a_day() -> None:
    world = World(account("plain_card", "wapo", handle_checked_at=NOW - timedelta(hours=23)))
    await run(world)
    assert [c for c in world.bluesky.calls if c[0] == "resolve_handle"] == []

    for last in (None, NOW - timedelta(hours=25)):
        due = World(account("plain_card", "wapo", handle_checked_at=last))
        report = await run(due)
        assert ("resolve_handle", "washingtonpost.com") in due.bluesky.calls
        assert due.store.state["acc-wapo"]["handle_checked_at"] == NOW
        assert report.accounts[0].status == "ok"


async def test_a_handle_pointing_at_another_account_stops_the_reading() -> None:
    world = World(
        account("plain_card", "wapo"),
        account("short_bit_ly", "miami-herald", links_counted_at=NOW),
    )
    world.post(recent("plain_card", 5))
    world.bluesky.handles["washingtonpost.com"] = "did:plc:someoneelse"
    report = await run(world)
    changed = next(a for a in report.accounts if a.handle == "washingtonpost.com")
    assert changed.status == "handle_mismatch"
    assert [c for c in world.bluesky.calls if c[0] == "author_feed"] == [
        ("author_feed", (account("short_bit_ly", "x").did, NOW - timedelta(hours=24)))
    ]
    assert world.store.items == {}
    assert world.store.state["acc-wapo"]["handle_mismatch_since"] == NOW
    assert "consecutive_failures" not in world.store.state["acc-wapo"]  # not a read failure
    (error,) = world.store.errors
    assert error.error_type.endswith("HandleMismatch")
    assert error.message == "washingtonpost.com now resolves to a different account"
    row = next(r for r in world.store.account_runs if r["account_id"] == "acc-wapo")
    assert (row["status"], row["posts_seen"]) == ("handle_mismatch", 0)
    assert (
        "account washingtonpost.com (wapo): skipped: the handle now points at a different account"
        in report.render()
    )
    # it stays skipped, with no new error, until the catalogue is corrected
    again = await run(world)
    assert [a.handle for a in again.accounts] == ["miamiherald.com"]
    assert len(world.store.errors) == 1


async def test_a_check_that_cannot_be_made_changes_nothing() -> None:
    world = World(account("plain_card", "wapo"))
    world.post(recent("plain_card", 5))
    world.bluesky.fail("resolve_handle", BlueskyError("timed out"))
    report = await run(world)
    assert (report.accounts[0].status, report.accounts[0].items_created) == ("ok", 1)
    assert "handle_checked_at" not in world.store.state["acc-wapo"]  # tried again next pass
    assert world.store.errors == []

    unresolvable = World(account("plain_card", "wapo"))
    unresolvable.bluesky.handles["washingtonpost.com"] = None
    report = await run(unresolvable)
    assert report.accounts[0].status == "ok"  # reading goes by the permanent identifier
    assert "handle_mismatch_since" not in unresolvable.store.state["acc-wapo"]
    assert "handle_checked_at" not in unresolvable.store.state["acc-wapo"]
