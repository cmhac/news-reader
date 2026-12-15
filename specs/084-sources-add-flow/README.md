# Sources shows the outlets you follow, with an "Add new sources" flow

## In short

The Sources page stops listing every news outlet in the app. It lists only the outlets you follow, and an "Add new sources" button below them opens a separate place to find and follow more.

## What problem this solves

Today Sources shows one long list of every outlet, each with a tick box that puts it in your feed or takes it out. Managing what you read is mixed up with browsing everything that exists.

## What changes

- Sources lists only your followed outlets (newsletters stay at the top, as now). Tapping one still opens its stories.
- You can stop following an outlet straight from that list (swipe it left on a phone, or use its ⋯ button on a computer), with a few seconds to undo.
- "Add new sources" opens a Discover page: a searchable set of cards, one per outlet you don't follow yet, each showing its two newest headlines and a Follow button. "See recent stories" opens a preview of that outlet before you follow it. Anything you follow shows up on Sources and in your feed straight away.
- "Request an outlet" (asking for a news site the app doesn't carry) moves into that add flow.

Chris picked this look (cards with recent headlines) from three mockup options in the `design/` folder.

## Where it fits

This changes the Sources screen built in `024-sources-settings` and the "choose your outlets" idea from `062-new-user-onboarding`. It replaces the ordering from `079-followed-outlets-first`, which moved followed outlets to the top of the full list. Adding outlets to the app's catalogue itself stays with administrators (`078-admin-section`).

## Status

Built Dec 15 2026 (option C); waiting for review and merge

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Sources screen](../024-sources-settings/)
- [Onboarding](../062-new-user-onboarding/)
- [Followed outlets first](../079-followed-outlets-first/)
