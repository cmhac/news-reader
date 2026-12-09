# Data model: Ingest contract update

No new tables. Three column changes and two functions.

| Table | Column | Type | Rules |
| --- | --- | --- | --- |
| `newsletter_senders` | `always_load_remote_images` | boolean, not null, default false | Owning reader may update it (column grant); schema property optional |
| `gmail_accounts` | `needs_reconnect_since` | timestamptz, null | Service role writes; owning reader reads; cleared by `save_google_refresh_token` |

Schemas: `newsletter-sender` and `gmail-account` go to `x-version` 1.1.0 (added optional properties are non-breaking); `packages/contracts/VERSION` 1.0.0 to 1.1.0.

Functions are described in [contracts/sql-functions.md](contracts/sql-functions.md).

## State: enrichment queue entry (unchanged columns)

`pending` or `failed` (due when `next_attempt_at <= now()`) → claim → `processing` (`next_attempt_at` = lease expiry) → worker sets `done`, `failed` with a retry time, or lets the lease lapse, after which the entry is due again as `processing`.
