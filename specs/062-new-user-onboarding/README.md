# New user onboarding

## In short

A short guided setup for people who have just made an account: a quick tour, choosing which news outlets they want, and connecting Gmail to review the newsletters found there. New accounts start with no outlets at all.

## What problem this solves

Until now a new reader landed straight on a feed filled with every outlet the app carries, with no explanation, and had to hide the ones they did not want. If they connected Gmail, nothing showed up for up to 10 minutes, because Gmail is only read by a background job that runs every 10 minutes and works through older mail first.

## What changes

New readers see a welcome, a few screens explaining the feed and the Sources page, a list of outlets to pick from (none picked), and a step to connect Gmail. As soon as Gmail is connected, the reader's own app spends up to one minute checking the newest mail, reading only senders, subjects and preview lines, so newsletters to approve or reject appear within seconds. It uses the short-lived Gmail access Google hands the app at that moment; the long-lived Google key stays with the background job, which then checks the rest of the last 30 days. Readers can decide some senders and leave the rest for later. People who already had an account keep exactly the outlets they see today, already ticked, and see the setup once on their next sign-in. Settings has a section to run the setup again at any time.

## Where it fits

It changes the feed (023-client-feed) and the Sources page (024-sources-settings) from "every outlet unless hidden" to "only the outlets you chose". The newsletter review reuses the senders page and its email previews (035-senders-page-review, 052-sender-email-previews, 055-approved-sender-options) and builds on the Gmail connection and background job (015, 016, 040-gmail-labels-sync).

## Status

Approved by Chris on Dec 14, 2026; built and in review (pull request 129). The real first Gmail pass is timed on dev after merge. Spec 102 (push alerts) adds a fifth and last step that asks about alerts and the unread count on the app icon ([../102-push-alerts-badge/](../102-push-alerts-badge/)). Spec 121 adds a step for choosing topics after outlets, which makes six ([../121-follow-topics-bar/](../121-follow-topics-bar/)).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Feed](../023-client-feed/)
- [Sources page](../024-sources-settings/)
- [Email previews for waiting senders](../052-sender-email-previews/)
- [Gmail labels and read sync](../040-gmail-labels-sync/)
