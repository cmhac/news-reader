"""The preview backfill (spec 060, US2)."""

from __future__ import annotations

import logging

import pytest
from gmail_fakes import OWNER, FakeStore
from news_reader_gmail_newsletters.build import too_large_html
from news_reader_gmail_newsletters.preview import PREVIEW_RULES_VERSION
from news_reader_gmail_newsletters.previewing import PREVIEW_BATCH, catch_up_previews

HIDDEN = '<div style="display:none">The week in transit, explained in five charts.</div>'
BODY = "<p>Housing costs rose again this month in every large city we track closely.</p>"


def never() -> bool:
    return False


async def test_redoes_old_previews_from_the_stored_body() -> None:
    store = FakeStore()
    store.old_body("i1", HIDDEN + BODY, "Transit weekly")
    store.old_body("i2", BODY, "Housing")
    assert await catch_up_previews(store, OWNER, never) == 2
    assert store.descriptions == {
        "i1": "The week in transit, explained in five charts.",
        "i2": "Housing costs rose again this month in every large city we track closely.",
    }
    assert store.preview_versions == {"i1": PREVIEW_RULES_VERSION, "i2": PREVIEW_RULES_VERSION}
    # Marked bodies are not picked again.
    assert await catch_up_previews(store, OWNER, never) == 0


async def test_subject_repeat_is_skipped_and_nothing_left_means_none() -> None:
    store = FakeStore()
    store.old_body("i1", '<div style="display:none">Transit weekly</div>', "Transit weekly")
    assert await catch_up_previews(store, OWNER, never) == 1
    assert store.descriptions == {"i1": None}


async def test_too_large_body_keeps_its_description_but_is_marked() -> None:
    store = FakeStore()
    store.old_body("i1", too_large_html("m1"), "Big")
    assert await catch_up_previews(store, OWNER, never) == 1
    assert store.descriptions == {}
    assert store.preview_versions["i1"] == PREVIEW_RULES_VERSION


async def test_only_this_readers_bodies_in_batches() -> None:
    store = FakeStore()
    for n in range(PREVIEW_BATCH + 3):
        store.old_body(f"i{n}", BODY)
    store.old_body("other", BODY, owner_id="someone-else")
    assert await catch_up_previews(store, OWNER, never) == PREVIEW_BATCH
    assert await catch_up_previews(store, OWNER, never) == 3
    assert "other" not in store.descriptions


async def test_new_bodies_are_already_current() -> None:
    store = FakeStore()
    await store.insert_body("i1", OWNER, BODY)
    store.item_ids[(OWNER, "ext-i1")] = "i1"
    assert await catch_up_previews(store, OWNER, never) == 0


async def test_out_of_time_stops_before_and_between_bodies() -> None:
    store = FakeStore()
    store.old_body("i1", BODY)
    store.old_body("i2", BODY)
    assert await catch_up_previews(store, OWNER, lambda: True) == 0
    calls = iter([False, False, True])
    assert await catch_up_previews(store, OWNER, lambda: next(calls)) == 1


async def test_failures_are_logged_and_skipped(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.WARNING)
    store = FakeStore()
    store.old_body("i1", BODY)
    store.old_body("i2", BODY)
    store.fail_on.add("save_preview:i1")
    assert await catch_up_previews(store, OWNER, never) == 1
    assert "i1" not in store.descriptions and "i2" in store.descriptions
    store.fail_on.add("preview_backlog")
    assert await catch_up_previews(store, OWNER, never) == 0
    assert "preview backlog not read" in caplog.text and "preview of i1 not saved" in caplog.text


async def test_a_raised_rules_version_runs_the_backfill_again(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = FakeStore()
    store.old_body("i1", BODY)
    assert await catch_up_previews(store, OWNER, never) == 1
    assert await catch_up_previews(store, OWNER, never) == 0
    monkeypatch.setattr("news_reader_gmail_newsletters.previewing.PREVIEW_RULES_VERSION", 2)
    assert await catch_up_previews(store, OWNER, never) == 1
    assert store.preview_versions["i1"] == 2
