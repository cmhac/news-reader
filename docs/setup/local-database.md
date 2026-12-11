# Local database

The repo holds Supabase CLI config in `supabase/config.jsonc` (the format the current CLI creates). `supabase/migrations` is empty until the data-contract feature adds the first migrations. `supabase/seed/seed.sql` is a placeholder.

1. Install the Supabase CLI (the version pinned in `.github/workflows/deploy-dev.yml`) and Docker.
2. From the repo root: `supabase start`. The local database comes up from `supabase/config.jsonc`, applies migrations and loads `supabase/seed/*.sql`.
3. `supabase stop` shuts it down.

In a GitHub codespace (`docs/setup/codespaces.md`) the CLI and Docker are already installed and running, so step 1 is done.

The dev project is `news-reader-dev` (project reference `qsbqhqliqrcvonscupyd`, an identifier, not a secret). Deploys to it happen in CI after a merge to `main`; threads do not push to it by hand.

## Pre-push check and cloud threads

Any push that changes `supabase/` runs `supabase db reset --local` and `supabase test db`, so the local stack must be running and the CLI installed. In a cloud thread (checked Dec 8, 2026):

1. Start the Docker daemon: `dockerd` in the background (the Docker client is installed but no daemon runs by default).
2. `npm install -g supabase@3.5.0`
3. `supabase start` (first start pulls the images, about a minute)
4. Push as usual.

`supabase test db` fails when there are no tests, so `supabase/tests/database/baseline.test.sql` keeps one. Later features add their own tests beside it.
