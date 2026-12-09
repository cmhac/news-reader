import json

import httpx
import pytest
from news_reader_contracts.generated.feed_kind_schema import FeedKind
from news_reader_contracts.generated.feed_schema import Feed
from news_reader_contracts.generated.source_schema import Source
from source_admin.catalogue import CatalogueError, ConfigError
from source_admin.postgrest import PostgrestCatalogue

KEY = "test-secret-key-123"
SID = "11111111-1111-1111-1111-111111111111"
FID = "22222222-2222-2222-2222-222222222222"
SRC_ROW = {
    "id": SID,
    "slug": "ex",
    "name": "Ex",
    "homepage_url": "https://ex.com/",
    "domain": "ex.com",
    "paywalled": True,
    "active": True,
    "created_at": "2026-12-08T15:01:02.123456+00:00",
}
FEED_ROW = {
    "id": FID,
    "source_id": SID,
    "kind": "rss",
    "url": "https://ex.com/f",
    "active": True,
    "poll_interval_seconds": 300,
    "next_poll_at": None,
    "etag": None,
    "last_modified": None,
    "last_success_at": None,
    "last_item_at": None,
    "consecutive_failures": 2,
    "created_at": "2026-12-08T15:01:02.123456+00:00",
}


def catalogue(handler: object) -> tuple[PostgrestCatalogue, list[httpx.Request]]:
    seen: list[httpx.Request] = []

    def wrapped(req: httpx.Request) -> httpx.Response:
        seen.append(req)
        return handler(req)  # type: ignore[operator, no-any-return]

    client = httpx.Client(transport=httpx.MockTransport(wrapped))
    return PostgrestCatalogue("https://proj.supabase.co/", KEY, client), seen


def test_from_env_requires_both_names_and_never_echoes_values() -> None:
    with pytest.raises(ConfigError) as exc:
        PostgrestCatalogue.from_env({"SUPABASE_URL": "https://x"})
    assert "SUPABASE_SERVICE_ROLE_KEY" in str(exc.value) and "SUPABASE_URL" not in str(exc.value)
    with pytest.raises(ConfigError, match="SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY"):
        PostgrestCatalogue.from_env({})
    ok = PostgrestCatalogue.from_env(
        {"SUPABASE_URL": "https://x", "SUPABASE_SERVICE_ROLE_KEY": KEY}
    )
    assert isinstance(ok, PostgrestCatalogue)


def test_from_env_reads_process_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUPABASE_URL", "https://x")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", KEY)
    assert isinstance(PostgrestCatalogue.from_env(), PostgrestCatalogue)


def test_reads() -> None:
    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path.endswith("/sources"):
            return httpx.Response(200, json=[SRC_ROW])
        return httpx.Response(200, json=[FEED_ROW])

    cat, seen = catalogue(handler)
    assert cat.list_sources()[0].slug == "ex"
    assert cat.get_source("ex") is not None
    assert cat.list_feeds(SID)[0].consecutive_failures == 2
    assert seen[0].headers["apikey"] == KEY and seen[0].headers["authorization"] == f"Bearer {KEY}"
    assert seen[1].url.params["slug"] == "eq.ex"
    assert seen[2].url.params["source_id"] == f"eq.{SID}"


def test_get_source_missing() -> None:
    cat, _ = catalogue(lambda r: httpx.Response(200, json=[]))
    assert cat.get_source("nope") is None


def test_upserts_send_only_owned_columns() -> None:
    def handler(req: httpx.Request) -> httpx.Response:
        row = SRC_ROW if req.url.path.endswith("/sources") else FEED_ROW
        return httpx.Response(201, json=[row])

    cat, seen = catalogue(handler)
    cat.upsert_source(
        Source(
            slug="ex", name="Ex", homepage_url="https://ex.com/", domain="ex.com", paywalled=True
        )
    )
    cat.upsert_feed(Feed(source_id=SID, kind=FeedKind.rss, url="https://ex.com/f"))
    src_body, feed_body = (json.loads(r.content) for r in seen)
    assert set(src_body) == {"slug", "name", "homepage_url", "domain", "paywalled", "active"}
    assert set(feed_body) == {"source_id", "kind", "url", "active", "poll_interval_seconds"}
    assert feed_body["poll_interval_seconds"] == 300 and src_body["active"] is True
    assert seen[0].url.params["on_conflict"] == "slug"
    assert seen[1].url.params["on_conflict"] == "source_id,url"
    assert "merge-duplicates" in seen[0].headers["prefer"]


def test_deletes_and_item_count() -> None:
    def handler(req: httpx.Request) -> httpx.Response:
        if req.method == "GET":
            return httpx.Response(206, json=[{"id": "x"}], headers={"content-range": "0-0/42"})
        return httpx.Response(204)

    cat, seen = catalogue(handler)
    cat.delete_source(SID)
    cat.delete_feed(FID)
    assert cat.count_items(SID) == 42
    assert seen[0].method == "DELETE" and seen[0].url.params["id"] == f"eq.{SID}"
    assert seen[2].headers["prefer"] == "count=exact"
    empty, _ = catalogue(lambda r: httpx.Response(200, json=[]))
    assert empty.count_items(SID) == 0


def test_errors_never_leak_the_key() -> None:
    cat, _ = catalogue(lambda r: httpx.Response(401, json={"message": KEY}))
    with pytest.raises(CatalogueError) as exc:
        cat.list_sources()
    assert "HTTP 401" in str(exc.value) and KEY not in str(exc.value)

    def down(req: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route")

    cat2, _ = catalogue(down)
    with pytest.raises(CatalogueError, match="could not reach"):
        cat2.list_sources()


def test_default_client_is_created() -> None:
    assert PostgrestCatalogue("https://x", KEY)._http is not None
