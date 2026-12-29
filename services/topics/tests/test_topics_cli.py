"""The `run`, `fetch-models` and `export-corrections` commands."""

import importlib
import json
import logging
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from news_reader_topics import cli
from news_reader_topics.expected_versions import BUNDLE_VERSIONS
from news_reader_topics.run import Labeller
from news_reader_topics.store import PostgrestTopicStore
from topics_fakes import ENV, SECRET, FakeLabeller, FakeTopicStore, item

RUN_ENV = {**ENV, "TOPIC_MODELS": "heavy,distilled"}


def call(
    store: FakeTopicStore,
    argv: list[str],
    env: dict[str, str],
    broken: frozenset[str] = frozenset(),
) -> int:
    def loader(source: Any) -> Any:
        def load(name: str) -> Labeller:
            if name in broken:
                raise RuntimeError(f"cannot load {name}")
            return FakeLabeller(name=name)

        return load

    return cli.main(argv, env, store_factory=lambda s: store, loader_factory=loader)


def test_run_labels_with_every_model_and_records_the_run(
    capsys: pytest.CaptureFixture[str],
) -> None:
    store = FakeTopicStore([item(1)])
    assert call(store, ["run", "--limit", "5"], RUN_ENV) == 0
    out = capsys.readouterr().out
    assert "topics heavy: 1 labelled" in out and "topics distilled: 1 labelled" in out
    assert "success" in out
    assert [a[3] for a in store.asked] == [5, 5]
    [run] = store.runs.values()
    assert run.status == "success" and run.summary is not None and run.summary.items_written == 2
    assert store.closed


def test_the_default_limit_and_model_come_from_settings() -> None:
    store = FakeTopicStore()
    assert call(store, ["run"], {**ENV, "TOPIC_BACKFILL_LIMIT": "7"}) == 0
    assert store.asked[0][:1] == ("distilled",) and store.asked[0][3] == 7


def test_one_model_failing_leaves_the_other_running(capsys: pytest.CaptureFixture[str]) -> None:
    store = FakeTopicStore([item(1)])
    assert call(store, ["run"], RUN_ENV, broken=frozenset({"heavy"})) == 1
    out = capsys.readouterr().out
    assert "topics distilled: 1 labelled" in out and "error" in out
    [run] = store.runs.values()
    assert run.summary is not None and "heavy: RuntimeError" in (run.summary.error_summary or "")
    assert store.errors


def test_a_store_failure_finishing_the_run_is_reported() -> None:
    store = FakeTopicStore()
    store.fail_on.add("finish_run")
    assert call(store, ["run"], ENV) == 0
    assert store.errors


def test_a_store_failure_starting_the_run_still_closes_it() -> None:
    store = FakeTopicStore()
    store.fail_on.add("create_run")
    with pytest.raises(Exception, match="create_run"):
        call(store, ["run"], ENV)
    assert store.closed


def test_bad_options_unknown_models_and_settings_exit_two(
    capsys: pytest.CaptureFixture[str],
) -> None:
    assert call(FakeTopicStore(), [], ENV) == 2
    assert call(FakeTopicStore(), ["run"], {**ENV, "TOPIC_MODELS": "giant"}) == 2
    assert call(FakeTopicStore(), ["run"], {}) == 2
    assert "SUPABASE_URL" in capsys.readouterr().err


def test_help_exits_zero() -> None:
    assert call(FakeTopicStore(), ["--help"], ENV) == 0


def test_secrets_are_redacted_from_logs() -> None:
    call(FakeTopicStore(), ["run"], ENV)
    handler = logging.getLogger().handlers[0]
    record = logging.LogRecord("x", logging.INFO, "f", 1, f"key {SECRET}", None, None)
    for flt in handler.filters:
        if isinstance(flt, logging.Filter):
            flt.filter(record)
    assert SECRET not in record.getMessage()


