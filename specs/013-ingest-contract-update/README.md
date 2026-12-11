# Data updates for news and Gmail ingest

## In short

A small set of changes to the shared data definitions and database that the background jobs needed in order to store items reliably, plus two newsletter and Gmail settings.

## What problem this solves

Saving a batch of items where some were already stored failed outright through the database's web interface. The enrichment queue needed a safe way for overlapping runs to share work. Readers needed a way to say "always load images from this newsletter sender", and the app needed to record when Google stopped allowing access to a reader's Gmail.

## What changes

Adds database functions to store a batch and report which items were new, and to hand out queue work so overlapping runs never collide (with automatic recovery if a run crashes). It also adds a per-sender "always load images" setting, a marker for Gmail accounts that need reconnecting, and a one-step way to connect Gmail. The worker library switched to the new storing function.

## Where it fits

Changes the definitions from 007 for the workers in 009, 012 and 016 and the sign-in work in 015. The image setting is the switch the newsletter screens (025) show.

## Status

Shipped Dec 9, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [007-data-contract](../007-data-contract/)
- Related: [015-google-sign-in-gmail-access](../015-google-sign-in-gmail-access/)
- Related: [025-newsletter-screens](../025-newsletter-screens/)
