# Search the feed's source filter

## In short

The feed's Sources list gets a search box beside its "Show in feed" heading, so you can type part of a newsletter's or outlet's name and jump straight to it instead of scrolling.

## What problem this solves

On the feed, the Sources button opens a list of every source in your feed with its unread count. With around 50 newsletters plus the news outlets, finding one source on a phone means a long scroll. Chris asked for a search box in the empty space next to the list's heading.

## What changes

A search box, styled like the one on the newsletter senders page, appears to the right of the "Show in feed" heading (or just below it on very narrow phones). As you type, the list narrows to sources whose names contain the text, ignoring capital letters. "All sources" always stays at the top. If nothing matches, the list says so and offers to clear the search. A clear button (or the Escape key) empties the box. On a computer the cursor starts in the box so you can type at once; on a phone the keyboard stays down until you tap it. The search is forgotten when the list closes, sources you have hidden from your feed are not searched, and it works with a keyboard and a screen reader, which hears how many sources match. The "Show hidden items" switch at the bottom stays as it is. Nothing new is stored and the server does not change.

## Where it fits

It adds to the feed's source filter from 023-client-feed, as later changed by 034-feed-quick-fixes, 038-feed-item-colors and 043-feed-pin-hide-banner. The box copies the look and matching of the senders search from 035-senders-page-review.

## Status

Built Dec 12, 2026 (pull request 110). Replaced by [122](../122-sources-list-follow-back/): the feed's Sources panel is gone, and search is on the Sources page.

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [research](research.md)
- [Mockups](design/README.md)
- [GitHub issue 109](https://github.com/cmhac/news-reader/issues/109)
- [Client feed](../023-client-feed/)
- [Pinned newsletters, hiding and the senders banner](../043-feed-pin-hide-banner/)
- [Senders page review](../035-senders-page-review/)
