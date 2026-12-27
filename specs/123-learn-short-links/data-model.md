# Data model

All three tables are for the service role only: row-level security on, no policy for readers. Admin reads them through functions that check the role.

## short_link_services

A known short-link service.

| Column | Type | Rule |
| --- | --- | --- |
| host | text, key | lower-case host name, no `www.` |
| kind | `own` or `general` | |
| learned_at | timestamptz | now; the starting 11 are added by the migration |

## outlet_short_links

What is known about one address for one outlet. Key: `source_id`, `host`.

| Column | Type | Rule |
| --- | --- | --- |
| source_id | uuid | outlet; deleted with it |
| host | text | as above |
| state | `checking`, `confirmed`, `set_aside` | |
| links | text[] | links tried since the last reset, at most 3; the confirming link when confirmed |
| asked_at | timestamptz, null | last request |
| check_requested_at | timestamptz, null | set by Check again; only while `checking` |

```text
(none) -> checking -> confirmed
             |  ^
             v  | Check again
          set_aside
```

A page answer goes straight to `set_aside`. `confirmed` never changes back.

## skipped_links

A post skipped because of its link. Deleted 7 days after it was posted, or when it becomes a story.

| Column | Type | Rule |
| --- | --- | --- |
| uri | text, key | Bluesky post address |
| account_id | uuid | deleted with the account |
| url | http_url | the link in the card |
| site | text | where it led (known service) or the link's own site |
| reason | `off_domain` or `unresolved_link` | |
| posted_at | timestamptz | |

No post text, headline or image.

## source_accounts

New: `reread_requested_at timestamptz null`. Set for every account by the migration.
