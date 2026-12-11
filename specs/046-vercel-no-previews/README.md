# Stop Vercel preview deployments

## In short

Pushing work to a branch no longer publishes a test copy of the web app on Vercel. Only changes merged into `main` are published, to the dev site.

## What problem this solves

Vercel, the service that hosts the web app, was building a throwaway "preview" copy of the app for every push to every pull request. On Dec 11, 2026 that added up to 106 builds in one day, over the free plan's limit of 100, and all work stopped for up to a day. Most of those builds were for changes to documents, not to the app, and nobody looked at them: changes to screens are reviewed through recordings instead. Vercel's result was also a required check before merging, so a commit Vercel skipped could not be merged without starting a build by hand.

## What changes

- Vercel builds only `main`. The project setting and the settings file in the repository both say so, and an automatic check fails if someone turns branch builds back on or turns `main` off.
- Vercel is no longer a required check before merging. The project's own automated checks, which already build the app, are the only required check.
- The rules for agents say not to wait for preview builds and never to start a Vercel build by hand.

## Where it fits

This is part of how the project is built and deployed, not part of the app itself. It changes the deployment setup from [004-environments-and-release](../004-environments-and-release/) and the checks from [002-ci-checks](../002-ci-checks/). When a production site exists, the dev site becomes the place to try changes before release.

## Status

Built Dec 11, 2026; waiting to merge (pull request 83).

## Links

- [Full specification](spec.md)
- [004-environments-and-release](../004-environments-and-release/)
- [002-ci-checks](../002-ci-checks/)
