# Count a newsletter as read sooner, and clear it sooner

## In short

A newsletter counts as read after less scrolling, and a finished one leaves the top of the feed much faster.

## What problem this solves

A newsletter is marked read once you've scrolled through 80% of the whole email. Many emails end with a long footer, promotions and links, so you can finish the writing and still have it counted as unread. A finished newsletter then sits greyed out at the top until the feed has been on screen for 2 minutes, which on a phone can take most of a day.

## What changes

- A newsletter counts as read once you've scrolled through 50% of it. In E-reader mode, 50% of its pages.
- One that mostly fits on the screen still counts after 5 seconds, as before.
- A finished newsletter leaves the unread cards after 10 seconds of the feed being on screen.
- One read more than an hour ago is not brought back when the feed loads.

Nothing new is stored, and no screen or wording is added.

## Where it fits

This is part of the feed and the newsletter reading view. It changes the numbers set in [spec 128](../128-finish-before-read/). A newsletter that leaves the unread cards can still show in the short Earlier list added by [spec 139](../139-newsletter-full-cards/).

## Status

Built and merged. [Spec 147](../147-read-to-earlier/) later ended the 10-second wait: a read newsletter now leaves the cards at once.

## Links

- [Full specification](spec.md)
- [Finish a newsletter before it counts as read (spec 128)](../128-finish-before-read/)
- [Newsletters and articles apart (spec 139)](../139-newsletter-full-cards/)
