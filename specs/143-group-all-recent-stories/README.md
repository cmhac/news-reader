# Story grouping checks every recent article

## In short

When several outlets publish the same story, the app folds their articles into one card. This change makes it compare each new article with every recent one, instead of only 1,000 of them.

## What problem this solves

On Dec 30, 2026, the feed showed a New York Times story and a Washington Post story about the same "Harry Potter" ratings as two separate cards. The job that groups stories asks the database for recent articles, and Supabase, which hosts the database, returns at most 1,000 rows per request. It gives no error when it cuts a list short. That was enough until Dec 29, when more outlets were added and the number of recent articles passed 3,000. Since then the job has missed many matches.

## What changes

The job reads the list in parts until it has all of it, and asks only for articles close enough in time to match something new. If a part can't be read, the run fails and is reported, so it never groups from an incomplete list. The same list is used to match newsletter sections to stories, so those matches become complete too. How alike two articles must be stays the same, and so does the order of the feed.

Big running stories can still split into several groups. That is a separate limit.

## Where it fits

This is part of the topics job, which runs every 10 minutes, gives each article its topics and groups matching stories. It was built in [113-topic-labels](../113-topic-labels/). The extra outlets came with [141-trending-stories](../141-trending-stories/). No screen changes.

## Status

Built, waiting for review (Dec 30 2026)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Topic labels and story groups](../113-topic-labels/)
- [Trending stories](../141-trending-stories/)
- [Issue 261](https://github.com/cmhac/news-reader/issues/261)
