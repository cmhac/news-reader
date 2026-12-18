# Research: Unread counts match the pinned newsletters

## R1: Where to change the count

- **Decision**: Replace the database function `feed_unread_counts` (new migration) so a newsletter counts only when it is in its sender's 2 newest.
- **Rationale**: Every screen reads counts from this one function (header, Sources filter, Sources page, newsletter view), so one change keeps them all equal. The group's own rule is already "2 newest per sender among not hidden newsletters, then unread ones" (`feedApi.pinned`).
- **Alternatives**: Count from the pinned list in the client. Rejected: the group is fixed at load and also holds read letters for 30 s, and the per-newsletter counts need all senders, not just the current filter.

## R2: Same ranking as the group

- **Decision**: `row_number() over (partition by sender_id order by feed_time desc, id desc)` over not hidden newsletters, read or not; unread when row number is 1 or 2 and the letter is unread and not hidden.
- **Rationale**: Matches `newestPerSender` / `newer()` (real time, ties by id), so the same letters are in and out. Hidden letters are left out of the ranking, as the client does (`item_hidden: false` in the ranking query).

## R3: Live updates in the client

- **Decision**: `bump` (used by read/unread and hide/undo) changes a newsletter's count only when the entry is in the pinned group (or was, for undo); news rows keep their old behaviour (never shown).
- **Rationale**: An opened letter that sits below the group is not counted, so it must not lower the count. A letter that left the group after being read for 30 s (spec 080) and is marked unread again is rare; counts are reloaded on the next check, so it self-corrects.
- **Alternatives**: reload counts after every action (extra request per tap). Rejected.

## R4: Not changing the 2-newest rule or the group

- **Decision**: leave spec 061 and the group unchanged; older unread letters stay in the dated list as unread.
