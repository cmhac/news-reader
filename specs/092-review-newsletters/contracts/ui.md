# UI contract: Review newsletters, easy to reach

What each place shows and does. Mockups: [design/README.md](../design/README.md) (option C).

## Sources › Newsletters part (`apps/client/src/pages/sources/NewsletterReview.tsx`)

Shown first on Sources whenever Gmail is connected or senders wait. Section `id="review"`, labelled by its heading.

| Condition | Shows |
| --- | --- |
| Senders wait | Heading "Review newsletters" + count badge (spoken "N waiting"); up to 3 waiting rows (caret, name, first seen, Approve, Reject; previews under the caret); if more than 3 wait, link row "See all N waiting" → `/sources/senders` |
| None wait | No review heading, no count |
| Always (connected) | Heading "Your newsletters"; each approved sender A to Z as a row: logo (newsletter colour), name, meta ("N unread", or "No newsletters yet" when none stored); tap opens `/feed?sender=<id>` with back to Sources |
| Approved list empty | Text "Newsletters you approve show up here." |
| Rejected > 0 | Link row "Rejected senders · N" → `/sources/senders?group=rejected` |
| Rejected = 0 and none wait | Link row "Review newsletters" → `/sources/senders` (keeps search and past decisions reachable) |
| Loading | Skeleton bars, `aria-busy` |
| List failed | "Newsletters did not load." with Try again |
| Not connected, nothing waits | Newsletter rows from unread counts as before (open only), no review part |

Row actions:

- Touch screens (`pointer: coarse`): swipe left reveals "Stop following"; the button is also reachable by Tab and tap. Others: ⋯ menu "Open its newsletters", "Stop following".
- Stop following → `StopFollowing` confirmation (spec 057) → `senders.reject(id)`; the row leaves; the message "<Name> rejected. N newsletters deleted." shows; unread counts reload.
- Approve / Reject inline → `senders.approve` / `senders.reject` with Undo bar; the waiting count updates the nav badge and banner at once.

## Full screen `/sources/senders` (`Senders.tsx`)

Unchanged behaviour (groups, search, Reject all with confirm and Undo, previews, reconnect callout). Title "Review newsletters"; group tab list labelled "Sender groups". Old `/settings/senders` still redirects with its query.

## Feed banner (`SendersBanner.tsx`)

Text "N newsletters to review" ("1 newsletter to review"); landmark "Newsletters to review"; Review → `/sources#review`, where Sources scrolls the review part into view and focuses its heading. Close rule unchanged.

## Navigation badge (`AppShell.tsx`)

Sources badge spoken label "N newsletters to review" ("1 newsletter to review").

## Other wording

- `StopFollowing` body ends "You can follow it again from Review newsletters on Sources."
- Setup welcome: "Choose outlets and review newsletters there, any time."
- Setup review step: "New ones show up under Review newsletters in Sources." and "…its newsletters then wait for you under Review newsletters in Sources."
