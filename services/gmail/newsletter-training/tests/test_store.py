from __future__ import annotations

from pathlib import Path

import httpx
import pytest
from news_reader_newsletter_training.store import LocalStore, StoreError, SupabaseStore


class FakeStorage:
    """Just enough of Supabase Storage: files by bucket and path."""

    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}
        self.kinds: list[str] = []
        self.status: int | None = None

    def __call__(self, request: httpx.Request) -> httpx.Response:
        if self.status:
            return httpx.Response(self.status)
        path = request.url.path.removeprefix("/storage/v1/object/")
        if request.method == "GET":
            if path in self.files:
                return httpx.Response(200, content=self.files[path])
            return httpx.Response(400, json={"statusCode": "404", "error": "not_found"})
        if path in self.files and request.headers.get("x-upsert") != "true":
            return httpx.Response(409)
        self.kinds.append(request.headers["content-type"])
        self.files[path] = request.content
        return httpx.Response(200)


def _supabase(handler: object) -> SupabaseStore:
    client = httpx.Client(transport=httpx.MockTransport(handler))  # type: ignore[arg-type]
    return SupabaseStore(client, "https://x.test/", "bucket")


def test_both_stores_behave_alike(tmp_path: Path) -> None:
    server = FakeStorage()
    for store in (LocalStore(tmp_path), _supabase(server)):
        assert store.read("a/b.json") is None
        assert store.create("a/b.json", b"1") and not store.create("a/b.json", b"2")
        assert store.read("a/b.json") == b"1"
        store.write("a/b.json", b"3")
        assert store.read("a/b.json") == b"3"
    assert list(server.files) == ["bucket/newsletter-sender/a/b.json"]
    assert server.kinds == ["application/json"] * 2


def test_failures_name_the_file_and_nothing_else() -> None:
    server = FakeStorage()
    store = _supabase(server)
    server.status = 404
    assert store.read("a.md") is None
    server.status = 500
    with pytest.raises(StoreError, match="reading a.md returned 500"):
        store.read("a.md")
    with pytest.raises(StoreError, match="saving a.md returned 500"):
        store.write("a.md", b"")

    def gone(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("secret detail")

    with pytest.raises(StoreError, match="did not answer: ConnectError$"):
        _supabase(gone).read("a.md")
