# Never touch Gmail spam

## In short

The app ignores anything Gmail has put in the Spam folder. It never reads that mail, stores it, suggests its sender as a newsletter or changes it in Gmail.

## What problem this solves

Gmail's spam filter is a security feature, and the app should respect what Google filters out. Before this change, the background Gmail check, which runs every 10 minutes, read every newly arrived email, spam included. On Dec 16 a sender whose only email was in Spam showed up for review. Approving it then fetched nothing, because the other ways the app reads Gmail already skipped Spam. The paths disagreed, and the app was reading mail it should never have looked at.

## What changes

The background check now skips any email in Spam, and it checks again just before reading each one. All the ways the app reads Gmail share one rule for mail that is out of bounds: Spam, Trash, Sent and the reader's own mail. The app also stops adding its label to an email, or marking it read, once that email is in Spam. The privacy page says so. If a reader moves an email out of Spam, the app treats it like any other email.

## Where it fits

This is part of the Gmail newsletter side of the app. It changes the background Gmail worker from [016](../016-gmail-newsletter-ingest/) and its label and read sync from [040](../040-gmail-labels-sync/). It keeps the same rule in the setup first pass from [062](../062-new-user-onboarding/) and the fetch on approve from [089](../089-fetch-on-approve/).

## Status

Draft, waiting for approval.

## Links

- [Full specification](spec.md)
- [089 Fetch on approve](../089-fetch-on-approve/)
- [040 Gmail labels and read sync](../040-gmail-labels-sync/)
