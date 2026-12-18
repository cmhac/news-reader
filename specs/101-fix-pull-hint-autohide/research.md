# Research: Auto-hide the pull-to-refresh hint

**Decision**: a React effect with a 3-second `setTimeout` that sets a `hintExpired` flag, reset when the pull distance returns to zero.

**Rationale**: smallest change; leaves the gesture, the pull distance and the refresh trigger alone, so a long hold past the threshold still refreshes on release.

**Alternatives considered**: cancelling the whole pull when the timer fires (would break a slow deliberate pull); only adding a touch-cancel handler (does not fix a long hold, and the user asked for a timed hide).
