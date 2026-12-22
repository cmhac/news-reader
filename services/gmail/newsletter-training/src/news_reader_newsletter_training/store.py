"""Where a run keeps its files: a local folder or a private Supabase Storage bucket."""

from __future__ import annotations

from pathlib import Path
from typing import Protocol

import httpx

__all__ = ["LocalStore", "Store", "StoreError", "SupabaseStore"]


class StoreError(RuntimeError):
    """Storage failed. The message never holds a key or a file's text."""


class Store(Protocol):
    def read(self, path: str) -> bytes | None: ...

    def write(self, path: str, data: bytes) -> None:
        """Create or replace."""

    def create(self, path: str, data: bytes) -> bool:
        """Create only. False when the file is already there, which is left as it is."""


class LocalStore:
    def __init__(self, root: Path) -> None:
        self._root = root

    def read(self, path: str) -> bytes | None:
        target = self._root / path
        return target.read_bytes() if target.is_file() else None

    def write(self, path: str, data: bytes) -> None:
        target = self._root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    def create(self, path: str, data: bytes) -> bool:
        if (self._root / path).exists():
            return False
        self.write(path, data)
        return True


class SupabaseStore:
    """One bucket, under ``newsletter-sender/``. It needs the project's secret key."""

    def __init__(self, client: httpx.Client, url: str, bucket: str) -> None:
        self._client = client
        self._root = f"{url.rstrip('/')}/storage/v1/object/{bucket}/newsletter-sender"

    def _call(
        self, method: str, path: str, data: bytes | None = None, upsert: bool = False
    ) -> httpx.Response:
        headers = {} if data is None else {"Content-Type": _kind(path)}
        if upsert:
            headers["x-upsert"] = "true"
        try:
            return self._client.request(
                method, f"{self._root}/{path}", content=data, headers=headers
            )
        except httpx.HTTPError as error:
            raise StoreError(f"storage did not answer: {type(error).__name__}") from None

    def _save(self, path: str, data: bytes, upsert: bool) -> None:
        response = self._call("POST", path, data, upsert)
        if response.is_error:
            raise StoreError(f"saving {path} returned {response.status_code}")

    def read(self, path: str) -> bytes | None:
        response = self._call("GET", path)
        # Storage answers 404, or 400 with "404" in the body, for a file that is not there.
        if response.status_code == 404 or (
            response.status_code == 400 and b'"404"' in response.content
        ):
            return None
        if response.is_error:
            raise StoreError(f"reading {path} returned {response.status_code}")
        return response.content

    def write(self, path: str, data: bytes) -> None:
        self._save(path, data, upsert=True)

    def create(self, path: str, data: bytes) -> bool:
        if self.read(path) is not None:
            return False
        self._save(path, data, upsert=False)
        return True


def _kind(path: str) -> str:
    kinds = {".json": "application/json", ".html": "text/html", ".gz": "application/gzip"}
    return kinds.get(Path(path).suffix, "text/plain; charset=utf-8")
