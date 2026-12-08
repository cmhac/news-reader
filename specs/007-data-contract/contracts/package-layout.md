# Contract: what each package exposes

## `@news-reader/contracts` (TypeScript, `packages/contracts`)

- `schemas/*.schema.json`: the source of truth. File name is the shape name (`item-news.schema.json`). Each has `$id`, `title`, `x-version`; table-backed ones have `x-db.table`.
- `VERSION`: contract version `MAJOR.MINOR.PATCH`; bumped with every schema change.
- `src/generated/*.ts`: generated types, one file per schema plus `index.ts`. Never edited by hand.
- `src/validate.ts`: `validate<Name>(value: unknown): { ok: true; value: T } | { ok: false; errors: string[] }` for every schema, built from the same schemas by Ajv (2020-12, strict mode, formats on).
- `fixtures/manifest.json`: `[{ "file": "valid/item-news-minimal.json", "schema": "item-news", "expect": "valid" }, ...]`.

## `news-reader-contracts` (Python, `packages/contracts-py`)

- `news_reader_contracts.generated`: Pydantic v2 models, one module per schema, never edited by hand.
- Nothing else. Hand-written helpers live in worker-core.

## `news-reader-worker-core` (Python, `packages/worker-core`)

Interfaces file `interfaces.py` (guarded by `contract-guard`):

```python
class FetchTarget(Protocol): ...            # what to fetch: id, url, kind, conditional-request state
class FetchResult:                          # items: list[RawItem]; not_modified: bool; etag; last_modified; http_status
class Fetcher(Protocol):
    async def fetch(self, target: FetchTarget) -> FetchResult: ...
class RunLogger(Protocol):
    async def start_run(self, service: Service, instance: str) -> UUID: ...
    async def log_feed_run(self, run_id: UUID, entry: FeedRunEntry) -> None: ...
    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None: ...
class ErrorHandler(Protocol):
    async def handle(self, service: Service, error: BaseException) -> PipelineErrorRecord: ...
```

`convert.py` holds `to_item(raw: RawItem, context: ItemContext) -> Item`, a pure function that sets `first_seen_at`, computes `feed_time` the same way the database does, and raises `ConversionError` (listing the failing fields) when the result would not validate. Types named above (`RawItem`, `FeedRunEntry`, `RunSummary`, `PipelineErrorRecord`, `Item`) come from `news_reader_contracts`; worker-core defines none of them again.

## Database

Migrations under `supabase/migrations`, one per concern: extensions and enums; catalogue; items and triggers; reader-owned tables and policies; Vault and token functions; newsletter data and storage; queues, runs and errors; claim functions; feed view; grants and advisors fixes. The data model file lists every column.
