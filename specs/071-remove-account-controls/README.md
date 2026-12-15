# Remove account controls from Sources

## In short

The Sources page no longer has a dropdown under each outlet for pausing, resuming or removing its Bluesky accounts. Outlets are plain rows again.

## What problem this solves

Each outlet on Sources could be expanded to show the Bluesky accounts the app reads from, with buttons to pause, resume or remove them. Only the person who runs the app could open it, but Chris decided that a reader app should not carry controls that change what the app collects. A proper admin app will handle that later.

## What changes

- The arrow that opens the accounts dropdown on each outlet is gone, along with the account cards and the "Remove" confirmation.
- The "Paused" and "Needs a look" notes on outlet rows are gone. "Not in your feed" stays.
- Choosing an outlet for your feed, opening its feed and requesting a new outlet work as before.
- The code that only served the dropdown is deleted, not hidden.
- Nothing in the data changes: accounts that were paused stay paused, and the app keeps reading from its accounts.

## Where it fits

This trims the Sources screen built in `024-sources-settings` and extended in `062-new-user-onboarding`. The behind-the-scenes functions for pausing and removing accounts stay for the future admin app and the command-line tool Chris uses today.

## Status

Built, in review.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- Related: [024-sources-settings](../024-sources-settings/)
- [GitHub issue 127](https://github.com/cmhac/news-reader/issues/127)
