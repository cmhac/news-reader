# Cleaner newsletter preview text

## In short

Newsletter cards in the feed show a short line of text under the subject. This feature makes that line read like a real teaser instead of a jumble of links and boilerplate.

## What problem this solves

Until now the app took the first 300 characters of an email's plain-text version. Newsletter services put their clutter right there: "View this post on the web at https://…", image links, tracking addresses, "View in browser", bylines and the subject repeated. In a sample of 28 real newsletters, not one preview was clean.

## What changes

When a newsletter arrives from Gmail, the background job that stores it now picks the preview more carefully. First it looks for the email's hidden preview line, the short teaser that newsletter editors write for inbox apps and hide at the top of the email. If there isn't one, it uses the first real paragraph of the email, skipping link lists, sponsor notes and similar. As a last resort it uses Gmail's own short excerpt. Invisible padding characters and web addresses are removed, and the text is kept to about 200 characters. The same job also cleans up newsletters already stored, a batch at a time, from the copy of each email the app already keeps. It notes which version of the rules each one has, so a later improvement re-runs by itself. Nothing is sent to any outside service, and the screens themselves don't change.

## Where it fits

This is part of the Gmail newsletter worker, the job that copies newsletters from approved senders into the feed (see `../016-gmail-newsletter-ingest/`), and adds one small field to the stored copy of each newsletter so the clean-up knows what is done. It only changes the preview text on newsletter cards. News and Bluesky items are untouched.

## Status

Built Dec 12 2026, in review (pull request 114)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Research behind the approach](https://claude.ai/artifact/9kRiZLUuxvtZUvqm2pQFDQ)
- [GitHub issue 113](https://github.com/cmhac/news-reader/issues/113)
