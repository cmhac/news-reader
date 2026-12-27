# Learn short-link services from outlets' own accounts

## In short

News reader works out for itself which short-link services an outlet uses, so its stories stop going missing. Admin warns when most of an outlet's stories are being skipped.

## What problem this solves

News reader finds stories by reading each outlet's official Bluesky account. Many outlets post short links, such as `dlvr.it/TWqbnw`, which redirect to the real story. News reader follows only 11 such services, from a fixed list. Grist uses one that isn't on it, so every Grist story was dropped and nothing said so. A check of 67 outlets' accounts found 10 missing services.

## What changes

- When an outlet's own account posts a short link from an unknown service, News reader asks that address where it redirects, without reading any page. If it leads to the outlet's site, the story is added and the service is remembered.
- Addresses that turn out to be something else are not asked again.
- Stories missed in the past week are added, in their original place in the feed.
- Admin marks an outlet when more than half of its story links are being skipped, and shows where they went. An admin can ask for another check.
- Add outlet shows a note when an account's links are likely to be skipped.

## Where it fits

It changes the job that reads Bluesky every 10 minutes, built in `018-bluesky-news-ingest`, and relaxes that feature's rule against contacting unknown addresses. The warning is in the Admin section from `078-admin-section`. A planned publication registry, which tracks each outlet through several routes, will build on it.

## Status

Built, waiting for Chris's review.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Bluesky news ingest](../018-bluesky-news-ingest/)
- [Admin section](../078-admin-section/)
