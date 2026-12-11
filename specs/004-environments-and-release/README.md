# Environments and release flow

## In short

Describes where the app runs (a development copy and, later, the real production copy) and how a change travels from the code repository to those places.

## What problem this solves

The app depends on several hosted services: Vercel for the website, Supabase for the database and sign-in, and Render for background jobs. Their setup needed to be written down in the repository, with no passwords or keys ever stored there, and with a release process ready before production exists.

## What changes

Adds configuration for the development database and website, a workflow that deploys to development when a change is merged, a release workflow that stays switched off until production exists, an empty blueprint for background jobs, a list of required settings by name only, a scanner that fails if a secret value is committed, and a setup page with the manual steps for Chris. Nothing changes in the app.

## Where it fits

Built on 001. Later extended by 017 (automatic database and job updates on merge) and 031 (installable device builds from release tags).

## Status

Shipped Dec 7, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [001-repo-scaffold](../001-repo-scaffold/)
- Related: [017-auto-migrate-dev](../017-auto-migrate-dev/)
- Related: [031-device-builds](../031-device-builds/)
