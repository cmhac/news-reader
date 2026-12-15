# Back from a source returns to the previous page

## In short

When you open one source (an outlet or a newsletter) from the Sources page and then tap the back arrow next to its name, you now land on the Sources page again instead of on the full feed.

## What problem this solves

The back arrow added to a single-source feed always went to the full feed. That makes sense if you narrowed the feed from the feed's own source list, but not if you tapped a source on the Sources page: you expect to be back where you were. Chris hit this while trying the app.

## What changes

- Open a source from the Sources page, tap the arrow, and the Sources page is shown.
- Open an outlet from the outlet request form, reached from Discover or from Sources, and the arrow returns to the page the form was reached from.
- If you reached the source another way (the feed's own "Sources" list, a link someone gave you), the arrow still shows the full feed.
- The arrow looks the same. Screen readers now say where it goes: "Back to Sources", "Back to Discover" or "Back to all sources".
- Going back steps back through your browser history, so you do not end up with Sources twice or bounce back to the source you just left.
- Nothing is saved on the server; the place you came from is remembered only in your browser's own history.

## Where it fits

This refines the back arrow from [048-feed-back-button](../048-feed-back-button/) and works with the Sources page and Discover flow from [084-sources-add-flow](../084-sources-add-flow/). No stored data changes.

## Status

Built, in review (pull request 163)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Quality checklist](checklists/requirements.md)
- [Back button on a single-source feed](../048-feed-back-button/)
- [Sources and Discover](../084-sources-add-flow/)
