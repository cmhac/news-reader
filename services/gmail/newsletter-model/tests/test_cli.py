from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest
from news_reader_newsletter_model import cli, train
from news_reader_newsletter_model.train import Sender
from news_reader_newsletter_model.version import VERSION, object_path

from .test_train import _write

ROOT = Path(__file__).resolve().parents[4]


def test_version_ts_is_current() -> None:
    ts = ROOT / "packages" / "gmail-edge" / "src" / "classifier" / "version.ts"
    assert ts.read_text(encoding="utf-8") == cli.version_ts()
    assert VERSION in cli.version_ts()
    assert object_path() == f"newsletter-sender/{VERSION}.json"


def test_version_ts_command(tmp_path: Path) -> None:
    out = tmp_path / "v.ts"
    assert cli.main(["version-ts", "--out", str(out)]) == 0
    assert out.read_text(encoding="utf-8") == cli.version_ts()


def test_parity_command_reproduces_committed_fixtures(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    shutil.copy(cli.FIXTURES / "synthetic_senders.json", tmp_path)
    monkeypatch.setattr(cli, "FIXTURES", tmp_path)
    assert cli.main(["parity"]) == 0
    for name in ("tiny-bundle.json", "parity.json"):
        assert (tmp_path / name).read_text() == (
            Path(__file__).parent / "fixtures" / name
        ).read_text()


def test_gate_and_train_commands(
    senders: list[Sender],
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    dev = _write(tmp_path / "dev.csv", senders[:30])
    test = _write(tmp_path / "test.csv", senders[30:])
    quick_gate = train.check_gate

    def gate(*args: object, **kw: object) -> train.GateResult:
        return quick_gate(*args, folds=2, seeds=1)  # type: ignore[arg-type]

    monkeypatch.setattr(train, "check_gate", gate)
    base = ["gate", "--dev", str(dev), "--test", str(test), "--min-dropped", "0"]
    assert cli.main([*base, "--min-kept", "0"]) == 0
    assert cli.main([*base, "--min-kept", "999"]) == 1
    assert '"passed"' in capsys.readouterr().out

    quick_final = train.final_bundle
    monkeypatch.setattr(train, "final_bundle", lambda s, v: quick_final(s, v, folds=2, seeds=1))
    out = tmp_path / "b.json"
    assert (
        cli.main(["train", "--data", str(dev), str(test), "--version", "v2", "--out", str(out)])
        == 0
    )
    assert json.loads(out.read_text())["version"] == "v2"
