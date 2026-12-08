# Local database

The repo holds Supabase CLI config in `supabase/config.jsonc` (the format the current CLI creates). `supabase/migrations` is empty until the data-contract feature adds the first migrations. `supabase/seed/seed.sql` is a placeholder.

1. Install the Supabase CLI (the version pinned in `.github/workflows/deploy-dev.yml`) and Docker.
2. From the repo root: `supabase start`. The local database comes up from `supabase/config.jsonc`, applies migrations and loads `supabase/seed/*.sql`.
3. `supabase stop` shuts it down.

The dev project is `news-reader-dev` (project reference `qsbqhqliqrcvonscupyd`, an identifier, not a secret). Deploys to it happen in CI after a merge to `main`; threads do not push to it by hand.
