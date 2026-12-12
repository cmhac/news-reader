# Split newsletters that share one sender address

## In short

Some publishers send several different newsletters from the same email address. This change makes the app treat each of them as its own newsletter, with its own name and its own approve or reject choice.

## What problem this solves

The New York Times sends its own newsletters, Wirecutter and NYT Cooking all from `nytdirect@nytimes.com`. The app kept one newsletter per email address and remembered only the first name it saw, so every email from that address showed up as "NYT Cooking", and the reader could only take all three or none.

## What changes

The app now tells newsletters apart by the email address and the sender name in the From line together. The first email from an address works as before. If a later email from the same address carries a different name, the app files it as a new newsletter that waits for the reader to approve or reject it on the senders page. Each newsletter keeps its own stored emails, its own "Open in Gmail" link and its own image setting. Names are compared loosely (spacing and capitals don't matter), and an email with no name counts as its own newsletter. The screens look the same; a shared address simply shows up as several rows. Emails already stored under the wrong name are not moved automatically; the guide in this folder explains how to reset an affected address by hand.

## Where it fits

This is a change to the Gmail worker, the background job that reads a reader's Gmail and picks out newsletters, and to the database table that lists newsletter senders. It builds on Gmail newsletter ingest (`016-gmail-newsletter-ingest`), the sender label from address (`020-sender-address-tagging`) and the senders page review (`035-senders-page-review`).

## Status

Built Dec 12 2026, pull request open, waiting for Chris to merge.

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [manual reset guide](quickstart.md)
- [GitHub issue 89](https://github.com/cmhac/news-reader/issues/89)
- [Sender label from address](../020-sender-address-tagging/)
- [Senders page review](../035-senders-page-review/)
