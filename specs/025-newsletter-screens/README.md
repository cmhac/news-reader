# Newsletter screens

## In short

Gives readers in-app control over their Gmail newsletters: which senders to accept, and whether to load each newsletter's images.

## What problem this solves

The Gmail job (016) lists new newsletter senders as waiting, but approving or rejecting them needed the command line or the database. Newsletter images are blocked by default for privacy, and readers had no way to load them.

## What changes

A Newsletter senders screen under Sources lists senders as waiting, approved or rejected. Readers can approve or reject a sender with Undo, reject all waiting senders at once, and switch on "always load images" per sender. Rejecting an approved sender deletes its stored newsletters after a confirmation. A badge shows how many senders are waiting. Inside a newsletter, a prompt lets the reader load images once, always for that sender, or stop.

## Where it fits

Works on the data from 016 and the image setting from 013, inside the app built in 023 and 024.

## Status

Shipped Dec 10, 2026. Superseded in part by spec 081 (Dec 15, 2026): approved senders' images load by default, so the per-sender images setting on the letter screen is gone.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Mockups](design/README.md)
- Related: [016-gmail-newsletter-ingest](../016-gmail-newsletter-ingest/)
- Related: [013-ingest-contract-update](../013-ingest-contract-update/)
- Related: [023-client-feed](../023-client-feed/)
- Related: [024-sources-settings](../024-sources-settings/)
