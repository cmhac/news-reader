# Gmail read state never changes the app

## In short

The app stops copying "read" and "unread" from Gmail. Whether a newsletter is read in the app is decided only by what the reader does in the app.

## What problem this solves

When a reader connects Gmail and turns sync on, the app used to check Gmail every 10 minutes for emails that had been read or marked unread there, and copy that onto the matching newsletters in the app. So a newsletter the reader glanced at in Gmail, or that an email-sorting tool marked read, showed up in the app already read. It never appeared under "Unread newsletters" at the top of the feed. On Dec 14 and 15 this hid 11 of Chris's new newsletters.

## What changes

- New newsletters always arrive unread in the app, whatever their state in Gmail.
- Reading or unreading an email in Gmail no longer changes the app.
- The app still labels newsletters "News reader" in Gmail and still marks them read or unread in Gmail when the reader does that in the app.
- The "Keep Gmail in sync" offer above the feed no longer promises that read and unread stay the same in both places.

## Where it fits

This changes the Gmail sync built in `040-gmail-labels-sync`, which synced read state both ways. Only the Gmail-to-app half is removed. The background Gmail worker and the feed's sync offer are the parts touched.

## Status

Built Dec 15 2026; in review in pull request 159.

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [how to check it](quickstart.md)
- [Gmail labels and read sync](../040-gmail-labels-sync/)
