# Back button on a single-source feed

## In short

When the news feed is narrowed down to one source, such as a single outlet or one newsletter, a small back arrow appears just left of that source's name, centered on it even when a long name wraps onto two lines. Tapping it brings back the full feed with every source.

## What problem this solves

The feed can show just one source at a time, picked from the source list or from the Sources page. Until now the only way back to everything was to open that list again and choose "All sources". That is two taps, and the way out is not obvious. Chris asked for a single, familiar back arrow in the place people look for one.

## What changes

- The feed's title row gains a left-pointing arrow, only while one source is shown.
- Tapping or clicking the arrow (or pressing Enter on it from the keyboard) shows the full feed again.
- Screen readers announce it as "Back to all sources".
- The arrow looks the same as the back arrow in the newsletter reading view, in light, dark and e-ink modes.
- The button that opens the source list now always reads "Sources", instead of switching between "All sources" and "Source".
- Nothing else about the feed changes, and the browser's or phone's own back button keeps working as before.

## Where it fits

It is a small change to the feed screen first built in [023-client-feed](../023-client-feed/). It borrows the back arrow from the newsletter reading view ([039-newsletter-reading-room](../039-newsletter-reading-room/)). No stored data changes.

## Status

Built, in review (pull request 88)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Quality checklist](checklists/requirements.md)
- [Mockups](design/README.md)
- [Client feed](../023-client-feed/)
