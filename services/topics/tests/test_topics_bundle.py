"""Fetching model bundles at build time."""

import hashlib
import json
from pathlib import Path
from typing import Any

import httpx
import pytest
from news_reader_topics.bundle import (
    BundleError,
    BundleRef,
    fetch_all,
    folder_reader,
    join_parts,
    parse_versions,
    storage_reader,
)

PINNED = {"gte": ("org/gte", "abc")}


def make_bundle(
    root: Path, model: str = "distilled", version: str = "v1", extra: dict[str, Any] | None = None
) -> None:
    folder = root / model / version
    folder.mkdir(parents=True)
    data = b"weights-" * 10
    (folder / "w.part0").write_bytes(data[:40])
    (folder / "w.part1").write_bytes(data[40:])
    manifest = {
        "model": model,
        "version": version,
        "files": [
            {
                "name": "w.bin",
                "parts": ["w.part0", "w.part1"],
                "sha256": hashlib.sha256(data).hexdigest(),
            }
        ],
        "base_encoders": [{"name": "gte", "repo": "org/gte", "revision": "abc"}],
    }
    manifest.update(extra or {})
    (folder / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")


def test_versions_are_parsed_for_the_wanted_models() -> None:
    refs = parse_versions("heavy=1, distilled = 2,junk", ["distilled", "heavy"])
    assert refs == [BundleRef("distilled", "2"), BundleRef("heavy", "1")]
    with pytest.raises(BundleError, match="heavy"):
        parse_versions("distilled=2", ["heavy"])


def test_a_bundle_is_joined_checked_and_its_bases_fetched(tmp_path: Path) -> None:
    make_bundle(tmp_path / "src")
    out = tmp_path / "models"
    (out / "distilled").mkdir(parents=True)
    (out / "distilled" / "stale").write_text("old")
    fetched: list[tuple[str, str, Path]] = []
    lines = fetch_all(
        folder_reader(tmp_path / "src"),
        [BundleRef("distilled", "v1")],
        out,
        PINNED,
        lambda repo, rev, path: fetched.append((repo, rev, path)),
    )
    assert lines == ["fetch-models: distilled v1 ok"]
    assert (out / "distilled" / "w.bin").read_bytes() == b"weights-" * 10
    assert not (out / "distilled" / "stale").exists()
    assert json.loads((out / "distilled" / "manifest.json").read_text())["model"] == "distilled"
    assert fetched == [("org/gte", "abc", out / "hf" / "gte")]


def test_unpinned_bases_wrong_manifests_and_bad_checksums_are_refused(tmp_path: Path) -> None:
    def fetch(**overrides: Any) -> None:
        src = tmp_path / str(len(list(tmp_path.iterdir())))
        make_bundle(src, extra=overrides)
        fetch_all(
            folder_reader(src),
            [BundleRef("distilled", "v1")],
            tmp_path / "o",
            PINNED,
            lambda *a: None,
        )

    with pytest.raises(BundleError, match="not pinned"):
        fetch(base_encoders=[{"name": "gte", "repo": "org/gte", "revision": "zzz"}])
    with pytest.raises(BundleError, match="manifest names"):
        fetch(version="v2", files=[])
    with pytest.raises(BundleError, match="checksum"):
        fetch(files=[{"name": "w.bin", "parts": ["w.part0"], "sha256": "0"}])
    with pytest.raises(BundleError, match="no parts"):
        fetch(files=[{"name": "w.bin", "parts": [], "sha256": "0"}])


def test_a_missing_file_names_the_folder(tmp_path: Path) -> None:
    with pytest.raises(BundleError, match="not in"):
        folder_reader(tmp_path)("nope")
    with pytest.raises(BundleError, match="no parts"):
        join_parts(folder_reader(tmp_path), "p", {"name": "x", "parts": "bad"}, tmp_path)


def test_storage_reads_the_private_bucket_with_the_service_key() -> None:
    seen: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200 if request.url.path.endswith("ok") else 404, content=b"data")

    read = storage_reader(
        "https://db.test", "key", httpx.Client(transport=httpx.MockTransport(answer))
    )
    assert read("m/ok") == b"data"
    assert seen[0].url.path == "/storage/v1/object/topic-models/m/ok"
    assert seen[0].headers["authorization"] == "Bearer key"
    with pytest.raises(BundleError, match="404"):
        read("m/missing")
