"""Fetch the models at build time (research R2): public base encoders from Hugging Face at pinned
revisions, the private bundle from the `topic-models` bucket (or a local folder), checked by
SHA-256. Runs never download anything."""

from __future__ import annotations

import hashlib
import json
import shutil
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from pathlib import Path

import httpx

__all__ = [
    "BUCKET",
    "BundleError",
    "BundleRef",
    "fetch_all",
    "join_parts",
    "parse_versions",
    "storage_reader",
]

BUCKET = "topic-models"

Reader = Callable[[str], bytes]
BaseFetcher = Callable[[str, str, Path], None]


class BundleError(Exception):
    pass


@dataclass(frozen=True)
class BundleRef:
    model: str
    version: str


def parse_versions(value: str, wanted: list[str]) -> list[BundleRef]:
    """`heavy=2026-12-22.1,distilled=2026-12-22.1` → refs for the wanted models, in order."""
    pairs = {
        k.strip(): v.strip() for k, v in (p.split("=", 1) for p in value.split(",") if "=" in p)
    }
    missing = [m for m in wanted if m not in pairs]
    if missing:
        raise BundleError(f"no bundle version for {', '.join(missing)}")
    return [BundleRef(m, pairs[m]) for m in wanted]


def storage_reader(supabase_url: str, key: str, client: httpx.Client) -> Reader:
    def read(path: str) -> bytes:
        response = client.get(
            f"{supabase_url}/storage/v1/object/{BUCKET}/{path}",
            headers={"Authorization": f"Bearer {key}", "apikey": key},
        )
        if response.status_code != 200:
            raise BundleError(f"{path}: storage answered {response.status_code}")
        return response.content

    return read


def folder_reader(root: Path) -> Reader:
    def read(path: str) -> bytes:
        try:
            return (root / path).read_bytes()
        except FileNotFoundError as error:
            raise BundleError(f"{path}: not in {root}") from error

    return read


def join_parts(read: Reader, prefix: str, entry: Mapping[str, object], out: Path) -> None:
    parts = entry["parts"]
    if not isinstance(parts, list) or not parts:
        raise BundleError(f"{entry.get('name')}: no parts")
    data = b"".join(read(f"{prefix}/{part}") for part in parts)
    if hashlib.sha256(data).hexdigest() != entry["sha256"]:
        raise BundleError(f"{entry['name']}: checksum mismatch")
    (out / str(entry["name"])).write_bytes(data)


def fetch_bundle(read: Reader, ref: BundleRef, out_root: Path) -> dict[str, object]:
    prefix = f"{ref.model}/{ref.version}"
    manifest = json.loads(read(f"{prefix}/manifest.json"))
    if manifest.get("model") != ref.model or manifest.get("version") != ref.version:
        raise BundleError(
            f"{prefix}: manifest names {manifest.get('model')} {manifest.get('version')}"
        )
    out = out_root / ref.model
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    for entry in manifest["files"]:
        join_parts(read, prefix, entry, out)
    (out / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    return dict(manifest)


def hf_fetcher(
    repo: str, revision: str, out: Path
) -> None:  # pragma: no cover - network, build only
    from huggingface_hub import snapshot_download

    snapshot_download(
        repo_id=repo,
        revision=revision,
        local_dir=str(out),
        allow_patterns=["*.json", "*.txt", "*.safetensors", "tokenizer*", "vocab*"],
        ignore_patterns=["onnx/*", "openvino/*", "*/*"],
    )


def fetch_all(
    read: Reader,
    refs: list[BundleRef],
    out_root: Path,
    expected: Mapping[str, tuple[str, str]],
    fetch_base: BaseFetcher = hf_fetcher,
) -> list[str]:
    """Fetches every bundle and the base encoders they name; returns one line per bundle."""
    lines: list[str] = []
    bases: dict[str, tuple[str, str]] = {}
    for ref in refs:
        manifest = fetch_bundle(read, ref, out_root)
        for base in manifest["base_encoders"]:  # type: ignore[attr-defined]
            name, repo, revision = base["name"], base["repo"], base["revision"]
            if expected.get(name) != (repo, revision):
                raise BundleError(f"{ref.model}: base {name} {repo}@{revision} is not pinned")
            bases[name] = (repo, revision)
        lines.append(f"fetch-models: {ref.model} {ref.version} ok")
    for name, (repo, revision) in sorted(bases.items()):
        fetch_base(repo, revision, out_root / "hf" / name)
    return lines
