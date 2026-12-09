/* eslint-disable */
/**
 * Generated from packages/contracts/schemas. DO NOT EDIT BY HAND.
 * Run `pnpm gate contracts --write` to regenerate.
 */
export const schemas = {
  "account-evidence": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/account-evidence.schema.json",
    "title": "AccountEvidence",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "domain_handle",
      "bluesky_verified",
      "unverified"
    ]
  },
  "account-run-status": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/account-run-status.schema.json",
    "title": "AccountRunStatus",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "ok",
      "error",
      "handle_mismatch"
    ]
  },
  "account-run": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/account-run.schema.json",
    "title": "AccountRun",
    "x-version": "1.0.0",
    "description": "One account's outcome in one ingest pass.",
    "x-db": {
      "table": "account_runs"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "account_id",
      "started_at",
      "finished_at",
      "status"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "account_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "worker_run_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "started_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "finished_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "status": {
        "$ref": "account-run-status.schema.json"
      },
      "http_status": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 100,
        "maximum": 599
      },
      "posts_seen": {
        "type": "integer",
        "minimum": 0
      },
      "items_created": {
        "type": "integer",
        "minimum": 0
      },
      "items_updated": {
        "type": "integer",
        "minimum": 0
      },
      "posts_recorded": {
        "type": "integer",
        "minimum": 0
      },
      "skipped": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "repost": {
            "type": "integer",
            "minimum": 0
          },
          "reply": {
            "type": "integer",
            "minimum": 0
          },
          "no_link": {
            "type": "integer",
            "minimum": 0
          },
          "no_link_card": {
            "type": "integer",
            "minimum": 0
          },
          "invalid_card": {
            "type": "integer",
            "minimum": 0
          },
          "off_domain": {
            "type": "integer",
            "minimum": 0
          },
          "unresolved_link": {
            "type": "integer",
            "minimum": 0
          }
        }
      },
      "latency_ms": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "error_message": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 2000
      }
    }
  },
  "bluesky-account": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/bluesky-account.schema.json",
    "title": "BlueskyAccount",
    "x-version": "1.0.0",
    "x-db": {
      "table": "bluesky_accounts"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "handle",
      "did"
    ],
    "properties": {
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "handle": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253
      },
      "did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+"
      },
      "last_follow_sync_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "bluesky-embed": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/bluesky-embed.schema.json",
    "title": "BlueskyEmbed",
    "x-version": "1.0.0",
    "type": "object",
    "additionalProperties": false,
    "required": [
      "kind",
      "uri"
    ],
    "properties": {
      "kind": {
        "$ref": "embed-kind.schema.json"
      },
      "uri": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      "title": {
        "type": "string",
        "minLength": 1,
        "maxLength": 500
      },
      "thumb_url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      }
    }
  },
  "bluesky-follow": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/bluesky-follow.schema.json",
    "title": "BlueskyFollow",
    "x-version": "1.0.0",
    "x-db": {
      "table": "bluesky_follows"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "did",
      "handle"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+"
      },
      "handle": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253
      },
      "display_name": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 200
      },
      "avatar_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "selected": {
        "type": "boolean"
      },
      "next_poll_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "last_post_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "last_polled_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "consecutive_failures": {
        "type": "integer",
        "minimum": 0
      }
    }
  },
  "embed-kind": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/embed-kind.schema.json",
    "title": "EmbedKind",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "external",
      "images",
      "record",
      "video"
    ]
  },
  "enrichment-kind": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/enrichment-kind.schema.json",
    "title": "EnrichmentKind",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "open_graph"
    ]
  },
  "enrichment-queue-entry": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/enrichment-queue-entry.schema.json",
    "title": "EnrichmentQueueEntry",
    "x-version": "1.0.0",
    "x-db": {
      "table": "enrichment_queue"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "kind",
      "domain"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "kind": {
        "$ref": "enrichment-kind.schema.json"
      },
      "domain": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253
      },
      "status": {
        "$ref": "enrichment-status.schema.json"
      },
      "attempts": {
        "type": "integer",
        "minimum": 0
      },
      "next_attempt_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "last_error": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 2000
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "enrichment-status": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/enrichment-status.schema.json",
    "title": "EnrichmentStatus",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "pending",
      "processing",
      "done",
      "failed"
    ]
  },
  "error-triage-status": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/error-triage-status.schema.json",
    "title": "ErrorTriageStatus",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "new",
      "triaged",
      "pr_open",
      "fixed",
      "ignored",
      "reopened"
    ]
  },
  "feed-entry": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/feed-entry.schema.json",
    "title": "FeedEntry",
    "x-version": "1.0.0",
    "description": "One row of the per-reader feed view: the sort key, the item and the reader's read state.",
    "type": "object",
    "required": [
      "id",
      "feed_time",
      "item",
      "is_read",
      "read_at"
    ],
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string",
        "maxLength": 36,
        "pattern": "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
      },
      "feed_time": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "item": {
        "$ref": "item.schema.json"
      },
      "is_read": {
        "type": "boolean"
      },
      "read_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "feed-kind": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/feed-kind.schema.json",
    "title": "FeedKind",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "rss",
      "atom",
      "sitemap",
      "api"
    ]
  },
  "feed-run-status": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/feed-run-status.schema.json",
    "title": "FeedRunStatus",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "success",
      "not_modified",
      "error",
      "timeout"
    ]
  },
  "feed-run": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/feed-run.schema.json",
    "title": "FeedRun",
    "x-version": "1.0.0",
    "x-db": {
      "table": "feed_runs"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "feed_id",
      "started_at",
      "finished_at",
      "status",
      "item_count",
      "new_item_count",
      "latency_ms"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "feed_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "worker_run_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "started_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "finished_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "status": {
        "$ref": "feed-run-status.schema.json"
      },
      "http_status": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 100,
        "maximum": 599
      },
      "item_count": {
        "type": "integer",
        "minimum": 0
      },
      "new_item_count": {
        "type": "integer",
        "minimum": 0
      },
      "latency_ms": {
        "type": "integer",
        "minimum": 0
      },
      "error_message": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 2000
      }
    }
  },
  "feed": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/feed.schema.json",
    "title": "Feed",
    "x-version": "1.0.0",
    "x-db": {
      "table": "feeds"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "source_id",
      "kind",
      "url"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "kind": {
        "$ref": "feed-kind.schema.json"
      },
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "active": {
        "type": "boolean"
      },
      "poll_interval_seconds": {
        "type": "integer",
        "minimum": 60
      },
      "next_poll_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "etag": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0
      },
      "last_modified": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0
      },
      "last_success_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "last_item_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "consecutive_failures": {
        "type": "integer",
        "minimum": 0
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "gmail-account": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/gmail-account.schema.json",
    "title": "GmailAccount",
    "x-version": "1.1.0",
    "x-db": {
      "table": "gmail_accounts"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "email"
    ],
    "properties": {
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "email": {
        "type": "string",
        "maxLength": 320,
        "pattern": "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"
      },
      "history_id": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1
      },
      "watch_expires_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "connected_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "last_sync_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "needs_reconnect_since": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "google-token": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/google-token.schema.json",
    "title": "GoogleToken",
    "x-version": "1.0.0",
    "description": "Metadata only. The refresh token lives in Vault and is never part of any schema.",
    "x-db": {
      "table": "google_tokens"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "vault_secret_id",
      "scopes"
    ],
    "properties": {
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "vault_secret_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "scopes": {
        "type": "array",
        "items": {
          "type": "string",
          "minLength": 1
        },
        "minItems": 1
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "updated_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "item-bluesky-repost": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-bluesky-repost.schema.json",
    "title": "ItemBlueskyRepost",
    "x-version": "1.0.0",
    "description": "A repost shown with a label. author_* is the original author; reposter_* is the followed account that reposted. via_did is derived by the database: the reposter.",
    "x-db": {
      "table": "items"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "platform",
      "external_id",
      "url",
      "title",
      "first_seen_at",
      "feed_time",
      "author_did",
      "author_handle",
      "post_kind",
      "reposter_did",
      "reposter_handle"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "platform": {
        "const": "bluesky"
      },
      "external_id": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "title": {
        "type": "string",
        "minLength": 1,
        "maxLength": 3000
      },
      "description": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 1000
      },
      "image_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "published_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "first_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "feed_time": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "author_did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+"
      },
      "author_handle": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253
      },
      "embed": {
        "oneOf": [
          {
            "$ref": "bluesky-embed.schema.json"
          },
          {
            "type": "null"
          }
        ]
      },
      "via_did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+",
        "readOnly": true
      },
      "post_kind": {
        "const": "repost"
      },
      "reposter_did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+"
      },
      "reposter_handle": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253
      }
    }
  },
  "item-bluesky": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-bluesky.schema.json",
    "title": "ItemBluesky",
    "x-version": "1.0.0",
    "description": "An original or quote Bluesky post. title holds the post text. via_did is derived by the database: the author.",
    "x-db": {
      "table": "items"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "platform",
      "external_id",
      "url",
      "title",
      "first_seen_at",
      "feed_time",
      "author_did",
      "author_handle",
      "post_kind"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "platform": {
        "const": "bluesky"
      },
      "external_id": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "title": {
        "type": "string",
        "minLength": 1,
        "maxLength": 3000
      },
      "description": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 1000
      },
      "image_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "published_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "first_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "feed_time": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "author_did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+"
      },
      "author_handle": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253
      },
      "embed": {
        "oneOf": [
          {
            "$ref": "bluesky-embed.schema.json"
          },
          {
            "type": "null"
          }
        ]
      },
      "via_did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+",
        "readOnly": true
      },
      "post_kind": {
        "enum": [
          "original",
          "quote"
        ]
      },
      "reposter_did": {
        "type": "null"
      },
      "reposter_handle": {
        "type": "null"
      }
    }
  },
  "item-news": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-news.schema.json",
    "title": "ItemNews",
    "x-version": "1.0.0",
    "description": "A news item. Shared by all readers; owner, sender and Bluesky fields do not exist.",
    "x-db": {
      "table": "items"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "platform",
      "external_id",
      "url",
      "title",
      "first_seen_at",
      "feed_time",
      "source_id"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "platform": {
        "const": "news"
      },
      "external_id": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "title": {
        "type": "string",
        "minLength": 1,
        "maxLength": 3000
      },
      "description": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 1000
      },
      "image_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "published_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "first_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "feed_time": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "feed_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      }
    }
  },
  "item-newsletter": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-newsletter.schema.json",
    "title": "ItemNewsletter",
    "x-version": "1.0.0",
    "description": "A newsletter item. Belongs to one reader (owner_id) and one approved sender.",
    "x-db": {
      "table": "items"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "platform",
      "external_id",
      "url",
      "title",
      "first_seen_at",
      "feed_time",
      "owner_id",
      "sender_id"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "platform": {
        "const": "newsletter"
      },
      "external_id": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "title": {
        "type": "string",
        "minLength": 1,
        "maxLength": 3000
      },
      "description": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 1000
      },
      "image_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "published_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "first_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "feed_time": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "sender_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      }
    }
  },
  "item-post": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-post.schema.json",
    "title": "ItemPost",
    "x-version": "1.0.0",
    "description": "A Bluesky post that shared a news item, with its engagement counts when last read.",
    "x-db": {
      "table": "item_posts"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "author_did",
      "uri",
      "posted_at",
      "text",
      "counts_read_at"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "account_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "author_did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+"
      },
      "uri": {
        "type": "string",
        "maxLength": 300,
        "pattern": "^at://did:[a-z0-9]+:[^/\\s]+/app\\.bsky\\.feed\\.post/[^/\\s]+$"
      },
      "posted_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "text": {
        "type": "string",
        "minLength": 0,
        "maxLength": 3000
      },
      "like_count": {
        "type": "integer",
        "minimum": 0
      },
      "repost_count": {
        "type": "integer",
        "minimum": 0
      },
      "reply_count": {
        "type": "integer",
        "minimum": 0
      },
      "quote_count": {
        "type": "integer",
        "minimum": 0
      },
      "counts_read_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "item": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item.schema.json",
    "title": "Item",
    "x-version": "1.0.0",
    "description": "Any item, discriminated by platform.",
    "oneOf": [
      {
        "$ref": "item-news.schema.json"
      },
      {
        "$ref": "item-newsletter.schema.json"
      },
      {
        "$ref": "item-bluesky.schema.json"
      },
      {
        "$ref": "item-bluesky-repost.schema.json"
      }
    ]
  },
  "newsletter-body": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/newsletter-body.schema.json",
    "title": "NewsletterBody",
    "x-version": "1.0.0",
    "x-db": {
      "table": "newsletter_bodies"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "owner_id",
      "html",
      "size_bytes"
    ],
    "properties": {
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "html": {
        "type": "string",
        "minLength": 1
      },
      "size_bytes": {
        "type": "integer",
        "minimum": 0
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "newsletter-image": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/newsletter-image.schema.json",
    "title": "NewsletterImage",
    "x-version": "1.0.0",
    "x-db": {
      "table": "newsletter_images"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "owner_id",
      "storage_path",
      "content_type",
      "size_bytes"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "storage_path": {
        "type": "string",
        "minLength": 1,
        "maxLength": 1024
      },
      "content_id": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0
      },
      "content_type": {
        "type": "string",
        "minLength": 1,
        "maxLength": 255
      },
      "size_bytes": {
        "type": "integer",
        "minimum": 0
      }
    }
  },
  "newsletter-sender": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/newsletter-sender.schema.json",
    "title": "NewsletterSender",
    "x-version": "1.1.0",
    "x-db": {
      "table": "newsletter_senders"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "address",
      "detected_as"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "address": {
        "type": "string",
        "maxLength": 320,
        "pattern": "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"
      },
      "display_name": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 200
      },
      "detected_as": {
        "$ref": "sender-detected-as.schema.json"
      },
      "status": {
        "$ref": "sender-status.schema.json"
      },
      "first_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "decided_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "always_load_remote_images": {
        "type": "boolean"
      }
    }
  },
  "pending-post": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/pending-post.schema.json",
    "title": "PendingPost",
    "x-version": "1.0.0",
    "description": "A post whose short link could not be resolved yet; retried for up to 24 hours.",
    "x-db": {
      "table": "pending_posts"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "uri",
      "account_id",
      "short_url"
    ],
    "properties": {
      "uri": {
        "type": "string",
        "maxLength": 300,
        "pattern": "^at://did:[a-z0-9]+:[^/\\s]+/app\\.bsky\\.feed\\.post/[^/\\s]+$"
      },
      "account_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "short_url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "first_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "attempts": {
        "type": "integer",
        "minimum": 1
      }
    }
  },
  "pipeline-error": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/pipeline-error.schema.json",
    "title": "PipelineError",
    "x-version": "1.0.0",
    "description": "fingerprint is the lowercase hex SHA-256 of service|error_type|top_frame, where top_frame is the first frame of our own code in the traceback without line numbers or values.",
    "x-db": {
      "table": "pipeline_errors"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "fingerprint",
      "service",
      "error_type",
      "top_frame",
      "message",
      "traceback"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "fingerprint": {
        "type": "string",
        "minLength": 64,
        "maxLength": 64,
        "pattern": "^[0-9a-f]{64}$"
      },
      "service": {
        "$ref": "service.schema.json"
      },
      "error_type": {
        "type": "string",
        "minLength": 1,
        "maxLength": 300
      },
      "top_frame": {
        "type": "string",
        "minLength": 1,
        "maxLength": 500
      },
      "message": {
        "type": "string",
        "minLength": 0,
        "maxLength": 2000
      },
      "traceback": {
        "type": "string",
        "minLength": 0,
        "maxLength": 60000
      },
      "occurrences": {
        "type": "integer",
        "minimum": 1
      },
      "first_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "last_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "last_fired_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "triage_status": {
        "$ref": "error-triage-status.schema.json"
      },
      "pr_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      }
    }
  },
  "platform": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/platform.schema.json",
    "title": "Platform",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "news",
      "newsletter",
      "bluesky"
    ]
  },
  "post-kind": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/post-kind.schema.json",
    "title": "PostKind",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "original",
      "quote",
      "repost"
    ]
  },
  "raw-item-bluesky": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/raw-item-bluesky.schema.json",
    "title": "RawItemBluesky",
    "x-version": "1.0.0",
    "type": "object",
    "additionalProperties": false,
    "required": [
      "platform",
      "external_id",
      "url",
      "title",
      "author_did",
      "author_handle",
      "post_kind"
    ],
    "properties": {
      "platform": {
        "const": "bluesky"
      },
      "external_id": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "title": {
        "type": "string",
        "minLength": 1,
        "maxLength": 3000
      },
      "description": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 1000
      },
      "image_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "published_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "author_did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+"
      },
      "author_handle": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253
      },
      "embed": {
        "oneOf": [
          {
            "$ref": "bluesky-embed.schema.json"
          },
          {
            "type": "null"
          }
        ]
      },
      "post_kind": {
        "$ref": "post-kind.schema.json"
      },
      "reposter_did": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+"
      },
      "reposter_handle": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 253
      }
    }
  },
  "raw-item-news": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/raw-item-news.schema.json",
    "title": "RawItemNews",
    "x-version": "1.0.0",
    "type": "object",
    "additionalProperties": false,
    "required": [
      "platform",
      "external_id",
      "url",
      "title"
    ],
    "properties": {
      "platform": {
        "const": "news"
      },
      "external_id": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "title": {
        "type": "string",
        "minLength": 1,
        "maxLength": 3000
      },
      "description": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 1000
      },
      "image_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "published_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "raw-item-newsletter": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/raw-item-newsletter.schema.json",
    "title": "RawItemNewsletter",
    "x-version": "1.0.0",
    "type": "object",
    "additionalProperties": false,
    "required": [
      "platform",
      "external_id",
      "url",
      "title",
      "sender_address",
      "html"
    ],
    "properties": {
      "platform": {
        "const": "newsletter"
      },
      "external_id": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "title": {
        "type": "string",
        "minLength": 1,
        "maxLength": 3000
      },
      "description": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 1000
      },
      "image_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "published_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "sender_address": {
        "type": "string",
        "maxLength": 320,
        "pattern": "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"
      },
      "html": {
        "type": "string",
        "minLength": 1
      }
    }
  },
  "raw-item": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/raw-item.schema.json",
    "title": "RawItem",
    "x-version": "1.0.0",
    "description": "What a fetcher returns before the item is stored. No ids, owner or times set by the pipeline.",
    "oneOf": [
      {
        "$ref": "raw-item-news.schema.json"
      },
      {
        "$ref": "raw-item-newsletter.schema.json"
      },
      {
        "$ref": "raw-item-bluesky.schema.json"
      }
    ]
  },
  "reader-item-state": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-item-state.schema.json",
    "title": "ReaderItemState",
    "x-version": "1.0.0",
    "x-db": {
      "table": "reader_item_state"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "item_id"
    ],
    "properties": {
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "read_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "reader-settings": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-settings.schema.json",
    "title": "ReaderSettings",
    "x-version": "1.0.0",
    "x-db": {
      "table": "reader_settings"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "theme"
    ],
    "properties": {
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "theme": {
        "$ref": "theme.schema.json"
      },
      "updated_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "reader-source": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-source.schema.json",
    "title": "ReaderSource",
    "x-version": "1.0.0",
    "x-db": {
      "table": "reader_sources"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "source_id"
    ],
    "properties": {
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "run-summary": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/run-summary.schema.json",
    "title": "RunSummary",
    "x-version": "1.0.0",
    "description": "What a worker reports when a run finishes.",
    "type": "object",
    "additionalProperties": false,
    "required": [
      "items_seen",
      "items_written",
      "error_summary"
    ],
    "properties": {
      "items_seen": {
        "type": "integer",
        "minimum": 0
      },
      "items_written": {
        "type": "integer",
        "minimum": 0
      },
      "error_summary": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 2000
      }
    }
  },
  "sender-detected-as": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/sender-detected-as.schema.json",
    "title": "SenderDetectedAs",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "substack",
      "beehiiv",
      "keyword",
      "other"
    ]
  },
  "sender-status": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/sender-status.schema.json",
    "title": "SenderStatus",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "pending",
      "approved",
      "rejected"
    ]
  },
  "service": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/service.schema.json",
    "title": "Service",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "news",
      "gmail",
      "bluesky",
      "admin"
    ]
  },
  "short-link": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/short-link.schema.json",
    "title": "ShortLink",
    "x-version": "1.0.0",
    "description": "A link-shortener address and the first non-shortener address it leads to.",
    "x-db": {
      "table": "short_links"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "url",
      "resolved_url"
    ],
    "properties": {
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "resolved_url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "resolved_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "source-account": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/source-account.schema.json",
    "title": "SourceAccount",
    "x-version": "1.0.0",
    "description": "A Bluesky account the news feed ingests for a source. The admin tool writes identity and active; the ingest pass writes the reading columns.",
    "x-db": {
      "table": "source_accounts"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "source_id",
      "did",
      "handle",
      "evidence",
      "checked_at"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "did": {
        "type": "string",
        "minLength": 1,
        "pattern": "^did:[a-z0-9]+:.+"
      },
      "handle": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253,
        "pattern": "^[a-z0-9.-]+$"
      },
      "active": {
        "type": "boolean"
      },
      "evidence": {
        "$ref": "account-evidence.schema.json"
      },
      "checked_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "handle_checked_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "handle_mismatch_since": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "read_through": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "next_read_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "last_success_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "last_item_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "consecutive_failures": {
        "type": "integer",
        "minimum": 0
      },
      "failure_reported": {
        "type": "boolean"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "source": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/source.schema.json",
    "title": "Source",
    "x-version": "1.0.0",
    "x-db": {
      "table": "sources"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "slug",
      "name",
      "homepage_url",
      "domain",
      "paywalled"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "slug": {
        "type": "string",
        "minLength": 1,
        "maxLength": 100,
        "pattern": "^[a-z0-9][a-z0-9-]*$"
      },
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 200
      },
      "homepage_url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "domain": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253
      },
      "paywalled": {
        "type": "boolean"
      },
      "active": {
        "type": "boolean"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "storage-cleanup-entry": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/storage-cleanup-entry.schema.json",
    "title": "StorageCleanupEntry",
    "x-version": "1.0.0",
    "x-db": {
      "table": "storage_cleanup"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "bucket",
      "path"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "bucket": {
        "type": "string",
        "minLength": 1,
        "maxLength": 100
      },
      "path": {
        "type": "string",
        "minLength": 1,
        "maxLength": 1024
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "done_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "theme": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/theme.schema.json",
    "title": "Theme",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "system",
      "light",
      "dark",
      "eink"
    ]
  },
  "worker-run-status": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/worker-run-status.schema.json",
    "title": "WorkerRunStatus",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "running",
      "success",
      "error"
    ]
  },
  "worker-run": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/worker-run.schema.json",
    "title": "WorkerRun",
    "x-version": "1.0.0",
    "x-db": {
      "table": "worker_runs"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "service",
      "instance"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "service": {
        "$ref": "service.schema.json"
      },
      "instance": {
        "type": "string",
        "minLength": 1,
        "maxLength": 200
      },
      "started_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "finished_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "status": {
        "$ref": "worker-run-status.schema.json"
      },
      "items_seen": {
        "type": "integer",
        "minimum": 0
      },
      "items_written": {
        "type": "integer",
        "minimum": 0
      },
      "error_summary": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 0,
        "maxLength": 2000
      }
    }
  }
} as const;

export type SchemaName = keyof typeof schemas;
