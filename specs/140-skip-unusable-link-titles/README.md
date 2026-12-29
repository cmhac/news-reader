# Skip unusable link-preview headlines

## In short

When the app builds its news feed from outlets' posts on Bluesky, it will now ignore posts whose link preview has no real headline: one that is only a web address, or the title of a "prove you are human" page.

## What problem this solves

The app takes each story's headline from the link preview attached to a Bluesky post. Longreads, which links to stories on many other sites, sometimes posted previews that were broken. One showed a bare web address as its title. Another showed "Client Challenge", the title of a bot-check page, with the text "Please enable JavaScript to proceed" below it. The app copied these as they were, so two Longreads stories on the dev feed look broken.

## What changes

The ingest job checks each preview title before it saves a story. A title that is just a web address, or exactly a known bot-check phrase such as "Client Challenge" or "Just a moment...", is skipped and counted in the usual weekly record of skipped posts. A real headline that only contains those words is kept. A skipped post never overwrites a story that already has a good headline. Nothing is fetched from the publisher to find a better title. The two existing bad rows on dev are deleted by hand once the fix is live.

## Where it fits

This is part of the Bluesky news ingest, the job that reads outlets' official accounts and public posts and turns their links into feed stories. It builds on [018-bluesky-news-ingest](../018-bluesky-news-ingest/) and [124-publication-registry](../124-publication-registry/). No screen changes.

## Status

Built, waiting for review

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Bluesky news ingest](../018-bluesky-news-ingest/)
- [Publication registry](../124-publication-registry/)
