# Research: Android two-swipe back

## Cause

- Back button uses a push to `/feed` and works; swipe back pops one history entry.
- `Letter.tsx` sets `srcDoc={clean}`; `clean` changes after mount for image choice, failed-image check, mode, layout. Observed in headless Chromium: `history.length` 3 after opening a letter, 4 after "Load images".
- HTML spec: a navigation of an iframe that already finished its initial load adds a session history entry; a newly inserted iframe's first navigation replaces.

## Decision

Remount the frame per content with `key`. Rationale: smallest change, same behaviour as today (the content change already reloaded the frame), works in every browser. Alternatives rejected: writing into `contentDocument` (needs same-origin sandbox, loosens the sandbox on desktop); `location.replace` inside the frame (sandbox forbids; extra scripting); `history.go` fix-ups (fragile, flicker).

## Open

Not reproduced on a real Android phone; Chris confirms after merge (quickstart step 3). The bug was reported on Chris's phone and not Hannah's (iPhone), consistent with Chrome-only history behaviour.
