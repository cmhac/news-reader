from __future__ import annotations

from collections.abc import Mapping
from pathlib import Path

import httpx
import pytest
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_scheduler import cli
from news_reader_worker_core import FetchResult, WorkerSettings
from news_reader_worker_core.testing import FakeFetcher, FakeStorage
from scheduler_helpers import ENV, FEED_A, ITEM_1, SRC_A, Server


def item() -> RawItem:
    return RawItem.model_validate(
        {
            "platform": "news",
            "external_id": "https://n.example.test/a",
            "url": "https://n.example.test/a",
            "title": "T",
        }
    )


class Setup:
    def __init__(self) -> None:
        self.storage = FakeStorage()
        self.storage.add_feed(FEED_A, "https://a.example.test/f", source_id=SRC_A)
        self.fetcher = FakeFetcher(default=FetchResult(items=[item()], http_status=200))
        self.server = Server()
        self.server.handlers[("GET", "/items")] = lambda r: httpx.Response(
            200,
            json=[{"id": ITEM_1, "external_id": "https://n.example.test/a"}]
            if "external_id" in r.url.params
            else [],
        )
        self.server.reply("POST", "/enrichment_queue", [{"id": "q"}])
        self.enriched: list[Mapping[str, str]] = []

    def run(self, *argv: str, env: Mapping[str, str] = ENV, enrich_code: int = 0) -> int:
        def enrich(e: Mapping[str, str]) -> int:
            self.enriched.append(e)
            return enrich_code

        return cli.main(
            list(argv),
            env,
            storage_factory=lambda _s: self.storage,
            fetcher_factory=lambda _s: self.fetcher,
            transport=self.server.transport(),
            enrich=enrich,
        )


def test_ingest_prints_the_summary_and_exits_zero(capsys: pytest.CaptureFixture[str]) -> None:
    s = Setup()
    assert s.run("ingest") == 0
    out = capsys.readouterr().out
    assert "ingest: feeds claimed 1, ok 1, not modified 0, failed 0" in out
    assert "enrichment queued 1 (hook 1, repair 0)" in out
    assert s.enriched == []


def test_enrich_hands_over_to_the_enrichment_worker() -> None:
    s = Setup()
    assert s.run("enrich", enrich_code=1) == 1
    assert s.enriched == [ENV]


def test_once_runs_ingest_then_enrich_and_keeps_the_worse_exit_code() -> None:
    s = Setup()
    assert s.run("once", enrich_code=1) == 1
    assert len(s.enriched) == 1
    assert s.storage.items


def test_once_in_a_dry_run_skips_enrichment(capsys: pytest.CaptureFixture[str]) -> None:
    s = Setup()
    s.server.reply("GET", "/feeds", [])
    assert s.run("once", "--dry-run") == 0
    assert s.enriched == []
    assert "enrich: skipped in a dry run" in capsys.readouterr().out


def test_an_aborted_pass_exits_one(capsys: pytest.CaptureFixture[str]) -> None:
    s = Setup()
    s.storage.fail_on.add("claim")
    assert s.run("ingest") == 1
    assert "ingest aborted" in capsys.readouterr().out


def test_missing_variables_exit_two_naming_names_only(capsys: pytest.CaptureFixture[str]) -> None:
    s = Setup()
    assert s.run("ingest", env={"SUPABASE_URL": "https://x.test"}) == 2
    err = capsys.readouterr().err
    assert "POLLER_CONTACT" in err and "SUPABASE_SECRET_KEY" in err and "https://x.test" not in err


def test_force_without_a_selection_exits_two(capsys: pytest.CaptureFixture[str]) -> None:
    assert Setup().run("ingest", "--force") == 2
    assert "--force" in capsys.readouterr().err


def test_an_unknown_source_exits_two_naming_it(capsys: pytest.CaptureFixture[str]) -> None:
    s = Setup()
    s.server.reply("GET", "/sources", [])
    assert s.run("ingest", "--sources", "nope") == 2
    assert "nope" in capsys.readouterr().err
    assert s.fetcher.calls == []


def test_sources_come_from_flags_and_files(tmp_path: Path) -> None:
    file = tmp_path / "sources.txt"
    file.write_text("beta  # a comment\n\n# nothing\ngamma\nalpha\n", encoding="utf-8")
    assert cli._names(["alpha,beta", " "], [str(file)]) == ("alpha", "beta", "gamma")


def test_a_missing_sources_file_exits_two(capsys: pytest.CaptureFixture[str]) -> None:
    assert Setup().run("ingest", "--sources-file", "/nonexistent/x.txt") == 2
    assert "invalid selection" in capsys.readouterr().err


@pytest.mark.parametrize("bad", ["abc", "5", "99999"])
def test_budget_must_be_a_number_in_range(bad: str) -> None:
    assert Setup().run("ingest", "--budget", bad) == 2


def test_enrich_refuses_ingest_options_and_help_exits_zero() -> None:
    assert Setup().run("enrich", "--dry-run") == 2
    assert Setup().run("--help") == 0
    assert Setup().run() == 2


def test_a_chosen_source_is_fetched_end_to_end(capsys: pytest.CaptureFixture[str]) -> None:
    s = Setup()
    s.server.reply("GET", "/sources", [{"id": SRC_A, "slug": "alpha", "active": True}])
    s.server.handlers[("GET", "/feeds")] = lambda _r: httpx.Response(
        200,
        json=[
            {
                "id": FEED_A,
                "source_id": SRC_A,
                "kind": "rss",
                "url": "https://a.example.test/f",
                "etag": None,
                "last_modified": None,
                "poll_interval_seconds": 300,
                "consecutive_failures": 0,
                "next_poll_at": None,
            }
        ],
    )
    assert s.run("ingest", "--sources", "alpha", "--force") == 0
    assert s.fetcher.calls == [FEED_A]
    assert "feeds claimed 1" in capsys.readouterr().out


def test_settings_are_real_worker_settings() -> None:
    assert WorkerSettings.from_env(ENV).batch_size == 50


def test_the_module_entry_point_imports_cleanly() -> None:
    import runpy

    runpy.run_module("news_reader_scheduler", run_name="not_main")


def test_a_valid_budget_is_accepted() -> None:
    assert Setup().run("ingest", "--budget", "30") == 0
