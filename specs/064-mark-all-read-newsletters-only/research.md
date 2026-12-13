# Research: Mark all read for newsletters only

## Decision 1: enforce in the database function

Decision: a new migration replaces `mark_all_read` so it only inserts read state for rows whose `source_kind` is `newsletter`. Rationale: the rule must hold for any caller, including older app copies. Alternatives: client-only (loop over newsletter senders), rejected because it leaves the function able to mark stories and costs one call per sender.

## Decision 2: outlet feed

Decision: hide the button in an outlet's feed. Rationale: nothing may be marked there, and a disabled button that never enables is clutter. The function returns no rows if an outlet id is passed.

## Decision 3: button enabled state

Decision: whole feed uses the newsletter unread count already computed for the header (spec 059); a newsletter's view uses its own count. Hidden senders stay excluded as today.

## Decision 4: wording

Decision: whole feed says "newsletters" ("Mark 3 newsletters as read?", "Mark 3 read", "3 newsletters marked read"); a single newsletter keeps "items". No data migration (nothing was stored).
