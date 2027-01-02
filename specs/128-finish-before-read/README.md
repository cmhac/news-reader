# Finish a newsletter before it counts as read

## In short

A newsletter is marked read when you've read most of it, not when you open it. Until then it stays unread and pinned at the top of the feed.

## What problem this solves

The app marked a newsletter read as soon as it opened, then took it out of the pinned "Unread newsletters" group 30 seconds later, even if you were still reading. Anyone who stopped halfway through a long one had to mark it unread by hand or lose track of it. Newsletters from a daily sender could also be pushed out of the group by newer issues.

## What changes

- A newsletter counts as read once you've scrolled through 80% of it. If it nearly fits on the screen, it counts after 5 seconds. In E-reader mode, turning pages counts instead of scrolling.
- A newsletter you've started stays pinned until you finish or hide it, even when newer ones arrive. This works across your devices.
- A finished newsletter leaves the pinned group after the feed has been on screen for 2 minutes. The clock stops while you're elsewhere, and carries on when you come back, even if the app has reloaded.
- If you mark something read or unread yourself, the app leaves your choice alone.

The server stores only that you started a newsletter. How far you got stays on your device, so another device opens the newsletter at the top. News articles still count as read when you open them.

## Where it fits

This is part of the feed and the newsletter reading view. It changes the rules from [spec 061](../061-pin-newest-two-per-sender/), [spec 080](../080-read-newsletters-leave-pinned/) and [spec 103](../103-fix-pinned-unread-counts/), and relies on the saved reading place from [spec 112](../112-keep-newsletter-place/).

## Status

Built and merged. [Spec 146](../146-read-sooner/) later lowered the share to 50% and the wait to 10 seconds; [spec 147](../147-read-to-earlier/) ended the wait.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Two newest per sender (spec 061)](../061-pin-newest-two-per-sender/)
- [Read newsletters leave the group (spec 080)](../080-read-newsletters-leave-pinned/)
- [Unread counts (spec 103)](../103-fix-pinned-unread-counts/)
- [Reading place (spec 112)](../112-keep-newsletter-place/)
