# Publication registry

## In short

Each news outlet gets a list of the web addresses it publishes on, and stories that several people share on Bluesky can be added even when the outlet's own account didn't post them.

## What problem this solves

News reader finds stories by reading each outlet's official Bluesky account, and keeps only links on one web domain. Outlets that publish on a second address lose those stories: The Athletic, for example, links to a section of nytimes.com. Official accounts also post only part of what an outlet publishes, so many widely shared stories never arrive.

## What changes

In the Admin section, an administrator can list several domains for an outlet, or just one section of a site, and can leave sections out. News reader suggests domains it sees often in the outlet's own posts.

An administrator can also turn on shared links. News reader then reads the public stream of new Bluesky posts, looks for links to that outlet, and adds a recent story once three different people have shared it. A trial shows what would be added before anything reaches a reader. The number of shares decides only whether a story gets in, never where it appears. News reader stores no names or posts of the people who shared it. The address of the story's picture, which stays on Bluesky, does contain the public account ID of one of them.

## Where it fits

It extends the Admin outlet screens from [078-admin-section](../078-admin-section/) and [106-bluesky-account-search](../106-bluesky-account-search/), and the job that reads news from Bluesky, from [018-bluesky-news-ingest](../018-bluesky-news-ingest/). Separate work on short links comes first. Reading publishers' own feeds is planned as a later feature.

## Status

Approved and built Dec 27 2026, in review in pull request 234. After the merge, The New York Times and The Washington Post go on trial first

## Links

- [Full specification](spec.md)
- [How it will be built](plan.md)
- [Mockups](design/README.md)
