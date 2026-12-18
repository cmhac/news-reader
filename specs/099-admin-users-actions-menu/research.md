# Research: Admin users actions menu

## Which menu

- **Decision**: reuse `ActionMenu` from `@news-reader/ui`, the ⋯ menu on Sources outlet rows (`FollowedRow`).
- **Rationale**: it is what "like the Sources page" means; it already handles focus, arrows, Escape, outside press and blur.
- **Alternatives**: a native `<select>` or a new popover (rejected: inconsistent, more code).

## Order and which items

- **Decision**: build the item list as Remove admin (admin rows the owner may demote) or, for non-admins, Suspend/Unsuspend, Delete…, then Make admin (owner only, not suspended). Same conditions as today, only reordered.
- **Rationale**: the spec asks Make admin last; permissions must not change.

## Where the button sits

- **Decision**: in the account head row, right-aligned, beside the Owner/Admin/Suspended flag; no menu when the list is empty.
- **Rationale**: saves a line per account; matches Sources rows.

## Open menu state

- **Decision**: UsersTab keeps one `menuFor` user id so only one menu is open; it closes when users reload.