def test_fetch_models_reads_a_local_folder(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[Any] = []

    def fake_fetch_all(read: Any, refs: Any, out: Path, expected: Any) -> list[str]:
        seen.append((refs, out))
        return ["fetch-models: distilled x ok"]

    monkeypatch.setattr(cli, "fetch_all", fake_fetch_all)
    env = {
        "TOPIC_BUNDLE_DIR": str(tmp_path),
        "TOPIC_MODELS_DIR": str(tmp_path / "m"),
        "TOPIC_BUNDLE_VERSIONS": "distilled=x",
    }
    assert call(FakeTopicStore(), ["fetch-models"], env) == 0
    assert "distilled x ok" in capsys.readouterr().out
    assert seen[0][1] == tmp_path / "m"


def test_fetch_models_reads_storage_with_the_pinned_versions(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[Any] = []

    def fake_fetch_all(read: Any, refs: Any, out: Path, expected: Any) -> list[str]:
        seen.append(refs)
        return []

    monkeypatch.setattr(cli, "fetch_all", fake_fetch_all)
    assert call(FakeTopicStore(), ["fetch-models"], ENV) == 0
    assert seen[0][0].version == BUNDLE_VERSIONS["distilled"]


def test_fetch_models_failures_exit_one(capsys: pytest.CaptureFixture[str]) -> None:
    assert call(FakeTopicStore(), ["fetch-models"], {"TOPIC_BUNDLE_VERSIONS": "heavy=1"}) == 1
    assert call(FakeTopicStore(), ["fetch-models"], {}) == 1
    assert "fetch-models:" in capsys.readouterr().err


def test_defaults_build_the_real_store(monkeypatch: pytest.MonkeyPatch) -> None:
    async def empty_queue(self: Any, *args: Any) -> list[Any]:
        return []

    async def create(self: Any, *args: Any) -> uuid.UUID:
        return uuid.uuid4()

    async def finish(self: Any, *args: Any) -> None:
        return None

    monkeypatch.setattr(PostgrestTopicStore, "queue", empty_queue)
    monkeypatch.setattr(PostgrestTopicStore, "trend_work", empty_queue)
    monkeypatch.setattr(PostgrestTopicStore, "save_trends", finish)
    monkeypatch.setattr(PostgrestTopicStore, "bodies", lambda self, ids: _dict())
    monkeypatch.setattr(PostgrestTopicStore, "save_labels", finish)
    monkeypatch.setattr(PostgrestTopicStore, "save_vectors", finish)
    monkeypatch.setattr(PostgrestTopicStore, "prune_vectors", finish)
    monkeypatch.setattr(PostgrestTopicStore, "create_run", create)
    monkeypatch.setattr(PostgrestTopicStore, "finish_run", finish)
    for key, value in ENV.items():
        monkeypatch.setenv(key, value)
    assert cli.main(["run"], loader_factory=lambda env: lambda name: FakeLabeller(name=name)) == 0


async def _dict() -> dict[str, str]:
    return {}


def test_the_module_entry_point_imports() -> None:
    entry = importlib.import_module("news_reader_topics.__main__")
    assert entry.main is cli.main


def test_export_corrections_writes_json_lines_and_prints_only_the_count(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    store = FakeTopicStore()
    store.fixes = [
        {"item_id": "i1", "picked_code": "15000000"},
        {"item_id": "i2", "picked_code": None},
    ]
    out = tmp_path / "fixes.jsonl"
    assert call(store, ["export-corrections", "--out", str(out), "--days", "7"], ENV) == 0
    lines = out.read_text(encoding="utf-8").splitlines()
    assert [json.loads(line)["item_id"] for line in lines] == ["i1", "i2"]
    assert capsys.readouterr().out.strip().endswith("2 corrections written to " + str(out))
    assert store.closed and len(store.fixes_since) == 1


def test_export_corrections_closes_the_store_when_reading_fails(tmp_path: Path) -> None:
    store = FakeTopicStore()
    store.fail_on = {"corrections"}
    with pytest.raises(RuntimeError):
        call(store, ["export-corrections", "--out", str(tmp_path / "x")], ENV)
    assert store.closed


def test_backfill_reaches_further_back_and_records_the_run(
    capsys: pytest.CaptureFixture[str],
) -> None:
    store = FakeTopicStore([item(1)])
    assert call(store, ["backfill", "--days", "90", "--limit", "50"], ENV) == 0
    [(model, _, since, limit)] = store.asked
    assert model == "distilled" and limit == 50
    assert since < datetime.now(UTC) - timedelta(days=89)
    assert "topics distilled: 1 labelled" in capsys.readouterr().out
    assert len(store.runs) == 1


def test_run_still_looks_back_thirty_days() -> None:
    store = FakeTopicStore()
    assert call(store, ["run"], ENV) == 0
    since = store.asked[0][2]
    assert datetime.now(UTC) - timedelta(days=31) < since < datetime.now(UTC) - timedelta(days=29)


def test_eval_prints_scores_for_every_model_without_settings(
    capsys: pytest.CaptureFixture[str],
) -> None:
    store = FakeTopicStore()
    assert call(store, ["eval"], {"TOPIC_MODELS": "heavy,distilled"}) == 0
    out = capsys.readouterr().out
    assert "eval heavy: " in out and "eval distilled: " in out and "full path" in out
    assert not store.asked


def test_eval_with_a_bad_gold_file_exits_two(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert call(FakeTopicStore(), ["eval", "--gold", str(tmp_path / "none.jsonl")], ENV) == 2
    assert "eval: cannot read" in capsys.readouterr().err
