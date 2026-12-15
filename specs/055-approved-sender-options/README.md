# Image switch in a dropdown for approved senders

## In short

On the newsletter senders page, each approved sender's "Always load images" switch moves into a small panel that opens from an arrow next to the sender's name, so the Approved list is shorter and easier to scan.

## What problem this solves

Every approved sender currently shows its switch on its own line under the name, address and stored-newsletter count. On a phone that doubles each sender's height, so only about three fit on the screen. Chris asked for the switch to sit inside a dropdown per sender.

## What changes

Approved senders get the same arrow that waiting senders already use for their recent emails. Closed by default, it opens a panel under the row holding "Always load images" and its switch. The row keeps the name, address, stored-newsletter count and Reject. Turning the switch on or off saves exactly as before. The closed row does not mention the setting; you see it only when the panel is open. Waiting and rejected senders do not change. Nothing new is stored.

## Where it fits

It changes the Approved tab of the newsletter senders page under Sources, built in 025-newsletter-screens and reworked in 035-senders-page-review. The arrow and panel copy the waiting senders' recent emails from 052-sender-email-previews.

## Status

Implemented Dec 12, 2026 (on top of the Gmail links change, 054); merged (PR 103). Superseded by spec 081 (Dec 15, 2026): the "Always load images" switch and its caret were removed.

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [research](research.md)
- [Mockups](design/README.md)
- [Newsletter screens](../025-newsletter-screens/)
- [Sender email previews](../052-sender-email-previews/)
