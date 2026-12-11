# Feed quick fixes

## In short

Three small fixes to the feed screen that Chris asked for after using the app: a calmer empty reading pane, scroll bars that match dark mode, and a source list that only shows the sources in your feed.

## What problem this solves

On a wide screen, the empty reading pane showed a long sentence tucked into its corner. In dark mode, browsers drew a bright white strip behind the feed's scroll bar, because the app never told them its pages were dark. And the "Show in feed" list that opens from "All sources" still listed outlets the reader had hidden, which went against their own choice.

## What changes

- With nothing open, the reading pane now just says "Nothing selected", centered.
- Each display mode now tells the browser whether the page is light or dark, so scroll bars and their tracks are dark in dark mode and light in light and e-ink modes. The newsletter view does the same inside its own frame. Nothing is hidden or clipped to get there.
- The "Show in feed" list leaves out hidden sources. The one exception is a hidden source you opened on purpose from the Sources page: it stays listed and checked, marked as hidden, so you can see where you are.

## Where it fits

The feed and its source list come from 023, hiding outlets from 024, and the newsletter frame from 033 (which also already fixed the "Mark unread" button and browser-style controls reported in the same round of feedback).

## Status

Built, in review (pull request 70).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Visual check report](visual-qa/report.json)
- Related: [023-client-feed](../023-client-feed/)
- Related: [024-sources-settings](../024-sources-settings/)
- Related: [033-system-browser-articles](../033-system-browser-articles/)
