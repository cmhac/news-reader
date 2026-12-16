# Never touch Gmail spam

## In short

The app ignores anything Gmail has put in the Spam folder. It never looks at that mail, stores it or suggests its sender as a newsletter.

## What problem this solves

Gmail's spam filter is a security feature, and the app should respect what Google filters out. Before this change, the background Gmail check, which runs every 10 minutes, read every newly arrived email, spam included. On Dec 16 a sender whose only email was in Spam showed up for review. Approving it then fetched nothing, because the other ways the app reads Gmail already skipped Spam. The paths disagreed, and the app was reading mail it should never have looked at.

## What changes

Before the background check reads any email, it asks Gmail only which folders the email is in, and it skips the email if it is in Spam. All the ways the app reads Gmail share one rule for mail that is out of bounds: Spam, Trash, Sent and the reader's own mail. The privacy page says so. Newsletters already in the app stay put; the app does not go looking in Spam to see whether any have moved there. If a reader moves an email out of Spam, the app treats it like any other email.

## Where it fits

This is part of the Gmail newsletter side of the app. It changes the background Gmail worker from [016](../016-gmail-newsletter-ingest/). It keeps the same rule in the setup first pass from [062](../062-new-user-onboarding/) and the fetch on approve from [089](../089-fetch-on-approve/).

## Status

Built Dec 16 2026; waiting for Chris to review and merge.

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [research](research.md)
- [089 Fetch on approve](../089-fetch-on-approve/)
