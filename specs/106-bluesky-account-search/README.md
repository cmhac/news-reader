# Search Bluesky accounts when adding outlets

## In short

Administrators can find a news outlet's Bluesky account by typing the outlet's name, pick it from a list of results, and see whether Bluesky has verified each account.

## What problem this solves

The app reads news from outlets' official Bluesky accounts. To add a new outlet, an administrator used to have to know the account's exact handle (its Bluesky username, such as tampabaytimes.bsky.social) before starting. Finding that meant searching Bluesky separately, and telling the real account apart from fan, staff, mirror and bot accounts took guesswork.

## What changes

The Add outlet screen in the Admin section gets a search box that takes a name, such as "Tampa Bay Times". It lists the matching Bluesky accounts, in the order Bluesky ranks them, with avatar, name, handle, follower count and a short bio. Each result shows Bluesky's own blue-check verification and who granted it: Bluesky itself, or a trusted organisation such as a newspaper verifying its own sections. Results that are already in the app say which outlet they belong to. The administrator can open any result's full profile (banner, bio, follower and post counts, recent posts) before choosing it. Choosing an account continues into the existing add flow. Typing an exact handle or a Bluesky profile link still goes straight to that account.

## Where it fits

It extends the Admin section's Add outlet and Add account screens from [078-admin-section](../078-admin-section/). The app's news reading from Bluesky ([018-bluesky-news-ingest](../018-bluesky-news-ingest/)) is unchanged. Nothing new is stored; the search asks Bluesky's public directory from the administrator's browser.

## Status

Built Dec 18 2026 in pull request 199; waiting for review

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Admin section](../078-admin-section/)
- [Bluesky news ingest](../018-bluesky-news-ingest/)
