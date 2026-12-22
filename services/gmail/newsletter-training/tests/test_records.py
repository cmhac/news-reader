from __future__ import annotations

import io
import json
import tarfile
from dataclasses import replace
from pathlib import Path

import pytest
from news_reader_gmail_newsletters.detect import detect
from news_reader_newsletter_training import records as r
from news_reader_newsletter_training.grid import Slot
from news_reader_newsletter_training.records import DatasetError, Mail, Record

MAIL = Mail("Subject", "Snippet", "Body – text", "2026-03-04", {"list-id": "<a.example>"})
A = Record("train-0002", "newsletter", "science", "solo", "easy", None, None, 0, "Org", "Ann", "ann@a.example", (MAIL,))  # fmt: skip
B = replace(A, id="train-0001", label="other", type="store", address="b@b.example", pair="p1")
C = replace(A, id="test-0001", topic="travel", address="c@c.example")
ALL = [A, B, C]


def files() -> dict[str, bytes]:
    return r.dataset_files(ALL, "v1", "abc", {"writer": "m"})


def test_round_trip(tmp_path: Path) -> None:
    out = files()
    assert list(out) == ["manifest.json", "test/travel.jsonl", "train/science.jsonl"]
    assert out["train/science.jsonl"].index(b"train-0001") < out["train/science.jsonl"].index(
        b"train-0002"
    )
    r.write_dataset(out, tmp_path / "d")
    back, manifest = r.read_dataset(tmp_path / "d")
    assert back == [C, B, A]
    assert manifest["senders"] == {"test": 1, "train": 2} and manifest["emails"]["train"] == 2
    assert r.senders(back, "test") == [C]
    with pytest.raises(DatasetError, match="not empty"):
        r.write_dataset(out, tmp_path / "d")


def test_the_archive_and_fingerprint_repeat() -> None:
    assert r.archive(files()) == r.archive(files())
    assert r.unpack(r.archive(files())) == files()
    changed = {**files(), "train/science.jsonl": b""}
    assert r.fingerprint(changed) != r.fingerprint(files())


def test_views_for_the_trainer_and_the_rules() -> None:
    s = A.sender()
    assert s.newsletter and s.group == "ann@a.example" and s.emails[0].body == "Body – text"
    assert B.sender().group == "p1" and not B.sender().newsletter
    assert detect(A.messages()[0]).rule == 3
    slot = Slot("train-0002", "train", 0, "newsletter", "science", "solo", "easy", None, 1, 3, None)
    assert A.matches(slot) and not A.matches(replace(slot, emails=2)) and not B.matches(slot)


def _broken(path: str, data: bytes) -> dict[str, bytes]:
    return {**files(), path: data}


@pytest.mark.parametrize(
    ("bad", "message"),
    [
        ({}, "no manifest"),
        (_broken("manifest.json", b"{}"), "not a synthetic"),
        (_broken("mail.txt", b"x"), "only .jsonl"),
        (_broken("train/x.jsonl", b'{"subject": "a real one"}\n'), "x.jsonl:1: a line has no"),
        (_broken("train/x.jsonl", b"[1]\n"), "x.jsonl:1: AttributeError"),
        (
            _broken("train/x.jsonl", json.dumps(A.to_json()).encode()),
            "belongs in another file",
        ),
        (_broken("train/science.jsonl", b""), "fingerprint"),
    ],
)
def test_a_file_that_is_not_synthetic_is_refused(bad: dict[str, bytes], message: str) -> None:
    with pytest.raises(DatasetError, match=message):
        r.parse_files(bad)


@pytest.mark.parametrize("name", ["/abs", "../up"])
def test_an_archive_cannot_write_elsewhere(name: str) -> None:
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w:gz") as tar:
        tar.addfile(tarfile.TarInfo(name))
    with pytest.raises(DatasetError, match="unexpected path"):
        r.unpack(raw.getvalue())
