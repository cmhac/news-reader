"""Keeps real mail out of git (spec 117 FR-004). It runs on every commit that touches services/."""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import pytest
from news_reader_newsletter_training.recipe import PACKAGE
from news_reader_newsletter_training.records import DatasetError, read_dataset

ROOT = PACKAGE.parents[2]
MAIL_FILES = ("*.mbox", "*.eml", "*test-list*.json", "*.labels.json")


def check_data(folder: Path) -> None:
    """Every file belongs to a dataset whose lines are all marked synthetic."""
    for item in sorted(folder.iterdir()):
        if item.name != "README.md":
            assert item.is_dir(), f"{item} is not part of a dataset"
            read_dataset(item)


def test_committed_datasets_are_synthetic() -> None:
    check_data(PACKAGE / "data")


def test_an_unmarked_file_would_be_caught(tmp_path: Path, trial: Path) -> None:
    good = tmp_path / "v1"
    shutil.copytree(trial / "dataset", good)
    check_data(tmp_path)
    target = next(good.glob("train/*.jsonl"))
    row = json.loads(target.read_text().splitlines()[0])
    del row["synthetic"]
    target.write_text(json.dumps(row) + "\n")
    with pytest.raises(DatasetError, match="no synthetic marker"):
        check_data(tmp_path)


def test_git_tracks_no_mail_files() -> None:
    tracked = subprocess.run(
        ["git", "ls-files", "--", *MAIL_FILES], cwd=ROOT, capture_output=True, text=True, check=True
    )
    assert tracked.stdout == ""


def test_release_records_hold_counts_only() -> None:
    for path in (PACKAGE / "releases").glob("*.json"):
        text = path.read_text()
        assert "@" not in text and "tuning_mistakes" not in text
