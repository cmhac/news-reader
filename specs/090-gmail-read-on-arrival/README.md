# Newsletters are marked read in Gmail as they arrive

## In short

When a newsletter from a sender you approved lands in your Gmail, the app now marks that email as read in Gmail right away. In the app it stays unread, waiting for you.

## What problem this solves

If you read your newsletters in the app, the same emails would still sit unread in Gmail, nagging you to go through them twice. Readers should not have to review them in Gmail when the app is already handling them.

## What changes

- A new email from an approved newsletter sender is marked read in Gmail on the next background check (about every 10 minutes). It also still gets the "News reader" label.
- In the app it arrives unread, at the top of the feed. Reading in Gmail never changes the app (that rule came from the Gmail read-state fix).
- Emails from senders you have not approved, or rejected, are never touched.
- Marking a newsletter unread in the app still marks it unread in Gmail.
- The "Keep Gmail in sync" offer above the feed describes this new behavior.

Only readers who turned on Gmail sync (the extra Gmail permission to change labels and read state) are affected.

## Where it fits

This changes the Gmail sync from the labels-and-read-sync feature, which used to leave an email's Gmail state "as it arrived". It sits next to the later fix that stopped Gmail from setting read state in the app.

## Status

Built Dec 15 2026; in review in a pull request (Chris merges).

## Links

- [Full specification](spec.md)
- [Gmail labels and read sync](../040-gmail-labels-sync/)
- [Gmail read state never changes the app](../086-gmail-read-one-way/)
