from __future__ import annotations

import pytest
from news_reader_contracts.generated.feed_run_status_schema import FeedRunStatus
from news_reader_news_fetchers.errors import (
    FailureClass,
    FetchFailure,
    host_of,
    safe_message,
    safe_text,
)
from news_reader_news_fetchers.outcome import (
    BatchResult,
    FeedOutcome,
    FeedToFetch,
    OutcomeStatus,
)
from news_reader_worker_core import FetchTarget


def outcome(status: OutcomeStatus, cls: FailureClass | None = None, items: int = 0) -> FeedOutcome:
    from news_reader_contracts.generated.raw_item_schema import RawItem

    raw = [
        RawItem.model_validate(
            {
                "platform": "news",
                "external_id": f"https://a.test/{i}",
                "url": f"https://a.test/{i}",
                "title": "t",
            }
        )
        for i in range(items)
    ]
    return FeedOutcome(feed_id="f", status=status, items=raw, failure_class=cls)


def test_feed_run_status_mapping() -> None:
    assert outcome(OutcomeStatus.SUCCESS).feed_run_status() is FeedRunStatus.success
    assert outcome(OutcomeStatus.NOT_MODIFIED).feed_run_status() is FeedRunStatus.not_modified
    assert outcome(OutcomeStatus.SKIPPED).feed_run_status() is None
    assert (
        outcome(OutcomeStatus.FAILED, FailureClass.TIMEOUT).feed_run_status()
        is FeedRunStatus.timeout
    )
    for cls in FailureClass:
        if cls is not FailureClass.TIMEOUT:
            assert outcome(OutcomeStatus.FAILED, cls).feed_run_status() is FeedRunStatus.error


def test_safe_message_has_host_and_status_only() -> None:
    msg = safe_message(FailureClass.BLOCKED, "https://user:pw@news.test/feed?token=abc", 403)
    assert msg == "news.test blocked (HTTP 403)"
    assert "pw" not in msg and "abc" not in msg


def test_safe_message_detail_strips_urls_and_caps_length() -> None:
    msg = safe_message(
        FailureClass.PARSE_ERROR,
        "https://news.test/f",
        None,
        "see https://u:p@x.test/a?k=v " + "z" * 5000,
    )
    assert "u:p" not in msg and "k=v" not in msg and "x.test" in msg
    assert len(msg) <= 2000
    assert len(safe_text("a" * 5000)) == 2000


def test_host_of_bad_url() -> None:
    assert host_of("http://[bad") == "unknown host"
    assert host_of("nothing") == "unknown host"


def test_fetch_failure_carries_fields() -> None:
    err = FetchFailure(FailureClass.NOT_FOUND, "x not found", 404, "https://x.test/")
    assert (err.failure_class, err.http_status, err.final_url, str(err)) == (
        FailureClass.NOT_FOUND,
        404,
        "https://x.test/",
        "x not found",
    )


def test_feed_to_fetch_roundtrips_with_target() -> None:
    feed = FeedToFetch(id="1", url="https://a.test/f", kind="rss", etag="e", last_modified="m")
    target = feed.to_target()
    assert target == FetchTarget(
        id="1", url="https://a.test/f", kind="rss", etag="e", last_modified="m"
    )
    assert FeedToFetch.from_target(target) == feed


def test_batch_totals_and_summary() -> None:
    result = BatchResult(
        outcomes=[
            outcome(OutcomeStatus.SUCCESS, items=3),
            outcome(OutcomeStatus.NOT_MODIFIED),
            outcome(OutcomeStatus.FAILED, FailureClass.TIMEOUT),
            outcome(OutcomeStatus.FAILED, FailureClass.TIMEOUT),
            outcome(OutcomeStatus.FAILED, FailureClass.BLOCKED),
            outcome(OutcomeStatus.SKIPPED),
        ],
        elapsed_ms=5,
    )
    t = result.totals
    assert (t.fetched, t.not_modified, t.failed, t.skipped, t.items_seen) == (1, 1, 3, 1, 3)
    summary = result.run_summary(items_written=2)
    assert (summary.items_seen, summary.items_written) == (3, 2)
    assert summary.error_summary == "3 of 6 feeds failed (timeout 2, blocked 1); 1 skipped"


def test_clean_summary_has_no_error() -> None:
    result = BatchResult(outcomes=[outcome(OutcomeStatus.SUCCESS, items=1)], elapsed_ms=1)
    assert result.run_summary(1).error_summary is None


def test_skipped_only_summary() -> None:
    result = BatchResult(outcomes=[outcome(OutcomeStatus.SKIPPED)], elapsed_ms=1)
    assert result.run_summary(0).error_summary == "1 skipped"


def test_status_enum_values() -> None:
    assert {s.value for s in OutcomeStatus} == {"success", "not_modified", "failed", "skipped"}
    with pytest.raises(ValueError):
        OutcomeStatus("other")
