"""The real catalogue: Supabase PostgREST with the operator's service key.

The key comes only from the environment and never appears in messages. Writes send only
the columns this tool owns, so the ingest pass's reading health is never touched.
"""

from __future__ import annotations

import os
from collections.abc import Mapping
from typing import Any

import httpx
from news_reader_contracts.generated.source_account_schema import SourceAccount
from news_reader_contracts.generated.source_schema import Source

from .catalogue import CatalogueError, ConfigError, owned

URL_VAR = "SUPABASE_URL"
KEY_VAR = "SUPABASE_SERVICE_ROLE_KEY"


class PostgrestCatalogue:
    def __init__(self, base_url: str, key: str, client: httpx.Client | None = None) -> None:
        self._http = client or httpx.Client(timeout=30.0)
        self._base = base_url.rstrip("/") + "/rest/v1"
        self._headers = {"apikey": key, "Authorization": f"Bearer {key}"}

    @classmethod
    def from_env(
        cls, env: Mapping[str, str] | None = None, client: httpx.Client | None = None
    ) -> PostgrestCatalogue:
        source = os.environ if env is None else env
        missing = [v for v in (URL_VAR, KEY_VAR) if not source.get(v)]
        if missing:
            raise ConfigError(
                f"set {' and '.join(missing)} in your shell (the dev project's URL and service "
                "role key; never put them in the repo) and run again"
            )
        return cls(source[URL_VAR], source[KEY_VAR], client)

    def _call(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, str] | None = None,
        body: Any = None,
        prefer: str | None = None,
    ) -> httpx.Response:
        headers = dict(self._headers)
        if prefer:
            headers["Prefer"] = prefer
        try:
            response = self._http.request(
                method, f"{self._base}/{path}", params=params, json=body, headers=headers
            )
        except httpx.HTTPError as exc:
            raise CatalogueError(f"could not reach the database: {type(exc).__name__}") from exc
        if response.status_code >= 400:
            raise CatalogueError(f"database refused {method} {path}: HTTP {response.status_code}")
        return response

    def list_sources(self) -> list[Source]:
        rows = self._call("GET", "sources", params={"select": "*", "order": "slug"}).json()
        return [Source.model_validate(r) for r in rows]

    def get_source(self, slug: str) -> Source | None:
        rows = self._call("GET", "sources", params={"select": "*", "slug": f"eq.{slug}"}).json()
        return Source.model_validate(rows[0]) if rows else None

    def upsert_source(self, source: Source) -> Source:
        body = {
            "slug": source.slug,
            "name": source.name,
            "homepage_url": source.homepage_url,
            "domain": source.domain,
            "paywalled": source.paywalled,
            "active": True if source.active is None else source.active,
        }
        rows = self._call(
            "POST",
            "sources",
            params={"on_conflict": "slug"},
            body=body,
            prefer="resolution=merge-duplicates,return=representation",
        ).json()
        return Source.model_validate(rows[0])

    def delete_source(self, source_id: str) -> None:
        self._call("DELETE", "sources", params={"id": f"eq.{source_id}"})

    def count_items(self, source_id: str) -> int:
        response = self._call(
            "GET",
            "items",
            params={"select": "id", "source_id": f"eq.{source_id}"},
            prefer="count=exact",
        )
        # Content-Range looks like "0-0/42" or "*/0".
        return int(response.headers.get("content-range", "*/0").rsplit("/", 1)[-1])

    def list_accounts(self, source_id: str | None = None) -> list[SourceAccount]:
        params = {"select": "*", "order": "handle"}
        if source_id is not None:
            params["source_id"] = f"eq.{source_id}"
        rows = self._call("GET", "source_accounts", params=params).json()
        return [SourceAccount.model_validate(r) for r in rows]

    def insert_account(self, account: SourceAccount) -> SourceAccount:
        body = {
            "source_id": account.source_id,
            "did": account.did,
            "handle": account.handle,
            "active": True if account.active is None else account.active,
            "evidence": account.evidence.value,
            "checked_at": account.checked_at,
        }
        rows = self._call(
            "POST", "source_accounts", body=body, prefer="return=representation"
        ).json()
        return SourceAccount.model_validate(rows[0])

    def update_account(self, account_id: str, changes: dict[str, Any]) -> None:
        self._call(
            "PATCH", "source_accounts", params={"id": f"eq.{account_id}"}, body=owned(changes)
        )

    def delete_account(self, account_id: str) -> None:
        self._call("DELETE", "source_accounts", params={"id": f"eq.{account_id}"})
