# Dev deploy automation

## In short

Makes merging a change automatically update the development environment's database, background jobs, list of outlets and sign-in settings, instead of Chris doing each by hand.

## What problem this solves

Every database change, new scheduled job or sign-in tweak needed manual steps in three different services after each merge. That was slow and easy to get wrong while many features landed in a day.

## What changes

After a merge to the main branch, a GitHub workflow applies new database changes to the development database, Render picks up changed job definitions on its own, the starting list of outlets is re-applied, and the sign-in settings kept in the repository are pushed to Supabase. Secrets stay in GitHub's secret storage. Pull requests that change the database get a read-only preview. Each run ends with a summary. Nothing changes in the app.

## Where it fits

Extends the release workflows from 004 and the outlet list from 011. Production will reuse it later. (The folder is named for its first part, database changes, because the scope grew after the branch was created.)

## Status

Shipped Dec 9, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [004-environments-and-release](../004-environments-and-release/)
- Related: [011-source-admin-seed](../011-source-admin-seed/)
