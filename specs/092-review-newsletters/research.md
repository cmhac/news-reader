# Research: Review newsletters, easy to reach

## R1. Where the inline review gets its data

- **Decision**: The new Newsletters part on Sources calls `useSenders(app.senders, { onWaitingChange: waiting.set, onSenderRejected })`, the same hook the full screen and setup use. Waiting senders come from `groups.waiting` (newest first), approved ones from `groups.approved`, stored counts from `stored`, unread counts from the existing `feed.unreadCounts()` rows keyed `sender:<id>`.
- **Rationale**: One hook means the same optimistic decisions, Undo, spec 089 fetch-on-approve and failure handling in both places (FR-006). `onWaitingChange` keeps the nav badge and banner in step (FR-001a).
- **Alternatives**: a smaller read-only query for Sources (would duplicate decision logic); listing newsletters only from unread counts as today (cannot show approved senders with nothing stored, which clarify requires).

## R2. Approved senders with nothing stored

- **Decision**: "Your newsletters" lists every `groups.approved` sender. Meta text: `N unread` from the counts row when present, otherwise "No newsletters yet" when `stored[id]` is 0, otherwise nothing extra. Sorted A to Z by the sender's display name, like news outlets.
- **Rationale**: Clarify answer (FR-008a). A to Z matches the outlet list on the same page (spec 084).
- **Alternatives**: newest approved first (inconsistent with outlets).

## R3. The newsletter row

- **Decision**: Reuse `FollowedRow` with a new `kind` prop (`'news'` default, `'newsletter'`) for the logo colour and ⋯ menu wording ("Open its newsletters"), and a `meta` prop replacing the `inactive` text. Touch screens swipe; others get ⋯; the swipe's button is reachable by keyboard and tap (spec 084 research R3).
- **Rationale**: FR-008 asks for the same behaviour as outlet rows; one component guarantees it.

## R4. Stop following from Sources

- **Decision**: Choosing Stop following opens the existing `StopFollowing` confirmation (spec 057); confirming calls `senders.reject(id)`, which for an approved sender deletes its stored mail and says how many were deleted (no Undo, as on the full screen). `onSenderRejected` reloads the unread counts.
- **Rationale**: The spec treats Stop following as Reject of an approved sender; spec 057 already asks first because it cannot be undone.

## R5. Address of the full screen

- **Decision**: Keep `/sources/senders` (with `?group=` and `?q=`) and the older `/settings/senders` redirect. Only the visible name changes.
- **Rationale**: FR-012 needs old links to keep working; the path is not visible in the shells; changing it would churn tests and recordings for no reader benefit.

## R6. Getting to the review part

- **Decision**: The banner's Review navigates to `/sources#review`; Sources scrolls the review part (`id="review"`) into view and moves focus to its heading. The Sources tab opens Sources, whose first section is the review part, so it is in view without scrolling (FR-001b, FR-003).
- **Alternatives**: a separate route for the inline part (needless).

## R7. New wording

- Heading: "Review newsletters" with the count badge (spoken "N waiting").
- Banner: "N newsletters to review" / "1 newsletter to review"; landmark label "Newsletters to review".
- Nav badge spoken label: "N newsletters to review".
- Full screen title: "Review newsletters".
- Stop following body: "…You can follow it again from Review newsletters on Sources."
- Setup: "Choose outlets and review newsletters there, any time." and "…New ones show up under Review newsletters in Sources."
- Rows: "See all N waiting", "Your newsletters", "Rejected senders · N".

## R8. Not connected / nothing approved

- **Decision**: Without Gmail and with no waiting senders, the Newsletters part shows the newsletters that have stored items (as today, as rows with Stop following hidden because there is no sender list) only when any exist, plus nothing else; Settings still offers Connect Gmail. With Gmail connected and nothing approved or waiting, "Your newsletters" says "Newsletters you approve show up here." and the Rejected row shows when any were rejected, otherwise a "Review newsletters" row opens the full screen (FR-005 keeps it reachable).

## R9. Classifier room

- **Decision**: Nothing built. `WaitingRow` already has an `under` slot for a reason line, and the inline list takes the first 3 of whatever order `groups.waiting` gives, so a later ordering change needs no layout change (FR-015).
