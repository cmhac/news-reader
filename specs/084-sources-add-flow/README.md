# Sources shows the outlets you follow, with an "Add new sources" flow

## In short

The Sources page stops listing every news outlet in the app. It lists only the outlets you follow, and an "Add new sources" button below them opens a separate place to find and follow more.

## What problem this solves

Today Sources shows one long list of every outlet, each with a tick box that puts it in your feed or takes it out. If you follow a handful of outlets, you have to scan past all the ones you don't follow to find yours, and managing what you read is mixed up with browsing what exists.

## What changes

- Sources lists only your followed outlets (newsletters stay at the top, as now). Tapping one still opens its stories.
- You can stop following an outlet straight from that list, with a few seconds to undo.
- "Add new sources" opens a searchable list of outlets you don't follow yet, each with a Follow control. Anything you follow shows up on Sources and in your feed straight away.
- "Request an outlet" (asking for a news site the app doesn't carry) moves into that add flow.

The exact look (a full page, a sheet that slides up, or cards with recent headlines) is chosen by Chris from mockups in the `design/` folder.

## Where it fits

This changes the Sources screen built in `024-sources-settings` and the "choose your outlets" idea from `062-new-user-onboarding`. It replaces the smaller fix in `079-followed-outlets-first`, which only moved followed outlets to the top. Adding outlets to the app's catalogue itself stays with administrators (`078-admin-section`).

## Status

Draft, waiting for approval.

## Links

- [Full specification](spec.md)
- [Mockups](design/README.md)
- [Sources screen](../024-sources-settings/)
- [Onboarding](../062-new-user-onboarding/)
