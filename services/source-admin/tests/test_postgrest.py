"""The real catalogue against a mocked PostgREST: requests it sends and errors it reports."""

from __future__ import annotations

import json
from collections.abc import Callable

import httpx
import pytest
from news_reader_contracts.generated.account_evidence_schema import AccountEvidence
from news_reader_contracts.generated.source_account_schema import SourceAccount
from news_reader_contracts.generated.source_schema import Source
from source_admin.catalogue import CatalogueError, ConfigError
from source_admin.postgrest import PostgrestCatalogue

from tests.fakes import WAPO

KEY = "service-role-key-for-tests"
SOURCE_ID = "11111111-1111-4111-8111-111111111111"
ACCOUNT_ID = "22222222-2222-4222-8222-222222222222"
SOURCE_ROW = {
    "id": SOURCE_ID,
    "slug": "wapo",
    "name": "The Washington Post",
    "homepage_url": "https://www.washingtonpost.com",
    "domain": "washingtonpost.com",
    "paywalled": True,
    "active": True,
    "created_at": "2026-12-09T22:00:00Z",
}
ACCOUNT_ROW = {
    "id": ACCOUNT_ID,
    "source_id": SOURCE_ID,
    "did": WAPO,
    "handle": "washingtonpost.com",
    "active": True,
    "evidence": "domain_handle",
    "checked_at": "2026-12-09T22:00:00Z",
}

Handler = Callable[[httpx.Request], httpx.Response]


def catalogue(handler: Handler) -> PostgrestCatalogue:
    client = httpx.Client(transport=httpx.MockTransport(handler))
    return PostgrestCatalogue("https://proj.supabase.co/", KEY, client)


def recorder(reply: httpx.Response) -> tuple[list[httpx.Request], Handler]:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return reply

    return seen, handler


def test_every_request_carries_the_key_and_the_rest_path() -> None:
    seen, handler = recorder(httpx.Response(200, json=[SOURCE_ROW]))
    sources = catalogue(handler).list_sources()
    assert [s.slug for s in sources] == ["wapo"]
    request = seen[0]
    assert request.url.path == "/rest/v1/sources"
    assert request.url.params["order"] == "slug"
    assert request.headers["apikey"] == KEY
    assert request.headers["authorization"] == f"Bearer {KEY}"


def test_get_source_returns_the_row_or_none() -> None:
    seen, handler = recorder(httpx.Response(200, json=[SOURCE_ROW]))
    found = catalogue(handler).get_source("wapo")
    assert found is not None and found.id == SOURCE_ID
    assert seen[0].url.params["slug"] == "eq.wapo"
    _, empty = recorder(httpx.Response(200, json=[]))
    assert catalogue(empty).get_source("nope") is None


@pytest.mark.parametrize(("active", "sent"), [(None, True), (False, False)])
def test_upsert_source_merges_on_slug(active: bool | None, sent: bool) -> None:
    seen, handler = recorder(httpx.Response(201, json=[SOURCE_ROW]))
    source = Source.model_validate({**SOURCE_ROW, "active": active})
    stored = catalogue(handler).upsert_source(source)
    assert stored.id == SOURCE_ID
    request = seen[0]
    assert request.method == "POST"
    assert request.url.params["on_conflict"] == "slug"
    assert request.headers["prefer"] == "resolution=merge-duplicates,return=representation"
    body = json.loads(request.content)
    assert body == {
        "slug": "wapo",
        "name": "The Washington Post",
        "homepage_url": "https://www.washingtonpost.com",
        "domain": "washingtonpost.com",
        "paywalled": True,
        "active": sent,
    }


def test_delete_source_filters_by_id() -> None:
    seen, handler = recorder(httpx.Response(204))
    catalogue(handler).delete_source(SOURCE_ID)
    assert seen[0].method == "DELETE"
    assert seen[0].url.params["id"] == f"eq.{SOURCE_ID}"


@pytest.mark.parametrize(
    ("headers", "count"),
    [({"content-range": "0-0/42"}, 42), ({"content-range": "*/0"}, 0), ({}, 0)],
)
def test_count_items_reads_the_content_range(headers: dict[str, str], count: int) -> None:
    seen, handler = recorder(httpx.Response(200, json=[], headers=headers))
    assert catalogue(handler).count_items(SOURCE_ID) == count
    assert seen[0].headers["prefer"] == "count=exact"
    assert seen[0].url.params["source_id"] == f"eq.{SOURCE_ID}"


