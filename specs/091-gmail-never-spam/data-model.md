# Data model: Never touch Gmail spam

No tables, columns, contract schemas or worker-core interfaces change.

## Out-of-bounds rule (code constant, not stored)

| Field | Value | Used by |
| --- | --- | --- |
| labels | `SPAM`, `TRASH`, `SENT` | worker: skip a listed message before reading it |
| query | `-in:spam -in:trash -in:sent -from:me` | worker 30-day catch-up and backlog listing; client first pass and quick fetch |

Source of truth for tests: `services/gmail/newsletters/tests/fixtures/out-of-bounds.json`.
