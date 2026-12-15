# Research: Show images by default

## R1: Dropping the column safely
**Decision**: One migration that first recreates every view and function that reads `always_load_remote_images` (`feed_items`, `featured_image_backlog`, any other in `grep`), without it, then drops the column and its column grant.
**Rationale**: Postgres refuses to drop a column a view uses. `feed_items` was last defined in the spec 062 migration (20261214150000).
**Alternatives**: Keep the column unused: leaves a dead setting in the contract (rejected; Chris's Dec 9 rule: no backward-compat leftovers).

## R2: Existing senders with images off
**Decision**: Nothing to migrate. Loading is decided when a letter opens, so old letters show pictures on the next open. Feed featured pictures for old letters come from the worker's existing catch-up of unchecked letters in the last 30 days (spec 044).
**Alternatives**: A one-off backfill: not needed.

## R3: The shared public link
**Decision**: `SharedLetter.tsx` is unchanged. It has its own banner markup styled by the `.nr-images-banner` classes in `packages/ui`, so only the component `ImagesBanner` and `ImagesButton` were deleted and the CSS stays for the visitor.
**Rationale**: Spec 057 and FR-009: a visitor approved nothing. `ImagesButton` has no other user and is deleted.

## R4: Which senders the worker measures
**Decision**: Measure for every sender the worker stores mail for, which are approved senders only (waiting senders get text previews only, spec 052; rejected senders store nothing). The check becomes "measurer is configured".
**Rationale**: Matches FR-007 with no extra status check beyond today's storing rules; the backlog function keeps its `status = 'approved'` filter.

## R5: Does the constitution change?
**Decision**: No. Principle VIII talks about storing a reader's own newsletters, and email pictures; it never promises that remote pictures are hidden. That promise lives on the Privacy page, which this feature rewords.

## R6: Failed-picture fallback
**Decision**: Keep the existing preload check (`preloadImages`) that swaps a broken picture for its alt text; it runs always. The "failed" state and its notice code in `Letter.tsx` stay minus the images-state wiring.
