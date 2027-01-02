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
  "admin": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/admin.schema.json",
    "title": "Admin",
    "x-version": "1.1.0",
    "description": "A reader allowed to run the service: change the shared catalogue (outlets and their Bluesky accounts), read ingest runs and errors, and manage accounts. Rows are added by hand or by the owner in the app. Exactly one row may be the owner, the first administrator, who alone grants and revokes the role.",
    "x-db": {
      "table": "admins"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "user_id"
    ],
    "properties": {
      "user_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "is_owner": {
        "type": "boolean",
        "default": false,
        "readOnly": true,
        "description": "The owner: set once by the spec 078 migration to the earliest administrator; nobody can change it through the API."
      }
    }
  },
  "alert-device": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/alert-device.schema.json",
    "title": "AlertDevice",
    "x-version": "1.0.0",
    "description": "One device or browser that receives a reader's alerts (spec 102). Web rows carry the Web Push endpoint and keys; android rows the Firebase token; desktop rows no address.",
    "x-db": {
      "table": "alert_devices"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "owner_id",
      "device_key",
      "platform"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "device_key": {
        "type": "string",
        "minLength": 16,
        "maxLength": 64,
        "pattern": "^[A-Za-z0-9_-]+$"
      },
      "platform": {
        "$ref": "alert-platform.schema.json"
      },
      "endpoint": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 4096
      },
      "p256dh": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 200
      },
      "auth": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 100
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "last_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "failed_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "alert-frequency": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/alert-frequency.schema.json",
    "title": "AlertFrequency",
    "x-version": "1.0.0",
    "description": "How often unread newsletter alerts may come (spec 102): arrival = as they arrive, at most one an hour; few = 9 AM, 1 PM and 6 PM; daily = once a day at the reader's time.",
    "type": "string",
    "enum": [
      "arrival",
      "few",
      "daily"
    ]
  },
  "alert-platform": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/alert-platform.schema.json",
    "title": "AlertPlatform",
    "x-version": "1.0.0",
    "description": "Where an alert device lives (spec 102): web = Web Push in a browser or installed web app; android = the Android app through Firebase; desktop = the desktop app, which shows alerts itself while running.",
    "type": "string",
    "enum": [
      "web",
      "android",
      "desktop"
    ]
  },
  "alert-push": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/alert-push.schema.json",
    "title": "AlertPush",
    "x-version": "1.0.0",
    "description": "Everything an unread newsletter alert sends to a device (spec 102, FR-021): the count, whether to set the icon badge, and the feed link. Never a sender, subject or newsletter text.",
    "type": "object",
    "additionalProperties": false,
    "required": [
      "count",
      "badge",
      "url"
    ],
    "properties": {
      "count": {
        "type": "integer",
        "minimum": 1
      },
      "badge": {
        "type": "boolean"
      },
      "url": {
        "const": "/feed"
      }
    }
  },
  "approval-fetch": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/approval-fetch.schema.json",
    "title": "ApprovalFetch",
    "x-version": "1.0.0",
    "description": "One quick fetch, run by the reader's app, of a newly approved newsletter sender's mail from the last 30 days (spec 089). Counts and outcome only, never email content. Written only through the approval-fetch database functions.",
    "x-db": {
      "table": "approval_fetches"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "sender_id",
      "state",
      "checked",
      "stored"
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
      "sender_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "started_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "finished_at": {
        "description": "Set once, when the fetch ends.",
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "state": {
        "type": "string",
        "enum": [
          "running",
          "done",
          "stopped",
          "failed"
        ]
      },
      "checked": {
        "description": "Emails read from Gmail.",
        "type": "integer",
        "minimum": 0
      },
      "stored": {
        "description": "Newsletters stored.",
        "type": "integer",
        "minimum": 0
      },
      "stop_reason": {
        "description": "Why the fetch stopped or failed.",
        "type": [
          "string",
          "null"
        ],
        "enum": [
          "undone",
          "rejected",
          "signed-out",
          "replaced",
          "time",
          "gmail-refused",
          "token-refused",
          "error",
          null
        ],
        "maxLength": 200
      }
    }
  },
  "bar-topic": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/bar-topic.schema.json",
    "title": "BarTopic",
    "x-version": "1.0.0",
    "description": "A topic the topic bar can show and a reader can follow (spec 121): the short list in data/short-topics.json, plus the main topics.",
    "x-db": {
      "table": "bar_topics"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "name",
      "codes",
      "main_code",
      "inside",
      "is_main"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^([0-9]{8}|[a-z]+(-[a-z]+)*)$",
        "maxLength": 40,
        "description": "A short word such as ai, or the main topic's code."
      },
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 40
      },
      "codes": {
        "type": "array",
        "minItems": 1,
        "maxItems": 5,
        "items": {
          "type": "string",
          "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
        },
        "description": "An item belongs when it has any of these topic codes."
      },
      "main_code": {
        "type": "string",
        "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$",
        "description": "The main topic it belongs to; its own code for a main topic."
      },
      "inside": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^([0-9]{8}|[a-z]+(-[a-z]+)*)$",
        "description": "The broader short topic it is part of, such as science for space."
      },
      "is_main": {
        "type": "boolean"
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
  "domain-added-by": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/domain-added-by.schema.json",
    "title": "DomainAddedBy",
    "x-version": "1.0.0",
    "description": "Where a domain rule came from (spec 124): main = the outlet's main domain; admin = typed by an administrator; suggestion = a suggestion an administrator accepted; automatic = added by the news job because it is clearly the outlet's own.",
    "type": "string",
    "enum": [
      "main",
      "admin",
      "suggestion",
      "automatic"
    ]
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
    "x-version": "3.9.0",
    "description": "One row of the per-reader feed view: the sort key, the item, the reader's read state and the source the item belongs to (for labels and the source filter).",
    "type": "object",
    "required": [
      "id",
      "feed_time",
      "item",
      "is_read",
      "read_at",
      "source_id",
      "sender_id",
      "source_name",
      "source_kind",
      "hidden"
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
      "rank_time": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "The sort key (spec 093): feed time plus the posting-frequency credit; absent means the feed time. Never shown."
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
      },
      "source_id": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 36,
        "pattern": "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
        "description": "The outlet, for news items; null otherwise."
      },
      "sender_id": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 36,
        "pattern": "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
        "description": "The newsletter sender, for newsletters; null otherwise."
      },
      "source_name": {
        "type": "string",
        "maxLength": 320,
        "description": "Outlet name, sender display name (else address), or the Bluesky handle."
      },
      "source_kind": {
        "type": "string",
        "enum": [
          "outlet",
          "newsletter",
          "bluesky"
        ],
        "description": "Which kind of source the item comes from."
      },
      "source_avatar_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2048,
        "pattern": "^https://",
        "description": "The outlet's logo: its oldest active Bluesky account's profile picture; null for newsletters, Bluesky posts and outlets without one (spec 038)."
      },
      "hidden": {
        "type": "boolean",
        "description": "True when the reader hid this entry's outlet; always false for newsletters and Bluesky posts."
      },
      "item_hidden": {
        "type": "boolean",
        "description": "True when the reader hid this one item from their feed (spec 043); absent means false. Separate from hidden (the outlet) and from read state."
      },
      "saved_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the reader saved this news article or newsletter for later (specs 100, 108); null or absent when not saved. The Saved page's order, latest first."
      },
      "sender_followed": {
        "type": "boolean",
        "description": "False only for a newsletter the reader saved and kept after stopping following its sender (spec 100); absent means true. Such newsletters show only on the Saved page."
      },
      "featured_images": {
        "type": [
          "array",
          "null"
        ],
        "minItems": 1,
        "maxItems": 3,
        "description": "A newsletter's featured pictures in reading order, only while its sender always loads images; null otherwise (spec 044). Exactly one of url and storage_path is set per picture.",
        "items": {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "url",
            "storage_path",
            "width",
            "height"
          ],
          "properties": {
            "url": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 2000,
              "pattern": "^https?://\\S+$"
            },
            "storage_path": {
              "type": [
                "string",
                "null"
              ],
              "minLength": 1,
              "maxLength": 1024
            },
            "width": {
              "type": "integer",
              "minimum": 300
            },
            "height": {
              "type": "integer",
              "minimum": 150
            }
          }
        }
      },
      "collection_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "description": "The named collection this entry is listed from (spec 110); only on a collection's own list."
      },
      "added_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the item was added to the collection being listed (spec 110); that list's order, latest first. Only on a collection's own list."
      },
      "topics": {
        "type": "array",
        "items": {
          "type": "string",
          "maxLength": 60
        },
        "description": "Topic codes for the shown model (main path, second path, facets), with the reader's own Wrong topic fix applied (spec 113); absent or empty means unlabelled. Filters the feed, never orders it. At most 20 codes (main path 6, second path 6, facets 4)."
      },
      "story_group_id": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 36,
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "description": "The item's story group for the shown model, unless the reader split it out (spec 113)."
      },
      "story_others": {
        "type": "integer",
        "minimum": 0,
        "description": "How many other items in the reader's feed share this story (spec 113)."
      },
      "story_folded": {
        "type": "boolean",
        "description": "True when a newer item on the same story leads the fold; the card shows only inside the fold (spec 113). Sort position is unchanged."
      },
      "queue_place": {
        "type": "number",
        "description": "The item's place in the reader's queue, lowest first (spec 149). Only on the queue's own list."
      },
      "queued_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the item was added to the reader's queue (spec 149). Only on the queue's own list."
      }
    }
  },
  "followed-topic": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/followed-topic.schema.json",
    "title": "FollowedTopic",
    "x-version": "1.0.0",
    "description": "A topic a reader follows and its place in their order (spec 121). At most 10 a reader, held by the database.",
    "x-db": {
      "table": "followed_topics"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "topic_id"
    ],
    "properties": {
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "topic_id": {
        "type": "string",
        "pattern": "^([0-9]{8}|[a-z]+(-[a-z]+)*)$",
        "maxLength": 40
      },
      "position": {
        "type": "integer",
        "minimum": 1,
        "maximum": 32767,
        "readOnly": true,
        "description": "Set to the end when followed; changed by order_followed_topics."
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "found-site-state": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/found-site-state.schema.json",
    "title": "FoundSiteState",
    "x-version": "1.0.0",
    "description": "What became of a news site found in a trend (spec 141).",
    "type": "string",
    "enum": [
      "added",
      "waiting",
      "dismissed",
      "skipped"
    ]
  },
  "found-site": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/found-site.schema.json",
    "title": "FoundSite",
    "x-version": "1.0.0",
    "description": "A news site seen in a trend that no outlet owns, what confirmed it and what became of it (spec 141).",
    "x-db": {
      "table": "found_sites"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "host",
      "state"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "host": {
        "type": "string",
        "maxLength": 253,
        "pattern": "^(?!www\\.)[a-z0-9-]+(\\.[a-z0-9-]+)+$"
      },
      "name": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 200
      },
      "handle": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 253
      },
      "bluesky_verified": {
        "type": "boolean"
      },
      "wikidata_news": {
        "type": "boolean"
      },
      "clash": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 200
      },
      "state": {
        "$ref": "found-site-state.schema.json"
      },
      "source_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "first_seen_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "checked_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "added_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "gmail-account": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/gmail-account.schema.json",
    "title": "GmailAccount",
    "x-version": "1.4.0",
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
      },
      "sync_enabled_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "Set when the saved Google grant holds gmail.modify (spec 040); null for a read-only grant."
      },
      "label_id": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 200,
        "description": "Gmail id of the reader's \"News reader\" label (spec 040), kept by the Gmail worker."
      },
      "move_newsletters_since": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the reader turned on moving approved newsletters out of the inbox (spec 118); null while it is off."
      },
      "inbox_cleared_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the worker finished moving the newsletters already in the inbox for this turn-on (spec 118); null while that is still to do or moving is off."
      },
      "first_pass_started_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the in-app first pass started (spec 062); once per connection."
      },
      "first_pass_finished_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the in-app first pass ended."
      },
      "first_pass_checked": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0,
        "description": "Emails the first pass checked."
      },
      "first_pass_senders": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0,
        "description": "Senders the first pass found."
      },
      "first_pass_back_to": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "Received time of the oldest email the first pass checked."
      }
    }
  },
  "gmail-sync-change": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/gmail-sync-change.schema.json",
    "title": "GmailSyncChange",
    "description": "One stored newsletter's Gmail change still to make (spec 040): the app label and/or a read state. One row per reader and item; only the latest wish is kept.",
    "x-version": "1.1.0",
    "x-db": {
      "table": "gmail_sync_changes"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "item_id",
      "message_id"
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
      "message_id": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2000,
        "description": "The item's external_id (Gmail message id)."
      },
      "add_label": {
        "type": "boolean",
        "default": false
      },
      "leave_inbox": {
        "type": "boolean",
        "default": false,
        "description": "Take the message out of the inbox (spec 118). Only set together with add_label."
      },
      "want_read": {
        "type": [
          "boolean",
          "null"
        ],
        "description": "true = mark read, false = mark unread, null = leave as is."
      },
      "queued_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "attempts": {
        "type": "integer",
        "minimum": 0,
        "maximum": 5,
        "default": 0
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
  "ignored-domain": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/ignored-domain.schema.json",
    "title": "IgnoredDomain",
    "x-version": "1.0.0",
    "description": "A suggested domain an administrator ignored for one outlet (spec 124).",
    "x-db": {
      "table": "ignored_domains"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "source_id",
      "host"
    ],
    "properties": {
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "host": {
        "type": "string",
        "maxLength": 253,
        "pattern": "^[a-z0-9-]+(\\.[a-z0-9-]+)+$"
      },
      "section": {
        "type": "string",
        "maxLength": 300,
        "pattern": "^(/[^/\\s?#A-Z]+)*$"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "invitation": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/invitation.schema.json",
    "title": "Invitation",
    "x-version": "1.0.0",
    "description": "An administrator's invitation for one email address to create an account while sign-up is invite-only (spec 096). Holds only the address, who invited, dates and status. Waiting until accepted; expired 30 days after its email was last sent. Written only through the admin functions and the auth.users insert trigger.",
    "x-db": {
      "table": "invitations"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "email",
      "invited_at",
      "expires_at",
      "send_failed"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "email": {
        "type": "string",
        "maxLength": 320,
        "pattern": "^[^@\\sA-Z]+@[^@\\sA-Z]+\\.[^@\\sA-Z]+$",
        "description": "Trimmed and lower case."
      },
      "invited_by": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "description": "The administrator who invited; null once that account is deleted."
      },
      "invited_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "expires_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "30 days after the invitation was created or last resent."
      },
      "last_sent_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the invitation email last went out; null until it does."
      },
      "send_failed": {
        "type": "boolean",
        "description": "True when the latest send failed."
      },
      "accepted_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the account for this address was created."
      },
      "account_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "description": "The account created from this invitation; set together with accepted_at."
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
    "x-version": "2.0.0",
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
  "item-rank": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-rank.schema.json",
    "title": "ItemRank",
    "x-version": "1.0.0",
    "description": "The ranking time of one stored item (spec 093): for a news item or newsletter, its feed time plus a credit for a source that posts rarely; for any other item, its feed time. Written only by the database when the item is stored.",
    "x-db": {
      "table": "item_ranks"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "rate",
      "credit_hours",
      "rank_time"
    ],
    "properties": {
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "rate": {
        "type": [
          "number",
          "null"
        ],
        "exclusiveMinimum": 0,
        "description": "Items per day from the same outlet or newsletter sender over the 30 days up to the item; null for an item with no credit (a Bluesky post)."
      },
      "credit_hours": {
        "type": "number",
        "minimum": 0,
        "maximum": 12,
        "description": "2 hours per halving of the rate below the reference (48 a day for outlets, 2 for newsletters), at most 12."
      },
      "rank_time": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "The item's feed time plus credit_hours; the feed sorts by it."
      },
      "computed_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "item-route-entry": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-route-entry.schema.json",
    "title": "ItemRouteEntry",
    "x-version": "1.0.0",
    "description": "Which route added a news story (spec 124).",
    "x-db": {
      "table": "item_routes"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "route"
    ],
    "properties": {
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "route": {
        "$ref": "item-route.schema.json"
      },
      "added_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "item-route": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-route.schema.json",
    "title": "ItemRoute",
    "x-version": "1.1.0",
    "description": "What added a news story (spec 124): account = the outlet's own Bluesky account; shares = enough people shared it on Bluesky; trends = people linked to it in a Bluesky trend (spec 141).",
    "type": "string",
    "enum": [
      "account",
      "shares",
      "trends"
    ]
  },
  "item-section-topic": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-section-topic.schema.json",
    "title": "ItemSectionTopic",
    "x-version": "1.0.0",
    "description": "One model's label for one section of a reader's newsletter (spec 113); the anchor opens the newsletter at that section. Owner-only.",
    "x-db": {
      "table": "item_section_topics"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "model",
      "section_index",
      "owner_id",
      "anchor",
      "weight"
    ],
    "properties": {
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "model": {
        "$ref": "topic-model.schema.json"
      },
      "section_index": {
        "type": "integer",
        "minimum": 0,
        "maximum": 500
      },
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "anchor": {
        "type": "string",
        "maxLength": 200
      },
      "main_path": {
        "type": "array",
        "minItems": 0,
        "maxItems": 6,
        "items": {
          "type": "string",
          "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
        }
      },
      "second_path": {
        "type": [
          "array",
          "null"
        ],
        "minItems": 1,
        "maxItems": 6,
        "items": {
          "type": "string",
          "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
        }
      },
      "weight": {
        "type": "number",
        "minimum": 0,
        "maximum": 1
      }
    }
  },
  "item-topic": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/item-topic.schema.json",
    "title": "ItemTopic",
    "x-version": "1.0.0",
    "description": "One model's topic label for one item (spec 113): main path top level first, optional second path, facets. owner_id is null for news and the reader for newsletters.",
    "x-db": {
      "table": "item_topics"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "model",
      "owner_id",
      "status",
      "model_version"
    ],
    "properties": {
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "model": {
        "$ref": "topic-model.schema.json"
      },
      "owner_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "status": {
        "type": "string",
        "enum": [
          "labelled",
          "no_topic",
          "failed"
        ]
      },
      "main_path": {
        "type": "array",
        "minItems": 0,
        "maxItems": 6,
        "items": {
          "type": "string",
          "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
        }
      },
      "second_path": {
        "type": [
          "array",
          "null"
        ],
        "minItems": 1,
        "maxItems": 6,
        "items": {
          "type": "string",
          "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
        }
      },
      "facets": {
        "type": "array",
        "maxItems": 4,
        "items": {
          "type": "string",
          "pattern": "^facet:(sport-level|region):[a-z-]{2,20}$"
        }
      },
      "codes": {
        "type": "array",
        "maxItems": 16,
        "items": {
          "type": "string",
          "maxLength": 60
        },
        "readOnly": true
      },
      "model_version": {
        "type": "string",
        "minLength": 1,
        "maxLength": 60
      },
      "failures": {
        "type": "integer",
        "minimum": 0,
        "maximum": 5
      },
      "labelled_at": {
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
    "x-version": "1.2.0",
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
      },
      "featured_checked_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the Gmail worker chose (or found no) featured picture for this letter; null = never checked (spec 044)."
      },
      "preview_version": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 1,
        "maximum": 32767,
        "description": "Version of the Gmail worker's preview rules that produced this letter's feed preview (items.description); null = made before spec 060. The worker recomputes older ones (spec 060)."
      }
    }
  },
  "newsletter-featured-image": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/newsletter-featured-image.schema.json",
    "title": "NewsletterFeaturedImage",
    "x-version": "1.0.0",
    "description": "One chosen featured picture of a newsletter, for its reader (spec 044). Exactly one of url (a remote picture) and image_id (a stored email picture) is set; the database checks that and the shape (width/height between 1:2 and 3:1).",
    "x-db": {
      "table": "newsletter_featured_images"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "owner_id",
      "position",
      "width",
      "height"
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
      "position": {
        "type": "integer",
        "minimum": 1,
        "maximum": 3,
        "description": "Reading order in the letter, 1 to 3."
      },
      "url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000,
        "pattern": "^https?://\\S+$",
        "description": "The remote picture's address; null for a stored email picture."
      },
      "image_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "description": "The stored email picture (newsletter_images.id); null for a remote picture."
      },
      "width": {
        "type": "integer",
        "minimum": 300,
        "description": "Real pixel width."
      },
      "height": {
        "type": "integer",
        "minimum": 150,
        "description": "Real pixel height."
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
    "x-version": "1.1.0",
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
      },
      "width": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 1,
        "description": "Real pixel width read from the picture's header; null when unknown (spec 044)."
      },
      "height": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 1,
        "description": "Real pixel height; null when unknown (spec 044)."
      }
    }
  },
  "newsletter-preview": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/newsletter-preview.schema.json",
    "title": "NewsletterPreview",
    "x-version": "1.0.0",
    "description": "A text-only preview of one recent email from a newsletter sender the reader has not decided on yet (spec 052): subject, Gmail's short snippet and received time. At most 5 per sender; deleted when the sender is approved or rejected, or deleted.",
    "x-db": {
      "table": "newsletter_previews"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "sender_id",
      "message_id",
      "received_at"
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
      "sender_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "message_id": {
        "description": "The provider's message id (Gmail's id, not the Message-ID header).",
        "type": "string",
        "minLength": 1,
        "maxLength": 64
      },
      "subject": {
        "type": "string",
        "maxLength": 300
      },
      "snippet": {
        "description": "A short plain-text excerpt of the message, as the provider gives it.",
        "type": "string",
        "maxLength": 200
      },
      "received_at": {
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
  "newsletter-sender": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/newsletter-sender.schema.json",
    "title": "NewsletterSender",
    "x-version": "2.1.0",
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
      "latest_message_id": {
        "description": "Message-ID header of the newest newsletter-looking message seen from this sender, without angle brackets (spec 035).",
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 998,
        "pattern": "^[^<>\\s](.*[^<>\\s])?$"
      },
      "name_key": {
        "description": "The display name with letter case ignored and spaces trimmed and collapsed, empty for no name; generated by the database. One sender per reader, address and name_key (spec 050).",
        "type": "string",
        "maxLength": 200,
        "readOnly": true
      },
      "latest_message_at": {
        "description": "When the provider received that message (spec 035).",
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "previews_filled_at": {
        "description": "When the worker last filled this waiting sender's previews from the lookback window; cleared when it returns to waiting (spec 052).",
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "found_by": {
        "description": "How the sender was found (spec 095). The database default is rules.",
        "$ref": "sender-found-by.schema.json"
      },
      "model_version": {
        "description": "The model bundle version that suggested this sender; set only when found_by is model (spec 095).",
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 40
      },
      "model_score": {
        "description": "The model's score for the email that suggested this sender, 0 to 1; set only when found_by is model (spec 095).",
        "type": [
          "number",
          "null"
        ],
        "minimum": 0,
        "maximum": 1
      }
    }
  },
  "newsletter-share": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/newsletter-share.schema.json",
    "title": "NewsletterShare",
    "x-version": "1.0.0",
    "description": "A public link to one of a reader's stored newsletters (spec 057). No row means not shared. Anyone with the token can read a cleaned copy.",
    "x-db": {
      "table": "newsletter_shares"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "token",
      "item_id",
      "owner_id"
    ],
    "properties": {
      "token": {
        "type": "string",
        "pattern": "^[0-9a-f]{64}$",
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
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "onboarding-state": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/onboarding-state.schema.json",
    "title": "OnboardingState",
    "x-version": "1.0.0",
    "description": "Where a reader is in the setup steps (spec 062). No value means not started.",
    "type": "string",
    "enum": [
      "not_started",
      "in_progress",
      "finished",
      "skipped"
    ]
  },
  "outlet-request": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/outlet-request.schema.json",
    "title": "OutletRequest",
    "x-version": "1.0.0",
    "description": "A reader's request that an outlet be added to the preset list. Readers create them through request_outlet and see only their own; the administrator answers every waiting request for a domain at once.",
    "x-db": {
      "table": "outlet_requests"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "owner_id",
      "name",
      "website",
      "domain",
      "status"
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
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 120
      },
      "website": {
        "type": "string",
        "minLength": 1,
        "maxLength": 300,
        "description": "What the reader typed."
      },
      "domain": {
        "type": "string",
        "maxLength": 300,
        "pattern": "^[a-z0-9-]+(\\.[a-z0-9-]+)+$",
        "description": "The bare web domain of website: no scheme, www., port, path or trailing dot."
      },
      "note": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 500
      },
      "status": {
        "type": "string",
        "enum": [
          "waiting",
          "added",
          "not_added"
        ]
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "answered_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "Set when the administrator answers; null while waiting."
      }
    }
  },
  "outlet-short-link-state": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/outlet-short-link-state.schema.json",
    "title": "OutletShortLinkState",
    "x-version": "1.0.0",
    "description": "What is known about one address for one outlet (spec 123): checking = asked, not confirmed yet; confirmed = it led to the outlet's own site; set_aside = not asked again unless an administrator asks.",
    "type": "string",
    "enum": [
      "checking",
      "confirmed",
      "set_aside"
    ]
  },
  "outlet-short-link": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/outlet-short-link.schema.json",
    "title": "OutletShortLink",
    "x-version": "1.0.0",
    "description": "What is known about one address as a short-link service for one outlet (spec 123).",
    "x-db": {
      "table": "outlet_short_links"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "source_id",
      "host",
      "state"
    ],
    "properties": {
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "host": {
        "type": "string",
        "maxLength": 253,
        "pattern": "^[a-z0-9-]+(\\.[a-z0-9-]+)+$"
      },
      "state": {
        "$ref": "outlet-short-link-state.schema.json"
      },
      "links": {
        "type": "array",
        "maxItems": 3,
        "items": {
          "type": "string",
          "maxLength": 2000,
          "pattern": "^https?://\\S+$"
        }
      },
      "asked_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "check_requested_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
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
    "x-version": "2.0.0",
    "description": "What a worker builds before the item is stored (a newsletter or a post from a reader's own follows). No ids, owner or times set by the pipeline. News items are stored by the Bluesky ingest pass through item posts, not as raw items.",
    "oneOf": [
      {
        "$ref": "raw-item-newsletter.schema.json"
      },
      {
        "$ref": "raw-item-bluesky.schema.json"
      }
    ]
  },
  "reader-alerts": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-alerts.schema.json",
    "title": "ReaderAlerts",
    "x-version": "1.0.0",
    "description": "A reader's alert and icon badge choices (spec 102). No row means alerts and badge off and the first-time ask not answered. last_alert_* are written by the alerts worker only.",
    "x-db": {
      "table": "reader_alerts"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "alerts_on",
      "frequency",
      "daily_time",
      "badge_on",
      "time_zone"
    ],
    "properties": {
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "alerts_on": {
        "type": "boolean"
      },
      "frequency": {
        "$ref": "alert-frequency.schema.json"
      },
      "daily_time": {
        "type": "string",
        "pattern": "^([01]\\d|2[0-3]):[0-5]\\d(:00)?$",
        "description": "Local time for daily alerts; default 08:00."
      },
      "badge_on": {
        "type": "boolean"
      },
      "time_zone": {
        "type": "string",
        "minLength": 1,
        "maxLength": 64,
        "description": "IANA time zone name from the reader's device."
      },
      "answered_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the reader answered the first-time ask; null means not answered."
      },
      "last_alert_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "last_alert_count": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 1,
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
  "reader-collection-item": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-collection-item.schema.json",
    "title": "ReaderCollectionItem",
    "x-version": "1.0.0",
    "description": "One saved item filed into one of the reader's named collections (spec 110). Only saved items can be filed; unsaving removes it from every collection; deleting the collection keeps it saved.",
    "x-db": {
      "table": "reader_collection_items"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "collection_id",
      "owner_id",
      "item_id"
    ],
    "properties": {
      "collection_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "added_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true,
        "description": "When it was added: the collection's order, latest first."
      }
    }
  },
  "reader-collection": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-collection.schema.json",
    "title": "ReaderCollection",
    "x-version": "1.0.0",
    "description": "A reader's named collection of saved items (spec 110). Private to the reader. The default collection All is not a row: it is every saved mark.",
    "x-db": {
      "table": "reader_collections"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "name"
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
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 40,
        "pattern": "^\\S(.*\\S)?$",
        "description": "Trimmed, 1 to 40 characters, unique per reader ignoring case, never \"All\" in any case."
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true,
        "description": "When the reader made it."
      },
      "last_added_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true,
        "description": "When an item was last added; the Saved page lists collections most recently added-to first."
      }
    }
  },
  "reader-hidden-item": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-hidden-item.schema.json",
    "title": "ReaderHiddenItem",
    "x-version": "1.0.0",
    "description": "One feed item a reader has hidden from their own feed (spec 043). No row means shown. Separate from read state.",
    "x-db": {
      "table": "reader_hidden_items"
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
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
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
  "reader-queue-item": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-queue-item.schema.json",
    "title": "ReaderQueueItem",
    "x-version": "1.0.0",
    "description": "One item in the reader's queue of things to read next (spec 149): news or the reader's own newsletters. Reading or hiding the item removes it. Queuing is not saving.",
    "x-db": {
      "table": "reader_queue_items"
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
      "place": {
        "type": "number",
        "description": "The order, lowest first. Left out when adding: the item goes to the end. A place between two others is allowed, which is how Undo puts one back."
      },
      "added_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When it was added. Breaks a tie between equal places."
      }
    }
  },
  "reader-saved-item": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-saved-item.schema.json",
    "title": "ReaderSavedItem",
    "x-version": "1.1.0",
    "description": "One news article or newsletter a reader saved for later (specs 100, 108). No row means not saved. Separate from read and hidden state; created_at is when it was saved.",
    "x-db": {
      "table": "reader_saved_items"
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
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "reader-settings": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-settings.schema.json",
    "title": "ReaderSettings",
    "x-version": "1.3.0",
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
      "onboarding_state": {
        "oneOf": [
          {
            "$ref": "onboarding-state.schema.json"
          },
          {
            "type": "null"
          }
        ],
        "description": "Spec 062; null means not started."
      },
      "onboarding_step": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 1,
        "maximum": 6,
        "description": "1 welcome, 2 outlets, 3 topics (spec 121), 4 Gmail, 5 newsletters, 6 alerts; set while in_progress."
      },
      "onboarding_updated_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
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
    "x-version": "1.1.0",
    "description": "An outlet the reader chose for their feed (spec 062). No row means the outlet is left out of the feed.",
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
  "reader-started-item": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/reader-started-item.schema.json",
    "title": "ReaderStartedItem",
    "x-version": "1.0.0",
    "description": "One newsletter a reader got into: scrolled by a screen or turned a page (spec 128). Written once and never removed; an unread, started newsletter stays in the feed's pinned group. How far the reader got stays on the device.",
    "x-db": {
      "table": "reader_started_items"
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
      "started_at": {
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
    "x-version": "1.1.0",
    "type": "string",
    "enum": [
      "substack",
      "beehiiv",
      "address",
      "keyword",
      "other"
    ]
  },
  "sender-found-by": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/sender-found-by.schema.json",
    "title": "SenderFoundBy",
    "description": "How a newsletter sender was found (spec 095): today's rules, the newsletter sender model, or the reader adding it from a Gmail search.",
    "x-version": "1.0.0",
    "type": "string",
    "enum": [
      "rules",
      "model",
      "reader"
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
    "x-version": "1.3.0",
    "type": "string",
    "enum": [
      "news",
      "gmail",
      "bluesky",
      "admin",
      "alerts",
      "topics",
      "trends"
    ]
  },
  "shared-read": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/shared-read.schema.json",
    "title": "SharedRead",
    "x-version": "1.0.0",
    "description": "One reading of public Bluesky posts for shared stories, kept 30 days (spec 124).",
    "x-db": {
      "table": "shared_reads"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "started_at",
      "finished_at",
      "ok"
    ],
    "properties": {
      "id": {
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
      "ok": {
        "type": "boolean"
      },
      "posts_read": {
        "type": "integer",
        "minimum": 0
      },
      "links_matched": {
        "type": "integer",
        "minimum": 0
      },
      "stories_added": {
        "type": "integer",
        "minimum": 0
      },
      "read_through": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "gap_from": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "gap_to": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "error_message": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000
      }
    }
  },
  "shared-story-state": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/shared-story-state.schema.json",
    "title": "SharedStoryState",
    "x-version": "1.0.0",
    "description": "Where a shared story stands (spec 124): counting = people are counted; added = in the feed; removed = an administrator removed it, and shares never bring it back.",
    "type": "string",
    "enum": [
      "counting",
      "added",
      "removed"
    ]
  },
  "shared-story": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/shared-story.schema.json",
    "title": "SharedStory",
    "x-version": "1.0.0",
    "description": "A story of an outlet that people shared on Bluesky (spec 124). Holds a number of people, never who they are.",
    "x-db": {
      "table": "shared_stories"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "source_id",
      "url",
      "story_date",
      "first_shared_at"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "story_date": {
        "type": "string",
        "maxLength": 10,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$"
      },
      "first_shared_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "people": {
        "type": "integer",
        "minimum": 0
      },
      "title": {
        "type": [
          "string",
          "null"
        ],
        "minLength": 1,
        "maxLength": 3000
      },
      "description": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 1000
      },
      "state": {
        "$ref": "shared-story-state.schema.json"
      },
      "item_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "added_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "removed_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "short-link-service-kind": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/short-link-service-kind.schema.json",
    "title": "ShortLinkServiceKind",
    "x-version": "1.0.0",
    "description": "Whether a short-link service belongs to one outlet (own, such as nyti.ms) or serves many (general, such as bit.ly) (spec 123).",
    "type": "string",
    "enum": [
      "own",
      "general"
    ]
  },
  "short-link-service": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/short-link-service.schema.json",
    "title": "ShortLinkService",
    "x-version": "1.0.0",
    "description": "A known short-link service: one of the starting set, or learned from an outlet's own account (spec 123).",
    "x-db": {
      "table": "short_link_services"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "host",
      "kind"
    ],
    "properties": {
      "host": {
        "type": "string",
        "maxLength": 253,
        "pattern": "^[a-z0-9-]+(\\.[a-z0-9-]+)+$"
      },
      "kind": {
        "$ref": "short-link-service-kind.schema.json"
      },
      "learned_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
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
  "signup-settings": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/signup-settings.schema.json",
    "title": "SignupSettings",
    "x-version": "1.0.0",
    "description": "The one-row sign-up setting (spec 096): while invite_only is true, a new account needs a waiting invitation. Only the owner changes it, through admin_set_invite_only.",
    "x-db": {
      "table": "signup_settings"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "invite_only",
      "changed_at"
    ],
    "properties": {
      "id": {
        "const": true,
        "description": "Always true: the table has exactly one row."
      },
      "invite_only": {
        "type": "boolean"
      },
      "changed_by": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "description": "The owner who last changed it; null for the migration's seed or once that account is deleted."
      },
      "changed_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "skipped-link": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/skipped-link.schema.json",
    "title": "SkippedLink",
    "x-version": "1.0.0",
    "description": "A post skipped because of its link, kept for 7 days (spec 123). Never the post's text, headline or image.",
    "x-db": {
      "table": "skipped_links"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "uri",
      "account_id",
      "url",
      "site",
      "reason",
      "posted_at"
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
      "url": {
        "type": "string",
        "maxLength": 2000,
        "pattern": "^https?://\\S+$"
      },
      "site": {
        "type": "string",
        "minLength": 1,
        "maxLength": 253
      },
      "reason": {
        "type": "string",
        "enum": [
          "off_domain",
          "unresolved_link"
        ]
      },
      "posted_at": {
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
    "x-version": "1.3.0",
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
      "avatar_url": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2048,
        "pattern": "^https://",
        "description": "The account's Bluesky profile picture (spec 038), written by the news worker; null when it has none or none was seen yet."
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
      "reread_requested_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When set, the next read goes back 7 days, then clears it (spec 123)."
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
      },
      "links_counted_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "description": "When the links in this account's recent posts were counted for suggested domains; empty until then (spec 124)."
      }
    }
  },
  "source-domain": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/source-domain.schema.json",
    "title": "SourceDomain",
    "x-version": "1.0.0",
    "description": "An address, with an optional section, that belongs to an outlet or is left out of it (spec 124).",
    "x-db": {
      "table": "source_domains"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "source_id",
      "host"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "host": {
        "type": "string",
        "maxLength": 253,
        "pattern": "^(?!www\\.)[a-z0-9-]+(\\.[a-z0-9-]+)+$"
      },
      "section": {
        "type": "string",
        "maxLength": 300,
        "pattern": "^(/[^/\\s?#A-Z]+)*$"
      },
      "belongs": {
        "type": "boolean"
      },
      "added_by": {
        "$ref": "domain-added-by.schema.json"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "source-link-count": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/source-link-count.schema.json",
    "title": "SourceLinkCount",
    "x-version": "1.0.0",
    "description": "An outlet's own link posts in one day by site and first section, kept 30 days (spec 124). An empty host counts links that can't be suggested.",
    "x-db": {
      "table": "source_link_counts"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "source_id",
      "day",
      "host",
      "posts"
    ],
    "properties": {
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "day": {
        "type": "string",
        "maxLength": 10,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$"
      },
      "host": {
        "type": "string",
        "maxLength": 253,
        "pattern": "^([a-z0-9-]+(\\.[a-z0-9-]+)+)?$"
      },
      "section": {
        "type": "string",
        "maxLength": 300,
        "pattern": "^(/[^/\\s?#A-Z]+)*$"
      },
      "posts": {
        "type": "integer",
        "minimum": 1
      }
    }
  },
  "source-settings": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/source-settings.schema.json",
    "title": "SourceSettings",
    "x-version": "1.0.0",
    "description": "How an outlet's stories are chosen (spec 124).",
    "x-db": {
      "table": "source_settings"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "source_id"
    ],
    "properties": {
      "source_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "keep_other_sites": {
        "type": "boolean"
      },
      "share_minimum": {
        "type": "integer",
        "enum": [
          2,
          3,
          4,
          5,
          10
        ]
      },
      "updated_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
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
  "story-group-fix": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/story-group-fix.schema.json",
    "title": "StoryGroupFix",
    "x-version": "1.0.0",
    "description": "A reader's Not the same story: takes one item out of its fold for that reader only (spec 113).",
    "x-db": {
      "table": "story_group_fixes"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "group_id"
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
      "group_id": {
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
  "story-group-item": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/story-group-item.schema.json",
    "title": "StoryGroupItem",
    "x-version": "1.0.0",
    "description": "One news item in a story group (spec 113); an item is in at most one group per model.",
    "x-db": {
      "table": "story_group_items"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "group_id",
      "item_id",
      "model",
      "similarity"
    ],
    "properties": {
      "group_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "model": {
        "$ref": "topic-model.schema.json"
      },
      "similarity": {
        "type": "number",
        "minimum": -1,
        "maximum": 1.0001
      }
    }
  },
  "story-group-section": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/story-group-section.schema.json",
    "title": "StoryGroupSection",
    "x-version": "1.0.0",
    "description": "A section of a reader's newsletter that covers a story group (spec 113). Owner-only.",
    "x-db": {
      "table": "story_group_sections"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "group_id",
      "item_id",
      "section_index",
      "owner_id",
      "similarity"
    ],
    "properties": {
      "group_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "section_index": {
        "type": "integer",
        "minimum": 0,
        "maximum": 500
      },
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "similarity": {
        "type": "number",
        "minimum": -1,
        "maximum": 1.0001
      }
    }
  },
  "story-group": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/story-group.schema.json",
    "title": "StoryGroup",
    "x-version": "1.0.0",
    "description": "Several outlets' items on the same story, grouped by one model (spec 113). first_time is the earliest member's feed time.",
    "x-db": {
      "table": "story_groups"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "model",
      "model_version",
      "first_time"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      },
      "model": {
        "$ref": "topic-model.schema.json"
      },
      "model_version": {
        "type": "string",
        "minLength": 1,
        "maxLength": 60
      },
      "first_time": {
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
  "story-picture": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/story-picture.schema.json",
    "title": "StoryPicture",
    "x-version": "1.0.0",
    "description": "How many people's previews of a story carried one picture (spec 124). Holds the picture's code, never whose it was.",
    "x-db": {
      "table": "story_pictures"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "story_id",
      "cid",
      "first_at"
    ],
    "properties": {
      "story_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "cid": {
        "type": "string",
        "pattern": "^[a-z0-9]{10,100}$"
      },
      "people": {
        "type": "integer",
        "minimum": 1
      },
      "first_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "story-sharer": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/story-sharer.schema.json",
    "title": "StorySharer",
    "x-version": "1.0.0",
    "description": "One person's share of one story, kept 7 days (spec 124). The person is a keyed hash, never an account ID or name.",
    "x-db": {
      "table": "story_sharers"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "story_id",
      "sharer",
      "shared_at",
      "title",
      "title_key"
    ],
    "properties": {
      "story_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "sharer": {
        "type": "string",
        "pattern": "^[0-9a-f]{64}$"
      },
      "shared_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "title": {
        "type": "string",
        "minLength": 1,
        "maxLength": 3000
      },
      "title_key": {
        "type": "string",
        "minLength": 1,
        "maxLength": 3000
      },
      "description": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 1000
      }
    }
  },
  "suspension": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/suspension.schema.json",
    "title": "Suspension",
    "x-version": "1.0.0",
    "description": "A reader account an administrator has suspended: the reader cannot sign in or use the app, and every row they own is kept until they are unsuspended or deleted. Never an administrator. Written only through the admin functions (spec 078).",
    "x-db": {
      "table": "suspensions"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "user_id",
      "suspended_at"
    ],
    "properties": {
      "user_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "suspended_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "suspended_by": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "description": "The administrator who suspended the account; null once that account is deleted."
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
  "topic-correction": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/topic-correction.schema.json",
    "title": "TopicCorrection",
    "x-version": "1.0.0",
    "description": "A reader's Wrong topic fix (spec 113): what the model said, which model and version, and what the reader picked (null = none of these fit). Kept for retraining; undo within 10 minutes deletes it.",
    "x-db": {
      "table": "topic_corrections"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "model",
      "model_version"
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
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "section_index": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0,
        "maximum": 500
      },
      "model": {
        "$ref": "topic-model.schema.json"
      },
      "model_version": {
        "type": "string",
        "minLength": 1,
        "maxLength": 60
      },
      "old_main": {
        "type": "array",
        "minItems": 0,
        "maxItems": 6,
        "items": {
          "type": "string",
          "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
        }
      },
      "old_second": {
        "type": [
          "array",
          "null"
        ],
        "maxItems": 6,
        "items": {
          "type": "string",
          "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
        }
      },
      "picked_code": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "topic-model": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/topic-model.schema.json",
    "title": "TopicModel",
    "x-version": "1.0.0",
    "description": "Which topic model made a label or story group (spec 113): heavy = four encoders; distilled = one small encoder. Both run during the comparison; one is chosen to ship.",
    "type": "string",
    "enum": [
      "heavy",
      "distilled"
    ]
  },
  "topic-pick-kind": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/topic-pick-kind.schema.json",
    "title": "TopicPickKind",
    "x-version": "1.0.0",
    "description": "Why the topic bar picked a topic by itself (spec 121): busy = far more items than usual in 2 days; common = among the most common specific topics of the week.",
    "type": "string",
    "enum": [
      "busy",
      "common"
    ]
  },
  "topic-pick": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/topic-pick.schema.json",
    "title": "TopicPick",
    "x-version": "1.0.0",
    "description": "A topic the bar now shows a reader by itself, kept so that it stays long enough (spec 121). Counts of the reader's feed only, never what they opened.",
    "x-db": {
      "table": "topic_picks"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "owner_id",
      "topic_id",
      "kind"
    ],
    "properties": {
      "owner_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "topic_id": {
        "type": "string",
        "pattern": "^([0-9]{8}|[a-z]+(-[a-z]+)*)$",
        "maxLength": 40
      },
      "kind": {
        "$ref": "topic-pick-kind.schema.json"
      },
      "started_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": false
      }
    }
  },
  "topic-settings": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/topic-settings.schema.json",
    "title": "TopicSettings",
    "x-version": "1.0.0",
    "description": "The single settings row: which model's topics and story groups every screen shows during the comparison (spec 113). Admins change it.",
    "x-db": {
      "table": "topic_settings"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [],
    "properties": {
      "id": {
        "type": "boolean",
        "const": true
      },
      "shown_model": {
        "$ref": "topic-model.schema.json"
      },
      "updated_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      },
      "updated_by": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
        "readOnly": true
      }
    }
  },
  "topic-vector": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/topic-vector.schema.json",
    "title": "TopicVector",
    "x-version": "1.0.0",
    "description": "A story vector the topics worker keeps for up to 7 days to group stories (spec 113). section_index -1 is the whole item. Service role only.",
    "x-db": {
      "table": "topic_vectors"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "item_id",
      "model",
      "owner_id",
      "vector"
    ],
    "properties": {
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "model": {
        "$ref": "topic-model.schema.json"
      },
      "section_index": {
        "type": "integer",
        "minimum": -1,
        "maximum": 500
      },
      "owner_id": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "vector": {
        "type": "array",
        "minItems": 8,
        "maxItems": 4096,
        "items": {
          "type": "number"
        }
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$",
        "readOnly": true
      }
    }
  },
  "topic": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/topic.schema.json",
    "title": "Topic",
    "x-version": "1.0.0",
    "description": "One node of the topic tree: IPTC Media Topics (CC BY 4.0) plus the project's own groups (spec 113). Seeded from data/topic-tree.json.",
    "x-db": {
      "table": "topics"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "code",
      "parent_code",
      "level",
      "iptc_name",
      "reader_name",
      "tree_version"
    ],
    "properties": {
      "code": {
        "type": "string",
        "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
      },
      "parent_code": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^([0-9]{8}|x:[a-z_]{1,40})$"
      },
      "level": {
        "type": "integer",
        "minimum": 1,
        "maximum": 6
      },
      "iptc_name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 200
      },
      "reader_name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 80
      },
      "tree_version": {
        "type": "string",
        "minLength": 1,
        "maxLength": 40
      }
    }
  },
  "trend-error-kind": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/trend-error-kind.schema.json",
    "title": "TrendErrorKind",
    "x-version": "1.0.0",
    "description": "Why reading Bluesky's trends failed (spec 141): gone = the list was removed; changed = it has a shape the app does not know; other = anything else.",
    "type": "string",
    "enum": [
      "gone",
      "changed",
      "other"
    ]
  },
  "trend-health": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/trend-health.schema.json",
    "title": "TrendHealth",
    "x-version": "1.0.0",
    "description": "How reading Bluesky's trends is going (spec 141). One row, once the job has run.",
    "x-db": {
      "table": "trend_health"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "last_pass_at"
    ],
    "properties": {
      "id": {
        "type": "boolean"
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "last_pass_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "last_ok_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "failing_since": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "error_kind": {
        "anyOf": [
          {
            "$ref": "trend-error-kind.schema.json"
          },
          {
            "type": "null"
          }
        ]
      },
      "last_error": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 2000
      },
      "alerted_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "list_hash": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 64
      },
      "list_changed_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "matched_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "trend-item": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/trend-item.schema.json",
    "title": "TrendItem",
    "x-version": "1.1.0",
    "description": "An article people linked to in a trend, and whether it matches the trend's other articles (spec 141). No later check removes it (spec 142).",
    "x-db": {
      "table": "trend_items"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "trend_id",
      "item_id"
    ],
    "properties": {
      "trend_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "item_id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "matches": {
        "type": [
          "boolean",
          "null"
        ]
      }
    }
  },
  "trend-snapshot-name": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/trend-snapshot-name.schema.json",
    "title": "TrendSnapshotName",
    "x-version": "1.0.0",
    "description": "One name a Bluesky trend had while its numbers were saved (spec 150).",
    "x-db": {
      "table": "trend_snapshot_names"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "key",
      "name"
    ],
    "properties": {
      "id": {
        "type": "integer"
      },
      "key": {
        "type": "string",
        "minLength": 1,
        "maxLength": 300
      },
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 200
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "trend-snapshot": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/trend-snapshot.schema.json",
    "title": "TrendSnapshot",
    "x-version": "1.0.0",
    "description": "A trend's numbers at one check (spec 150). Numbers only, never a post or a person. The totals are empty when the trend's posts could not be read.",
    "x-db": {
      "table": "trend_snapshots"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "name_id",
      "taken_at"
    ],
    "properties": {
      "name_id": {
        "type": "integer"
      },
      "taken_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "post_count": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "likes": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "reposts": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "replies": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "quotes": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "posts": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "posts_15": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "posts_30": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "posts_60": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      },
      "breaking_outlets": {
        "type": [
          "integer",
          "null"
        ],
        "minimum": 0
      }
    }
  },
  "trend": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/trend.schema.json",
    "title": "Trend",
    "x-version": "1.1.0",
    "description": "A trend on Bluesky's own list (spec 141): one name of it, and when it was read. Bluesky gives a trend new names, and each is a trend of its own (spec 142). Never a post or a person.",
    "x-db": {
      "table": "trends"
    },
    "type": "object",
    "additionalProperties": false,
    "required": [
      "id",
      "key",
      "name",
      "named_at",
      "read_at"
    ],
    "properties": {
      "id": {
        "type": "string",
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "key": {
        "type": "string",
        "minLength": 1,
        "maxLength": 300
      },
      "name": {
        "type": "string",
        "minLength": 1,
        "maxLength": 200
      },
      "created_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "named_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "read_at": {
        "type": "string",
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "missed": {
        "type": "integer",
        "minimum": 0
      },
      "ended_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      },
      "topics": {
        "type": "array",
        "items": {
          "type": "string",
          "maxLength": 40
        }
      },
      "outlets": {
        "type": "integer",
        "minimum": 0
      },
      "same_as": {
        "type": [
          "string",
          "null"
        ],
        "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
      },
      "matched_at": {
        "type": [
          "string",
          "null"
        ],
        "maxLength": 40,
        "pattern": "^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,9})?(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)$"
      }
    }
  },
  "trends-alert-push": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://news-reader.invalid/schemas/trends-alert-push.schema.json",
    "title": "TrendsAlertPush",
    "x-version": "1.0.0",
    "description": "What tells an administrator's device that trending stories stopped working (spec 141): the kind and the page to open, nothing else.",
    "type": "object",
    "additionalProperties": false,
    "required": [
      "kind",
      "url"
    ],
    "properties": {
      "kind": {
        "const": "trends_failing"
      },
      "url": {
        "const": "/admin/outlets"
      }
    }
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
