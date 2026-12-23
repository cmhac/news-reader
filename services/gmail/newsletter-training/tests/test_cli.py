from __future__ import annotations

from pathlib import Path

import httpx
import pytest
from news_reader_newsletter_training import cli
from news_reader_newsletter_training.claude import AnthropicClient, Client, Ledger
from news_reader_newsletter_training.fake import FakeClient
from news_reader_newsletter_training.job import Stopped
from news_reader_newsletter_training.recipe import Recipe

from .test_store import FakeStorage


def test_plan(capsys: pytest.CaptureFixture[str]) -> None:
    assert cli.main(["plan", "--mode", "trial"]) == 0
    out = capsys.readouterr().out
    assert out.startswith("120 senders") and "3 train/short" in out


def test_run_check_unpack_and_train(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    out = tmp_path / "out"
    assert cli.main(["run", "--fake", "--out", str(out)]) == 0
    data = out / "dataset"
    assert cli.main(["check-data", str(data)]) == 0
    assert '"fingerprint"' in capsys.readouterr().out
    archive = next(out.rglob("dataset.tar.gz"))
    assert cli.main(["unpack", str(archive), "--out", str(tmp_path / "copy")]) == 0
    assert (tmp_path / "copy" / "manifest.json").read_bytes() == (
        data / "manifest.json"
    ).read_bytes()
    for name in ("a", "b"):
        assert cli.main(["train", "--data", str(data), "--out", str(tmp_path / name)]) == 0
    names = {"model.json", "report.md", "report.json", "release.json"}
    assert {p.name for p in (tmp_path / "a").iterdir()} == names
    for name in names:
        assert (tmp_path / "a" / name).read_bytes() == (tmp_path / "b" / name).read_bytes()
    (data / "train" / "mail.txt").write_text("not synthetic")
    assert cli.main(["check-data", str(data)]) == 1
    assert "only .jsonl files" in capsys.readouterr().err


def test_a_second_run_keeps_the_first_dataset(tmp_path: Path) -> None:
    (tmp_path / "dataset").mkdir()
    assert cli.main(["run", "--fake", "--out", str(tmp_path)]) == 0
    assert list((tmp_path / "dataset").iterdir()) == []


def test_train_on_your_own_mail(trial: Path, tmp_path: Path) -> None:
    from news_reader_newsletter_training import testlist
    from news_reader_newsletter_training.records import read_dataset
    from news_reader_newsletter_training.testlist import Labelled

    people = [
        Labelled(r.address, r.display_name, r.label == "newsletter", r.sender().emails)
        for r in read_dataset(trial / "dataset")[0]
    ]
    own = tmp_path / "mine.json"
    own.write_bytes(testlist.dump(people, 0, "2026-12-23"))
    args = ["train", "--data", str(trial / "dataset"), "--out", str(tmp_path / "o")]
    assert cli.main([*args, "--test-list", str(own)]) == 0
    assert "### Tuning set" in (tmp_path / "o" / "report.md").read_text()


def test_a_paid_run_needs_a_key(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    assert cli.main(["run", "--out", str(tmp_path)]) == 2
    assert "missing settings: ANTHROPIC_API_KEY" in capsys.readouterr().err


def test_the_real_client_is_built_from_the_key(recipe: Recipe) -> None:
    assert isinstance(cli._real_client(recipe, "k")(Ledger(1.0)), AnthropicClient)


ENV = {"SUPABASE_URL": cli.DEV_PROJECT, "SUPABASE_SECRET_KEY": "s", "ANTHROPIC_API_KEY": "k"}


@pytest.mark.parametrize(
    ("mode", "run", "env", "message"),
    [
        ("trial", "", {}, "SUPABASE_URL, SUPABASE_SECRET_KEY, ANTHROPIC_API_KEY"),
        ("big", "", ENV, "must be one of trial, full, retrain"),
        ("retrain", "", ENV, "needs the name of the run"),
        ("full", "", {**ENV, "SUPABASE_URL": "https://prod.supabase.co"}, "must be the dev"),
    ],
)
def test_the_job_checks_its_settings_first(
    mode: str, run: str, env: dict[str, str], message: str
) -> None:
    with pytest.raises(cli.SettingsError, match=message):
        cli.hosted(mode, run, env)


def test_the_job_saves_to_private_storage_and_retrains_without_claude(
    recipe: Recipe, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def fake(recipe: Recipe, key: str) -> object:
        def make(ledger: Ledger) -> Client:
            return FakeClient(recipe, ledger)

        return make

    monkeypatch.setattr(cli, "_real_client", fake)
    server = FakeStorage()
    transport = httpx.MockTransport(server)
    first = cli.hosted("trial", "", ENV, transport)
    assert first.run.startswith("trial-")
    assert {p.split("/")[0] for p in server.files} == {"classifier-datasets"}
    no_key = {k: v for k, v in ENV.items() if k != "ANTHROPIC_API_KEY"}
    second = cli.hosted("retrain", first.run, no_key, transport)
    assert cli.summary(second).startswith("run retrain-") and second.cost == 0.0
    with pytest.raises(Stopped, match=f"give {first.run} as the run to pay for again"):
        cli.hosted("trial", "", ENV, transport)
    assert not {"s", "k"} & set(capsys.readouterr().out.split())
