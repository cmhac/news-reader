# Remove the Gmail sync block from Settings

## In short

Settings has a block under Gmail that says "Gmail sync: on" (or "off" with a Turn on button). This feature takes that block out, so syncing is no longer shown as its own item.

## What problem this solves

Gmail sync means newsletters get a label in Gmail and read and unread stay the same in both places. It is either enabled or not, like the rest of the Gmail connection, so a separate status block with its own heading adds clutter and suggests a setting that most people never need to touch.

## What changes

The Gmail part of Settings no longer shows "Gmail sync: on" or "Gmail sync: off", or the paragraph that explained it. The connection line, the reconnect message and the Connect and Disconnect buttons stay as they are. Syncing itself does not change, and neither does the one-time notice above the feed that offers it to people who connected before it existed. Settings will say nothing about sync, and the notice is the only place to turn it on.

## Where it fits

This is a small tidy-up of the Settings screen. It builds on the Gmail labels and read sync feature (`../040-gmail-labels-sync/`) and the later wording change (`../051-gmail-sync-wording/`), whose Settings block it removes.

## Status

Approved, planned, being built

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Gmail labels and read sync](../040-gmail-labels-sync/)
- [Gmail sync wording](../051-gmail-sync-wording/)
