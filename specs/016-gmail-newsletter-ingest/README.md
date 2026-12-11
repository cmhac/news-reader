# Gmail newsletter ingest

## In short

A background job that, every 10 minutes, reads new mail in each connected reader's Gmail, spots newsletters, and adds newsletters from senders the reader approved to their feed.

## What problem this solves

The app mixes news and the reader's own newsletters in one feed. Finding newsletters in an inbox has to be automatic, respect privacy, and never keep mail that isn't a newsletter the reader wants.

## What changes

Adds a scheduled Python job. For each reader with Gmail connected, it reads new mail read-only and decides which messages are newsletters. Senders it hasn't seen before are listed as waiting for the reader's decision, and mail from approved senders becomes newsletter items with their original layout. The first connection imports the last 30 days. Mail from unapproved senders and ordinary email is never stored. A small command lets Chris approve or reject senders until the screens exist.

## Where it fits

Uses the sign-in permission from 015 and the worker library from 009. Later fixes: error handling (019), sender detection (020), staying under Gmail's limits (022). The reader manages senders in the app since 025.

## Status

Shipped Dec 9, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [015-google-sign-in-gmail-access](../015-google-sign-in-gmail-access/)
- Related: [019-gmail-worker-error-handling](../019-gmail-worker-error-handling/)
- Related: [020-sender-address-tagging](../020-sender-address-tagging/)
- Related: [022-gmail-request-pacing](../022-gmail-request-pacing/)
- Related: [025-newsletter-screens](../025-newsletter-screens/)
