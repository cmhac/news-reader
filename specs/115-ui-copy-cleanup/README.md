# Clean up the app's small text

## In short

The small text around the app (descriptions, empty screens, errors, dialogs, emails) gets shorter and plainer. Lines nobody needs are removed, repeated messages get one wording, and a few statements that were wrong are corrected.

## What problem this solves

Much of the app's text over-explains. It repeats the title above it, reassures readers about things they didn't ask, or describes how the system works, and it reads as if an AI wrote it. The same failure is also worded several different ways. Some lines are no longer true: the app says its Gmail access is read-only, but it now adds a label and marks mail as read.

## What changes

All 435 pieces of text of four words or more have a decision: remove, shorten, reword or keep. The full before and after list is in the wording decisions file. Corrections about Gmail access, deletion and the feed's order are handled separately from the style edits. The dialog for rejecting a newsletter sender also stops counting saved newsletters, which are not deleted. Nothing else about how the app works changes. A one-page writing guide is added so new screens follow the same rules.

## Where it fits

It touches the text on every screen of the app, plus the sign-in and invitation emails and alerts. The Admin messages that come from the database stay as they are. Two features being built at the same time, topic labels and newsletter font size, add text of their own, which will follow the same rules.

## Status

Draft, waiting for approval

## Links

- [Full specification](spec.md)
- [Wording decisions](copy-decisions.md)
- [Feed order by posting frequency](../093-rarity-time-credit/)
- [Gmail labels and read marks](../040-gmail-labels-sync/)
- [Saved newsletters](../100-saved-newsletters/)
