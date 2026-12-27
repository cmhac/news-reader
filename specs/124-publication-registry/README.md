# Publication registry

## In short

Each news outlet gets a list of the web addresses it publishes on, and stories that several people share on Bluesky can be added even when the outlet's own account didn't post them.

## What problem this solves

News reader finds stories by reading each outlet's official Bluesky account, and keeps only links on one web domain. Outlets that publish on a second address lose those stories: The Athletic, for example, links to a section of nytimes.com. Official accounts also post only part of what an outlet publishes, so many widely shared stories never arrive.

## What changes

In Admin, an outlet can have several domains, or just one section of a site, and sections can be left out. News reader also finds domains in the outlet's own posts: it adds the clear ones by itself and suggests the doubtful ones, such as YouTube or another outlet's site.

News reader also reads the public stream of new Bluesky posts, looks for links to every active outlet, and adds a recent story once three different people have shared it. This is always on. An administrator can change how many people it takes and can remove a story. The number of shares decides only whether a story gets in, never where it appears. No names or posts of those people are stored, but the address of the story's picture, which stays on Bluesky, contains the public account ID of one of them.

## Where it fits

It extends the Admin outlet screens from [078-admin-section](../078-admin-section/) and [106-bluesky-account-search](../106-bluesky-account-search/), and the job that reads news from Bluesky, from [018-bluesky-news-ingest](../018-bluesky-news-ingest/). Separate work on short links comes first. Reading publishers' own feeds is planned as a later feature.

## Status

Approved and built Dec 27 2026, in review in pull request 234. It starts for every outlet at the first pass after the merge, which also reads the past seven days of their own posts again. An outlet added later also starts with its past seven days

## Links

- [Full specification](spec.md)
- [How it will be built](plan.md)
- [Mockups](design/README.md)
