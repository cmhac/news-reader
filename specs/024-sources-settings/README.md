# Sources and settings screens

## In short

Turns the placeholder Sources and Settings tabs into working screens. Readers choose which outlets appear in their feed and pick a display mode, and the administrator keeps outlets' Bluesky accounts healthy.

## What problem this solves

Readers had no way to hide outlets they didn't care about or switch to dark or e-ink mode, and Chris had to manage the outlets' Bluesky accounts from the command line.

## What changes

On Sources, each reader can show or hide each outlet, and the feed and unread counts follow. Readers can request a missing outlet and see the status of their requests. The administrator sees each outlet's accounts with their health, can pause, resume or remove them, and can fix an account whose handle changed. The administrator also answers outlet requests. Adding outlets themselves stays a command-line job, a change Chris made after seeing the mockups. On Settings, readers pick a display mode (follow device, light, dark, e-ink), saved to their account, and see their account details.

## Where it fits

Fills in the pages started in 023, managing the Bluesky accounts from 018. The newsletter senders screen joined Sources in 025.

## Status

Shipped Dec 10, 2026. The administrator's account dropdown (pause, resume, remove, Check handle) was removed again by `071-remove-account-controls`.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Mockups](design/README.md)
- Related: [023-client-feed](../023-client-feed/)
- Related: [018-bluesky-news-ingest](../018-bluesky-news-ingest/)
- Related: [025-newsletter-screens](../025-newsletter-screens/)
- Related: [011-source-admin-seed](../011-source-admin-seed/)
