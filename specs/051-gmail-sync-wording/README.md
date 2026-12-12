# Say "in sync" instead of "in step" for Gmail syncing

## In short

A wording fix. The app's offer to keep Gmail matched with the app now says "Keep Gmail in sync" and "Gmail sync: on/off" instead of "Keep Gmail in step".

## What problem this solves

The app can put a "News reader" label on newsletters in Gmail and keep read and unread the same in both places. When that was added, its offer used the phrase "in step", which is not how people usually talk about this. Chris noticed it while trying the app and asked for "in sync" or "synced" instead.

## What changes

Three pieces of text change, and nothing else:

- The one-time notice above the feed is titled "Keep Gmail in sync" (screen readers announce it by that name too).
- The line in Settings, under Gmail, reads "Gmail sync: off" with its Turn on button, or "Gmail sync: on".
- The message shown after coming back from Google's permission screen starts "Gmail sync is on."

How the notice behaves, where it appears and how it looks stay the same. The older feature's own write-up is updated so it quotes the new words.

## Where it fits

It changes wording added by the Gmail labels and read sync feature in `040-gmail-labels-sync`. It touches the feed and the Settings page of the reader app.

## Status

Approved, being built.

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [exact wording before and after](contracts/ui-copy.md)
- [Gmail labels and read sync](../040-gmail-labels-sync/)
- [GitHub issue 77](https://github.com/cmhac/news-reader/issues/77)
