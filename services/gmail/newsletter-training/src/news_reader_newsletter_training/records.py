"""Dataset files: one line per made-up sender, a manifest and a fingerprint.

The format is in ``specs/117-synthetic-classifier-training/contracts/dataset-format.md``. Every
line carries ``MARKER``; a dataset file without it is refused, which keeps real mail out of git.
"""

from __future__ import annotations

import gzip
import hashlib
import io
import json
import tarfile
from collections import defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path, PurePosixPath
from typing import Any

from news_reader_gmail_newsletters.message import ParsedMessage
from news_reader_newsletter_model.featurize import Email
from news_reader_newsletter_model.train import Sender

from .grid import Slot

__all__ = [
    "MARKER",
    "DatasetError",
    "Mail",
    "Record",
    "archive",
    "dataset_files",
    "fingerprint",
    "parse_files",
    "read_dataset",
    "unpack",
    "write_dataset",
]

MARKER = "newsletter-training/1"
FORMAT = "newsletter-dataset/1"
MANIFEST = "manifest.json"


class DatasetError(ValueError):
    """The dataset can't be used. The message names the file, never its text."""


@dataclass(frozen=True)
class Mail:
    subject: str
    snippet: str
    body: str
    date: str
    headers: Mapping[str, str]


@dataclass(frozen=True)
class Record:
    """One made-up sender, with what the recipe asked for."""

    id: str
    label: str
    topic: str
    type: str
    difficulty: str
    edge: str | None
    pair: str | None
    block: int
    organization: str
    display_name: str
    address: str
    emails: tuple[Mail, ...]

    @property
    def split(self) -> str:
        return self.id.split("-")[0]

    @property
    def domain(self) -> str:
        return self.address.rsplit("@", 1)[-1]

    def matches(self, slot: Slot) -> bool:
        keys = ("id", "label", "topic", "type", "difficulty", "edge", "pair", "block")
        return len(self.emails) == slot.emails and all(
            getattr(self, k) == getattr(slot, k) for k in keys
        )

    def sender(self) -> Sender:
        """What the trainer reads. Matched pairs share a fold."""
        return Sender(
            self.address,
            self.display_name,
            self.label == "newsletter",
            tuple(
                Email(self.display_name, self.address, m.subject, m.snippet, m.body)
                for m in self.emails
            ),
            group=self.pair or self.address,
        )

    def messages(self) -> list[ParsedMessage]:
        """What the worker's detection rules read."""
        return [
            ParsedMessage(
                gmail_id=f"{self.id}-{i}",
                received_at=datetime.fromisoformat(m.date).replace(tzinfo=UTC),
                from_address=self.address,
                from_name=self.display_name,
                subject=m.subject,
                headers={k: [v] for k, v in m.headers.items()},
                text=m.body,
                html=None,
                snippet=m.snippet,
            )
            for i, m in enumerate(self.emails)
        ]

    def to_json(self) -> dict[str, Any]:
        keys = [k for k in self.__dataclass_fields__ if k != "emails"]
        return {
            "synthetic": MARKER,
            **{k: getattr(self, k) for k in keys},
            "emails": [{**vars(m), "headers": dict(m.headers)} for m in self.emails],
        }

    @classmethod
    def from_json(cls, data: Mapping[str, Any]) -> Record:
        if data.get("synthetic") != MARKER:
            raise DatasetError("a line has no synthetic marker")
        fields = {k: data[k] for k in cls.__dataclass_fields__ if k != "emails"}
        return cls(**fields, emails=tuple(Mail(**m) for m in data["emails"]))


def _line(data: Mapping[str, Any]) -> str:
    return json.dumps(data, ensure_ascii=False, sort_keys=True) + "\n"


def fingerprint(files: Mapping[str, bytes]) -> str:
    """SHA-256 of every data file's path and bytes, in path order."""
    digest = hashlib.sha256()
    for path in sorted(files):
        if path != MANIFEST:
            digest.update(f"{path}\n{len(files[path])}\n".encode() + files[path])
    return digest.hexdigest()


