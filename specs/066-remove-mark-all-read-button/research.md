# Research: Remove the Mark all read button

## Keep or drop the `mark_all_read` database function

- **Decision**: keep it, with its database tests, and add no migration.
- **Rationale**: phone and desktop builds are not updated instantly (no live updates, per Chris), so older installs still call it. Dropping it would break them. A kept, unused function costs nothing.
- **Alternatives**: a migration dropping it (breaks old builds; needs a database test); wait for a later cleanup once no old build is in use.

## Shared undo bar

- **Decision**: keep `UndoBar`; only delete the Mark all read use of it and `ConfirmMarkAll`.
- **Rationale**: "Hidden" undo uses the same bar.

## Removing unused client code

- **Decision**: remove `markAllRead`/`undoMarkAll`, the `undo` state, the data API method (both implementations), `canMarkAll`, and tests that only covered them (spec FR-003).
- **Rationale**: dead code with tests is noise; constitution VI forbids weakening tests, but deleting tests of deleted behaviour is not weakening.
