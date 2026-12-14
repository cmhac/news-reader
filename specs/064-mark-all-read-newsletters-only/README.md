# Mark all read for newsletters only

## In short

"Mark all read" now marks only newsletters as read. News stories from outlets are never marked by it.

## What problem this solves

The feed mixes newsletters the reader subscribed to with news stories that are extra reading. The earlier change to unread counts made the app show only a newsletter count, but "Mark all read" still quietly marked every unread story too, including ones the reader never saw. Chris asked that the button apply to newsletters only.

## What changes

- In the whole feed, the button marks only unread newsletters. The question and the undo message name the newsletters ("Mark 3 newsletters as read?").
- The button is switched off when no newsletter is unread.
- An outlet's own feed no longer has the button, because there is nothing it may mark.
- One newsletter's view works as before.
- The database function behind the button refuses to touch stories, so even an older copy of the app cannot mark them.

Stories can still be marked read or unread one at a time, and they still look bold when unread.

## Where it fits

A follow-up to `059-hide-news-unread-counts`, which made unread counts newsletter-only. It touches the feed screen (`023-client-feed`) and the database function first added there.

## Status

Built Dec 12 2026, in review.

## Links

- [Full specification](spec.md)
- [Unread counts for newsletters only](../059-hide-news-unread-counts/)