def dataset_files(
    records: Iterable[Record], version: str, recipe: str, models: Mapping[str, str]
) -> dict[str, bytes]:
    """Path to bytes for a whole dataset, manifest included."""
    grouped: dict[str, list[Record]] = defaultdict(list)
    for r in records:
        grouped[f"{r.split}/{r.topic}.jsonl"].append(r)
    files = {
        path: "".join(_line(r.to_json()) for r in sorted(group, key=lambda r: r.id)).encode()
        for path, group in grouped.items()
    }
    everyone = [r for group in grouped.values() for r in group]
    splits = sorted({r.split for r in everyone})
    manifest = {
        "format": FORMAT,
        "version": version,
        "fingerprint": fingerprint(files),
        "senders": {s: sum(r.split == s for r in everyone) for s in splits},
        "emails": {s: sum(len(r.emails) for r in everyone if r.split == s) for s in splits},
        "recipe": recipe,
        "models": dict(models),
    }
    files[MANIFEST] = (json.dumps(manifest, indent=2, sort_keys=True) + "\n").encode()
    return dict(sorted(files.items()))


def parse_files(files: Mapping[str, bytes]) -> tuple[list[Record], dict[str, Any]]:
    """Records and manifest, after checking markers, places and the fingerprint."""
    if MANIFEST not in files:
        raise DatasetError(f"the dataset has no {MANIFEST}")
    manifest = json.loads(files[MANIFEST])
    if manifest.get("format") != FORMAT:
        raise DatasetError("the manifest is not a synthetic dataset's")
    records = []
    for path in sorted(files):
        if path == MANIFEST:
            continue
        if not path.endswith(".jsonl"):
            raise DatasetError(f"{path}: only .jsonl files belong in a dataset")
        for number, line in enumerate(files[path].decode().splitlines(), 1):
            try:
                record = Record.from_json(json.loads(line))
            except (ValueError, KeyError, TypeError, AttributeError) as error:
                why = error if isinstance(error, DatasetError) else type(error).__name__
                raise DatasetError(f"{path}:{number}: {why}") from None
            if path != f"{record.split}/{record.topic}.jsonl":
                raise DatasetError(f"{path}:{number}: the sender belongs in another file")
            records.append(record)
    if manifest.get("fingerprint") != fingerprint(files):
        raise DatasetError("the fingerprint does not match the files")
    return sorted(records, key=lambda r: r.id), manifest


def _folder(path: Path) -> dict[str, bytes]:
    return {p.relative_to(path).as_posix(): p.read_bytes() for p in path.rglob("*") if p.is_file()}


def read_dataset(path: Path) -> tuple[list[Record], dict[str, Any]]:
    return parse_files(_folder(path))


def write_dataset(files: Mapping[str, bytes], out: Path) -> None:
    if out.exists() and any(out.iterdir()):
        raise DatasetError(f"{out} is not empty")
    for path, data in files.items():
        target = out / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)


def archive(files: Mapping[str, bytes]) -> bytes:
    """A .tar.gz that is the same, byte for byte, whenever the files are."""
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w") as tar:
        for path in sorted(files):
            info = tarfile.TarInfo(path)
            info.size = len(files[path])
            tar.addfile(info, io.BytesIO(files[path]))
    return gzip.compress(raw.getvalue(), mtime=0)


def unpack(data: bytes) -> dict[str, bytes]:
    files = {}
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
        for member in tar.getmembers():
            path = PurePosixPath(member.name)
            if path.is_absolute() or ".." in path.parts or not member.isfile():
                raise DatasetError("the archive holds an unexpected path")
            handle = tar.extractfile(member)
            assert handle is not None
            files[member.name] = handle.read()
    return files


def senders(records: Sequence[Record], split: str) -> list[Record]:
    return [r for r in records if r.split == split]
