# Saved newsletters

## In short

Readers can save a newsletter for later by tapping a bookmark next to the ⋯ button while reading it, and find everything they saved on a new Saved page.

## What problem this solves

Some newsletters are worth keeping: a recipe, a long read, a list of links to come back to. Until now the only way to find one again was to scroll back through the feed, where it sinks under newer mail. Readers asked for a simple way to put a newsletter aside and get back to it in one tap.

## What changes

The newsletter reading view gets a bookmark (ribbon) button beside the ⋯ menu. It is an outline when the newsletter is not saved and fills in when it is. A newsletter card's ⋯ menu in the feed also offers Save or Unsave. A new Saved entry joins the bottom tabs on phones and the sidebar on computers, in the order Feed, Sources, Saved, Settings, then Admin for administrators. The Saved page looks like the feed but lists only saved newsletters, the most recently saved first. Saving is stored with the reader's account, so it follows them across devices, and it never changes anything in their Gmail. A saved newsletter is kept even if the reader later stops following its sender, which changes the app's rules on what mail it keeps (the project constitution, the rulebook every feature follows). News articles cannot be saved yet. Behind the scenes each saved newsletter is one small record on the reader's account, and a saved newsletter from a sender the reader no longer follows stays out of the main feed but stays on the Saved page.

## Where it fits

It builds on the newsletter reading view and its ⋯ menu (`../039-newsletter-reading-room/`, `../057-item-menu-public-sharing/`), the feed's card menu and hidden items (`../043-feed-pin-hide-banner/`), E-reader paging (`../087-eink-paged-feed/`) and the text size setting (`../097-font-size-setting/`).

## Status

Shipped December 18, 2026. News articles became saveable too in [spec 108](../108-save-news-articles/).

## Links

- [Full specification](spec.md)
- [Implementation plan](plan.md)
- [Mockups](design/README.md)
- [Project rulebook](../../.specify/memory/constitution.md)
- [Reading view](../039-newsletter-reading-room/)
- [Item menu and sharing](../057-item-menu-public-sharing/)