def test_list_accounts_for_all_sources_or_one() -> None:
    seen, handler = recorder(httpx.Response(200, json=[ACCOUNT_ROW]))
    cat = catalogue(handler)
    assert [a.did for a in cat.list_accounts()] == [WAPO]
    assert [a.did for a in cat.list_accounts(SOURCE_ID)] == [WAPO]
    assert seen[0].url.path == "/rest/v1/source_accounts"
    assert "source_id" not in seen[0].url.params
    assert seen[1].url.params["source_id"] == f"eq.{SOURCE_ID}"


@pytest.mark.parametrize(("active", "sent"), [(None, True), (False, False)])
def test_insert_account_sends_only_the_columns_the_tool_owns(
    active: bool | None, sent: bool
) -> None:
    seen, handler = recorder(httpx.Response(201, json=[ACCOUNT_ROW]))
    account = SourceAccount.model_validate(
        {**ACCOUNT_ROW, "active": active, "read_through": "2026-12-09T21:00:00Z"}
    )
    stored = catalogue(handler).insert_account(account)
    assert stored.id == ACCOUNT_ID
    assert seen[0].headers["prefer"] == "return=representation"
    assert json.loads(seen[0].content) == {
        "source_id": SOURCE_ID,
        "did": WAPO,
        "handle": "washingtonpost.com",
        "active": sent,
        "evidence": "domain_handle",
        "checked_at": "2026-12-09T22:00:00Z",
    }


def test_update_account_patches_owned_columns_by_id() -> None:
    seen, handler = recorder(httpx.Response(204))
    catalogue(handler).update_account(
        ACCOUNT_ID, {"active": False, "evidence": AccountEvidence.bluesky_verified}
    )
    assert seen[0].method == "PATCH"
    assert seen[0].url.params["id"] == f"eq.{ACCOUNT_ID}"
    assert json.loads(seen[0].content) == {"active": False, "evidence": "bluesky_verified"}


def test_update_account_refuses_reading_health_columns() -> None:
    seen, handler = recorder(httpx.Response(204))
    with pytest.raises(CatalogueError, match="does not write read_through"):
        catalogue(handler).update_account(ACCOUNT_ID, {"read_through": None})
    assert seen == []


def test_delete_account_filters_by_id() -> None:
    seen, handler = recorder(httpx.Response(204))
    catalogue(handler).delete_account(ACCOUNT_ID)
    assert seen[0].method == "DELETE"
    assert seen[0].url.path == "/rest/v1/source_accounts"
    assert seen[0].url.params["id"] == f"eq.{ACCOUNT_ID}"


def test_a_refusal_names_the_status_and_never_the_key() -> None:
    _, handler = recorder(httpx.Response(401, json={"message": f"bad key {KEY}"}))
    with pytest.raises(CatalogueError) as caught:
        catalogue(handler).list_sources()
    assert "HTTP 401" in str(caught.value)
    assert KEY not in str(caught.value)


def test_a_network_failure_names_only_the_error_type() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError(f"cannot connect with {KEY}", request=request)

    with pytest.raises(CatalogueError) as caught:
        catalogue(handler).list_accounts()
    assert str(caught.value) == "could not reach the database: ConnectError"


def test_from_env_reads_the_url_and_key() -> None:
    seen, handler = recorder(httpx.Response(200, json=[]))
    client = httpx.Client(transport=httpx.MockTransport(handler))
    env = {"SUPABASE_URL": "https://proj.supabase.co", "SUPABASE_SERVICE_ROLE_KEY": KEY}
    assert PostgrestCatalogue.from_env(env, client).list_sources() == []
    assert seen[0].url.host == "proj.supabase.co"


@pytest.mark.parametrize(
    ("env", "named"),
    [
        ({}, "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY"),
        ({"SUPABASE_URL": "https://proj.supabase.co"}, "SUPABASE_SERVICE_ROLE_KEY"),
        ({"SUPABASE_SERVICE_ROLE_KEY": KEY, "SUPABASE_URL": ""}, "SUPABASE_URL"),
    ],
)
def test_from_env_names_what_is_missing_without_values(env: dict[str, str], named: str) -> None:
    with pytest.raises(ConfigError) as caught:
        PostgrestCatalogue.from_env(env)
    assert f"set {named} in your shell" in str(caught.value)
    assert KEY not in str(caught.value)


def test_from_env_defaults_to_the_process_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUPABASE_URL", "https://proj.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", KEY)
    assert isinstance(PostgrestCatalogue.from_env(), PostgrestCatalogue)
