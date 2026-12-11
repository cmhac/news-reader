# Newsletter senders page: Open in Gmail, search, no badges

## In short

This makes it quicker to decide which email senders count as newsletters. Each sender gets an "Open in Gmail" button, the page gets a search box, and the small detection labels on waiting senders are gone.

## What problem this solves

The app lists Gmail senders that look like newsletters, waiting for an approve or reject. The labels ("Substack", "Says newsletter" and so on) only said how the app guessed, there was no quick way to see the actual email, and finding a sender rejected weeks ago meant scrolling every tab.

## What changes

- Every sender, whether waiting, approved or rejected, has an "Open in Gmail" link. It opens that sender's newest email in the reader's Gmail: in a new tab on the web and desktop, and in the phone's browser view on Android and iOS. If the app has not yet seen a message from that sender, the link opens a Gmail search for all mail from that address.
- To make that link, the Gmail worker (the background job that reads new mail) now keeps the ID of each sender's newest email. It stores only that ID and its time, never the email itself.
- A search box finds senders by name or address across all three tabs at once. Each tab shows how many match.
- "Reject all" is hidden while a search is active, so it can't reject senders that are out of view.
- The detection labels are removed.

## Where it fits

This changes the senders page under Sources, built in `../025-newsletter-screens/` and fed by the Gmail worker from `../016-gmail-newsletter-ingest/`. Links open through the same helper as news articles (`../033-system-browser-articles/`). Gmail is the only email service, but the link is built in one place so another service could be added later.

## Status

In progress

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [tasks](tasks.md)
- [Data model](data-model.md) and [quickstart checks](quickstart.md)
- [Mockups](design/README.md)
