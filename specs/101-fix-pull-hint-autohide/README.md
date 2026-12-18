# Auto-hide the pull-to-refresh hint

## In short

The "Pull to check for new items" message at the top of the feed now hides itself about 3 seconds after it appears, instead of sometimes staying on screen.

## What problem this solves

When a reader drags down at the top of the feed, a short message tells them what will happen. Normally it goes away when they let go. But if they keep holding, or the phone cancels the touch (for example when another gesture takes over), the message can stay on top of the feed and look like a bug.

## What changes

The message disappears on its own after about 3 seconds, even if the finger is still down. Starting a new pull shows it again for another 3 seconds. Letting go past the pull distance still checks for new items every time, and the "Checking for new items…" message works as before and is not affected by the timer. Nothing else about how the feed looks changes.

## Where it fits

It is a small fix to the pull-to-refresh gesture in the main feed, which also works on page 1 of the E-reader paged feed from [087](../087-eink-paged-feed/). No database or server change is needed.

## Status

Built and checked, in review

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
