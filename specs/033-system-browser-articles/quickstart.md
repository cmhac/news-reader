# Quickstart: Open articles in system browser views

## Automated

1. `pnpm install`, then `pnpm --filter @news-reader/client test` and `pnpm --filter @news-reader/ui test`: `openLink` rule table, Feed opening, newsletter link catching, LetterFrame controls.
2. `pnpm dev:web`, then the client's Playwright UI suite: the newsletter frame at phone and desktop widths in light, dark and e-ink (axe + Snug), Mark unread no taller than the subject line, and a simulated phone where tapping a news item calls the Browser plugin (stubbed) with the item's address and a toolbar color.
3. `pnpm native:desktop:smoke` (xvfb on Linux): clicking a demo news item hands its address to `shell.openExternal` (stubbed) and the window keeps showing the feed; an old `Partitions/publishers` folder in a temporary profile is gone after start.
4. Android CI job (or locally with an emulator, see `specs/027-native-shells/quickstart.md`): the smoke script taps a demo news item and checks that a browser activity (Custom Tab) is on top and the app page stayed on the feed.

## By hand on devices (after a tagged device build)

1. Android: sign in to a publisher in Chrome first; open that publisher's article in the app: signed in, no steps. Close the tab: back at the same place in the feed, item read.
2. iOS: open an article, use the publisher's "Continue with Google": Google's form loads. Quit and reopen the app, open another article from that publisher: still signed in.
3. Mac and Windows: click an article: the default browser comes forward on the article.
4. Any platform: open a newsletter, tap a link inside it: it opens the same way as an article. Check that the frame has Feed, Mark unread and Share only.
