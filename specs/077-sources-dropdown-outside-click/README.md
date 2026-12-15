# Sources dropdown closes on any outside click

## In short

On a wide screen, the feed's "Show in feed" Sources list now closes when you click anywhere outside it: the sidebar on the left, the feed below, or the newsletter you are reading on the right.

## What problem this solves

With the list open on a wide screen, a click in the sidebar or in the newsletter did nothing. Only a click in the feed below closed it. The newsletter is shown in an embedded page, and clicks inside an embedded page are not seen by the rest of the app, so the list never heard about them. Readers had to hunt for a spot in the feed to dismiss it.

## What changes

Any click outside the list closes it, including a click inside the embedded newsletter (the app notices that the page lost focus to the embedded newsletter). A click on a link or button still does its normal job at the same time, so you never click twice. Clicks inside the list (the search box, an option, "Show hidden items") behave as before, and so do Escape and the tap-to-dismiss backdrop on phones.

## Where it fits

This is a small fix to the Sources list on the feed screen. It builds on the list's search box (`../058-source-filter-search/`) and the unread counts in it (`../059-hide-news-unread-counts/`). No new screens, no mockups and no database changes.

## Status

Approved, in progress

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Source search in the list](../058-source-filter-search/)
- [Unread counts](../059-hide-news-unread-counts/)
