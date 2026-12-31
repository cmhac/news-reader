# Previews for shared newsletter links

## In short

When a reader texts a public newsletter link, the message now shows a small card with the newsletter's name, its subject and its main picture.

## What problem this solves

A shared newsletter link opens a page that is empty until its own code runs and fetches the newsletter. Messaging apps do not run that code when they build a preview, so they saw nothing and showed a bare link.

## What changes

The server now puts the newsletter's name, subject and main picture into the page before it is sent, in the tags that messaging apps read for link cards. The preview shows only what a visitor to the link can already see, cleaned the same way, so the reader's email address never appears. A link that has been turned off, or an address that does not exist, gives a plain generic page with no newsletter details. A picture is offered only if it lives at the sender's own public address; pictures the app stores privately are never made public, so those newsletters get a text-only card. Messaging apps may keep a preview they already loaded after a link is turned off.

The page people see does not change. News article links are not part of this.

## Where it fits

This builds on public newsletter links from [057-item-menu-public-sharing](../057-item-menu-public-sharing/), and uses the featured picture chosen by [044-newsletter-featured-images](../044-newsletter-featured-images/) and [111-first-big-newsletter-image](../111-first-big-newsletter-image/).

## Status

Draft, waiting for approval

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
