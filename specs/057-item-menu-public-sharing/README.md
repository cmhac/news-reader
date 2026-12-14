# Item menu and public newsletter sharing

## In short

The newsletter reading screen gets a three-dot "More actions" menu (mark read or unread, stop following, share), and sharing a newsletter now makes a public web page for that one newsletter that anyone can open without an account.

## What problem this solves

Sharing a newsletter used to share a link into the reader's own Gmail, which nobody else can open. Stopping a newsletter meant a trip to the senders page. And a newsletter is personal mail: it can contain the reader's email address and links that unsubscribe them in one click, so it cannot simply be made public as it is.

## What changes

- In the reading screen, the Share icon and the Mark unread button become one three-dot button with a small menu.
- "Stop following this newsletter" asks once, then rejects the sender the same way the senders page does, which deletes its saved newsletters.
- Share on a news story still shares the publisher's address. Share on a newsletter creates a public link, and the reader can turn it off again.
- The public page shows the newsletter cleaned on the server each time it is opened: the reader's address, unsubscribe and similar personal links, the footer and tracking pixels are removed before anything reaches the visitor; outside images stay hidden until the visitor asks for them; search engines are asked not to index it. No extra copy of the email is kept.
- The feed's existing item menu offers the same actions.

## Where it fits

It builds on the newsletter reading screen ([025](../025-newsletter-screens/), [039](../039-newsletter-reading-room/)), the feed's item menu ([043](../043-feed-pin-hide-banner/)) and the senders page's reject rules ([050](../050-shared-sender-address/)). It is the first page outside the landing pages ([026](../026-landing-page/)) that signed-out visitors can see, so it also updates the project's rule that newsletter mail stays private to the reader.

## Status

Built Dec 14 2026 (contract 4.10.0, constitution 3.4.0); pull request 108 waiting for review and merge.

## Links

- [Full specification](spec.md)
- [Plan](plan.md), [research](research.md), [data model](data-model.md), [database](contracts/database.md) and [screens](contracts/ui.md)
- [How to check it](quickstart.md)
- [Mockups](design/README.md)
