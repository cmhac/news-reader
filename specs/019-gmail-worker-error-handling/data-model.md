# Data model: Gmail worker error handling

No tables, columns or contract types change.

## GmailErrorDetail (in memory, new)

| Field | Meaning |
|---|---|
| kind | `profile`, `list`, `history`, `message`, `attachment` |
| status | HTTP status, or 0 for a transport failure |
| reason | Google's `error.errors[0].reason`, or `error.status`, or empty |
| message | Google's `error.message`, or a body excerpt, or "no body" |

Rendered as `gmail <kind> <status> <reason>: <message>`, at most 500 characters. Never includes tokens, headers or mail content.

## ReaderStats (existing, extended)

Adds `skipped_errors`, the messages or images skipped because Gmail refused them. Created by the runner and passed into `sync_reader`, so counts survive a stop.

## Reader position (existing)

`gmail_accounts.history_id` keeps its two forms: a Gmail history id, or `w:<ms>` (a received-time marker). New rule: on a stop after progress, it is set to `w:<last handled ms>` and never moved backward.
