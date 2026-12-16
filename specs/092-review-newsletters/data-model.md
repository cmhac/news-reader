# Data model: Review newsletters, easy to reach

No stored data, schema, migration or contract changes. The feature only reads and decides on what already exists.

## Used as is

- **Sender** (`packages/contracts`, `newsletter_senders` per reader): `id`, `display_name`, `address`, `status` (`pending` | `approved` | `rejected`), `first_seen_at`, `decided_at`. Decisions go through `NewsletterApi.decide` and `rejectAllWaiting`, unchanged.
- **Sender previews** (spec 052): up to 5 text-only previews per waiting sender, loaded on caret open.
- **Unread counts** (`FeedApi.unreadCounts`): rows keyed `sender:<id>` give each approved sender's unread number.
- **Stored counts** (`NewsletterApi.storedCounts`): newsletters stored per approved sender; 0 means "No newsletters yet".
- **Waiting count** (`WaitingContext`): shared by the nav badge, banner and the review heading.

## View state (client only)

| State | Source | Shown as |
| --- | --- | --- |
| `inlineWaiting` | first 3 of `groups.waiting` | waiting rows under "Review newsletters" |
| `moreWaiting` | `groups.waiting.length - 3` when > 0 | "See all N waiting" (N = all waiting) |
| `yourNewsletters` | `groups.approved`, A to Z by name | rows with "N unread", "No newsletters yet" or nothing |
| `rejectedCount` | `groups.rejected.length` | "Rejected senders · N" row when > 0 |
| `stopAsk` | sender chosen for Stop following | the spec 057 confirmation |

## Transitions

- Waiting → approved (inline Approve): leaves the inline list, next waiting sender moves up, appears in Your newsletters at once; Undo puts it back.
- Waiting → rejected (inline Reject): leaves the inline list, rejected count +1; Undo puts it back.
- Approved → rejected (Stop following, confirmed): leaves Your newsletters, stored newsletters deleted, feed counts reload; no Undo (same as today).
- Failure: the row returns and "That change was not saved. Try again." shows.
