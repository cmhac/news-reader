from __future__ import annotations

from news_reader_scheduler.report import FeedFailure, IngestReport, host_of


def test_summary_lines_follow_the_contract() -> None:
    report = IngestReport(
        feeds_claimed=3,
        feeds_ok=2,
        feeds_not_modified=0,
        feeds_failed=1,
        items_seen=61,
        items_new=40,
        skipped_items=0,
        queued_by_hook=28,
        queued_by_repair=1,
        failures=[FeedFailure("f1", "news.example.test", "500", "HTTP 500 from news.example.test")],
    )
    assert report.render().splitlines() == [
        "ingest: feeds claimed 3, ok 2, not modified 0, failed 1",
        "ingest: items seen 61, new 40, skipped 0",
        "ingest: enrichment queued 29 (hook 28, repair 1)",
        "ingest: stopped by budget: no",
        "failed feed news.example.test: 500: HTTP 500 from news.example.test",
    ]


def test_dry_run_wording_says_would() -> None:
    report = IngestReport(dry_run=True, items_new=5, queued_by_hook=3, stopped_by_budget=True)
    lines = report.render().splitlines()
    assert (
        lines[1]
        == "ingest (dry run, nothing written): items seen 0, would store up to 5, skipped 0"
    )
    assert (
        lines[2]
        == "ingest (dry run, nothing written): enrichment would queue up to 3 (hook 3, repair 0)"
    )
    assert lines[3] == "ingest (dry run, nothing written): stopped by budget: yes"


def test_aborted_pass_is_reported() -> None:
    report = IngestReport(aborted="StorageError: claim failed")
    assert report.render().splitlines()[-1] == "ingest aborted: StorageError: claim failed"


def test_host_of_keeps_only_the_host() -> None:
    assert host_of("https://News.Example.test:8443/a/b?token=1#x") == "news.example.test"
    assert host_of("not a url") == "unknown"
