# Manual setup: what Chris sets by hand

Agents never hold or ask for secrets. You set each value yourself, in the service that uses it, and never paste one into a chat, pull request, commit message or file. The repo lists only the names. If a thread ever asks you for a value, say no.

Two kinds of entry:

- **secret**: a credential. Set it in the place named below. If one was ever committed or pasted somewhere, rotate it.
- **config**: a value that is not secret (a public URL, a user agent). Still set by hand in the provider, never in the repo.

The table below is generated from `deploy/required-env.yaml`. Edit that file, then run `pnpm gate deploy-config --write-docs`.

## Variables by phase

<!-- required-env:start -->
### Phase 0

| Name | Kind | Stored in | Environments | Where to set it | If it is missing |
| --- | --- | --- | --- | --- | --- |
| `SUPABASE_ACCESS_TOKEN` | secret | github-actions | dev, prod | GitHub repository, Settings, Secrets and variables, Actions. Create the personal access token in Supabase, Account, Access Tokens. | Dev and prod migrations skip with a notice. |
| `SUPABASE_DB_PASSWORD_DEV` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. The database password of news-reader-dev (Supabase, Project Settings, Database). | Dev migrations skip with a notice. |
| `VITE_SUPABASE_URL` | config | vercel | dev, prod | Vercel project, Settings, Environment Variables. Public project URL from Supabase, Project Settings, API. | The client cannot reach its database. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | config | vercel | dev, prod | Vercel project, Settings, Environment Variables. Publishable key from Supabase, Project Settings, API Keys. | The client cannot reach its database. |

### Phase 1

| Name | Kind | Stored in | Environments | Where to set it | If it is missing |
| --- | --- | --- | --- | --- | --- |
| `DATABASE_URL` | secret | render-group | dev, prod | Render, the environment group of that environment (news-reader-dev-env or news-reader-prod-env). | Workers cannot connect to the database. |
| `SUPABASE_URL` | config | render-group | dev, prod | Render, the environment group of that environment. Public project URL from Supabase, Project Settings, API. | Workers cannot reach the database. |
| `SUPABASE_SECRET_KEY` | secret | render-group | dev, prod | Render, the environment group of that environment. Secret key from Supabase, Project Settings, API Keys. | Workers cannot write to the database. |
| `POLLER_USER_AGENT` | config | render-group | dev, prod | Render, the environment group of that environment. | The news worker cannot identify itself politely to publishers. |
| `POLLER_CONTACT` | config | render-group | dev, prod | Render, the environment group of that environment. A contact address for publishers. | The news worker cannot identify itself politely to publishers. |
| `CLAUDE_ROUTINE_URL` | secret | render-group | dev, prod | Render, the environment group of that environment. Create the routine in Claude Code first. | Worker errors are not reported to the routine. |
| `CLAUDE_ROUTINE_TOKEN` | secret | render-group | dev, prod | Render, the environment group of that environment. | Worker errors are not reported to the routine. |
| `CLAUDE_ROUTINE_ENABLED` | config | render-group | dev, prod | Render, the environment group of that environment. Set to the exact value true to let workers fire the routine; anything else leaves direct firing off. | Direct firing stays off and errors wait for the hourly grouping routine. |
| `RESEND_API_KEY` | secret | supabase-auth | dev, prod | Supabase, Authentication, SMTP settings of that environment's project (Resend API key as the SMTP password). | Sign-in emails are not sent. |
| `GOOGLE_OAUTH_CLIENT_ID` | secret | supabase-auth | dev, prod | Supabase, Authentication, Providers, Google; also Edge Function secrets and the Render environment group. | Google sign-in and Gmail connect fail. |
| `GOOGLE_OAUTH_CLIENT_SECRET` | secret | supabase-auth | dev, prod | Supabase, Authentication, Providers, Google; also Edge Function secrets and the Render environment group. | Google sign-in and Gmail connect fail. |
| `GOOGLE_TOKEN_ENCRYPTION_KEY` | secret | supabase-vault | dev, prod | Supabase, Vault, one secret per environment. | Reader Google tokens cannot be stored or read. |

### Phase 2

| Name | Kind | Stored in | Environments | Where to set it | If it is missing |
| --- | --- | --- | --- | --- | --- |
| `GOOGLE_PUBSUB_SERVICE_ACCOUNT` | secret | render-group | dev, prod | Render, the environment group of that environment. A Google service account key for Pub/Sub. | The Gmail worker cannot receive push notifications. |

### Phase 4

