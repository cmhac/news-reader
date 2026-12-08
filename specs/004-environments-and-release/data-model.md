# Data model: Environments and release flow

No database objects. The entities are files.

## Environment
`local | dev | prod`. Fields: database (local stack | `news-reader-dev` | `news-reader-prod`), workers (uv local | Render `dev` | Render `prod`), web app (Vite dev server | Vercel `news-reader-dev` | Vercel `news-reader-prod`), updated by (thread | merge to `main` | `v*` tag).

## Required variable (`deploy/required-env.yaml`)
- `name`: variable name, upper snake case
- `kind`: `secret | config` (secrets are never given values anywhere in the repo; config values like public URLs also stay out of the repo and live in the provider)
- `consumers`: list of `client | workers | github-actions | supabase-auth | edge-functions`
- `store`: `vercel | render-group | github-actions | supabase-auth | supabase-vault | edge-function-secrets`
- `environments`: subset of `dev, prod`
- `phase`: the phase that first needs it (0 to 4)
- `example_in`: `.env.example` paths that must list it (empty when the consumer is not in the repo)
- `where`: where in the provider's settings it is set
- `failure_if_missing`: one sentence

Validation: names unique per (name, environment); every `example_in` file lists the name and no `.env.example` lists a name absent from the file; every `phase <= 4` entry appears on the manual-setup page.

## Deploy plan (output of `deploy-plan`)
`{ workflow: "deploy-dev" | "release", jobs: { migrate: {run, reason}, hooks: {...}, web: {...} } }`, where `reason` names missing secret names or "no migrations", never values.

## Render skeleton
`projects[0] = news-reader`; `environments = [dev, prod]`; each with `envVarGroups` (`news-reader-dev-env`, `news-reader-prod-env`, empty `envVars`) and no `services`. Added blocks must name services `<worker>-dev` in `dev` and `<worker>-prod` in `prod`.