| Name | Kind | Stored in | Environments | Where to set it | If it is missing |
| --- | --- | --- | --- | --- | --- |
| `RENDER_DEPLOY_HOOKS_PROD` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. One prod deploy hook URL per line, from each prod worker's Render settings. | The release skips the prod worker deploys. |
| `SUPABASE_DB_PASSWORD_PROD` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. The database password of news-reader-prod. | The release skips prod migrations and every later prod step. |
| `SUPABASE_PROJECT_REF_PROD` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. The prod project reference from Supabase, Project Settings, General. | The release skips prod migrations and every later prod step. |
| `VERCEL_TOKEN` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. Create the token in Vercel, Account Settings, Tokens. | The release skips the prod web app. |
| `VERCEL_ORG_ID` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. The team ID from Vercel, Team Settings. | The release skips the prod web app. |
| `VERCEL_PROJECT_ID_PROD` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. The project ID of news-reader-prod from Vercel, Project Settings. | The release skips the prod web app. |
| `APPLE_SIGNING_CREDENTIALS` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. From the Apple Developer account, set up in phase 4. | Mobile and desktop release jobs cannot sign. |
| `WINDOWS_SIGNING_CREDENTIALS` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. Chosen in phase 4. | Desktop release jobs cannot sign Windows builds. |
<!-- required-env:end -->

## What each step needs now (phase 0)

1. **GitHub Actions secrets** (repository Settings, Secrets and variables, Actions, "New repository secret"): `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD_DEV`. Without them the dev deploy skips its migration step and says so in the run summary. Nothing else breaks. There are no migrations until the data-contract feature (phase 1), so this can wait until then.
2. **Vercel `news-reader-dev` environment variables** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`): needed when the client first talks to Supabase (phase 1).
3. **Render** (cron jobs, spec 014): create the blueprint from `render.yaml`. It declares `news-ingest-dev` and `news-enrich-dev` (and the prod pair), each running every 10 minutes. In the `news-reader-dev-env` environment group enter `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT` and, if you want, `POLLER_USER_AGENT`. Render reads `PYTHON_VERSION` from the blueprint; if Render rejects `3.12.8` on the first deploy, change it to a version it lists. Check the first runs in the Render dashboard (Events and Logs) and the `worker_runs` table. Spec 016 adds `gmail-newsletters-dev` (and `gmail-newsletters-prod`), also every 10 minutes; it needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the same group, the values of the Google OAuth web client (see `specs/015-google-sign-in-gmail-access/runbook.md`).

## Run one real ingest by hand

Use this to see real items arrive in `news-reader-dev` before the cron jobs exist. It needs the seed from spec 011 loaded, and three variables in your shell: `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `POLLER_CONTACT`. Never commit them.

1. Pick two or three sources from the `sources` table (their `slug`).
2. Dry run, which fetches but writes nothing: `uv run python -m news_reader_scheduler ingest --sources slug1,slug2,slug3 --force --dry-run`
3. Real run: `uv run python -m news_reader_scheduler ingest --sources slug1,slug2,slug3 --force`
4. Run it again. It should report `new 0` and add no queue rows.
5. Work through the enrichment queue once: `uv run python -m news_reader_scheduler enrich` (this drains the whole queue, not only the chosen sources).
6. In Supabase check `items`, `enrichment_queue`, `worker_runs` and `feed_runs`.

`once` runs steps 3 and 5 together. `--budget SECONDS` changes the 7-minute stop. Details: `specs/014-news-scheduler-cron/contracts/cli.md`.

## Prod (phase 4)

Prod is not created until phase 4. When it is, in this order:

1. Create the Supabase prod project (Pro plan, in its own organization), then set `SUPABASE_PROJECT_REF_PROD` and `SUPABASE_DB_PASSWORD_PROD` as GitHub Actions secrets.
2. Create the Render prod environment from `render.yaml`, enter the group values, and put each worker's deploy hook URL, one per line, in `RENDER_DEPLOY_HOOKS_PROD`.
3. Create the Vercel project `news-reader-prod` with Root Directory `apps/client` and **no Git connection** (see `deploy/vercel-prod.project.json` for why), then set `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID_PROD`.
4. Push a `v*` tag. Every prod step that has its secrets runs, in order: prod migrations, Render deploy hooks, prod web. Steps without secrets skip with a notice. The release refuses to start migrating unless the dev deploy passed for the tagged commit.

Until every prod secret exists, pushing a `v*` tag changes nothing and the run stays green.

## Local database

See `docs/setup/local-database.md`.
