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
| `SUPABASE_ACCESS_TOKEN_DEV` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. A Supabase access token scoped to the dev project only (Supabase, Account, Access Tokens), with Database read-write (migrations), Migrations read-write, API keys read and Auth Config read-write; see the dev deploy section below. | A dev run that needs it fails and names it. |
| `SUPABASE_DB_PASSWORD_DEV` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. Optional: leave it unset to use a short-lived CLI login role instead. The database password of news-reader-dev (Supabase, Project Settings, Database). | Nothing; migrations then use a short-lived CLI login role through the connection pooler. |
| `VITE_SUPABASE_URL` | config | vercel | dev, prod | Vercel project, Settings, Environment Variables. Public project URL from Supabase, Project Settings, API. | The client cannot reach its database. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | config | vercel | dev, prod | Vercel project, Settings, Environment Variables. Publishable key from Supabase, Project Settings, API Keys. | The client cannot reach its database. |

### Phase 1

| Name | Kind | Stored in | Environments | Where to set it | If it is missing |
| --- | --- | --- | --- | --- | --- |
| `RENDER_API_KEY` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. Create the API key in Render, Account Settings, API Keys. | The dev deploy cannot report the Render blueprint sync and fails the run when render.yaml changed. Pull requests skip Render's validation of render.yaml. |
| `GOOGLE_OAUTH_CLIENT_ID_DEV` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. The client ID of the Google OAuth client used for dev sign-in (the same one entered in Supabase, Authentication, Providers, Google). | A dev auth config run fails and names it. |
| `GOOGLE_OAUTH_CLIENT_SECRET_DEV` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. The client secret of the same Google OAuth client. | A dev auth config run fails and names it. |
| `RESEND_API_KEY_DEV` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. A Resend API key with Sending access, limited to the domain news-reader.chrishacker.io (Resend, API Keys, Create API key). The dev deploy copies it into the invitations Edge Function as RESEND_API_KEY (spec 096). | The dev Edge Functions deploy fails and names it; nothing is deployed. |
| `DATABASE_URL` | secret | render-group | dev, prod | Render, the environment group of that environment (news-reader-dev-env or news-reader-prod-env). | Workers cannot connect to the database. |
| `SUPABASE_URL` | config | render-group | dev, prod | Render, the environment group of that environment. Public project URL from Supabase, Project Settings, API. | Workers cannot reach the database. |
| `SUPABASE_SECRET_KEY` | secret | render-group | dev, prod | Render, the environment group of that environment. Secret key from Supabase, Project Settings, API Keys. On dev, set it on the newsletter-training-dev service too, which does not use the group. | Workers cannot write to the database. |
| `POLLER_USER_AGENT` | config | render-group | dev, prod | Render, the environment group of that environment. | The news worker cannot identify itself to Bluesky and the link shorteners it asks. |
| `POLLER_CONTACT` | config | render-group | dev, prod | Render, the environment group of that environment. A contact address or URL, sent in the user agent. | The news worker cannot identify itself to Bluesky and the link shorteners it asks. |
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
| `ANTHROPIC_API_KEY` | secret | render-group | dev | Render, on the newsletter-training-dev service itself, never in the shared group. A key from the Claude Console made for this job only. | The classifier training job stops before it writes anything. Nothing else uses it. |
| `TRAINING_MODE` | config | render-group | dev | Render, on the newsletter-training-dev service itself. One of trial, full or retrain. | The classifier training job runs the small trial. |
| `TRAINING_DATASET` | config | render-group | dev | Render, on the newsletter-training-dev service itself, only for retrain. The name of the run whose dataset to train on. | A retrain stops with a message. Other modes ignore it. |
| `GOOGLE_PUBSUB_SERVICE_ACCOUNT` | secret | render-group | dev, prod | Render, the environment group of that environment. A Google service account key for Pub/Sub. | The Gmail worker cannot receive push notifications. |

### Phase 3

| Name | Kind | Stored in | Environments | Where to set it | If it is missing |
| --- | --- | --- | --- | --- | --- |
| `ANDROID_KEYSTORE_BASE64` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. The Android signing key (PKCS12, alias newsreader) as base64, made once on your own computer; steps in docs/setup/install-on-devices.md. Keep the key file backed up. | Device builds sign the APK with a one-off key and name it not-updatable, so each new APK needs an uninstall first. |
| `ANDROID_KEYSTORE_PASSWORD` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. The password chosen when making the Android signing key (store and key password are the same). | Same as ANDROID_KEYSTORE_BASE64. |
| `VAPID_PRIVATE_KEY` | secret | render-group | dev, prod | Render, the environment group of that environment. The private half of the Web Push key pair made once per environment (steps in specs/102-push-alerts-badge/quickstart.md); its public half is VITE_VAPID_PUBLIC_KEY. | The alerts worker logs that Web Push is off; browser and Home Screen devices get no alerts until it is set. |
| `VAPID_SUBJECT` | config | render-group | dev, prod | Render, the environment group of that environment. A contact for push services, starting with mailto: or https://. | Same as VAPID_PRIVATE_KEY. |
| `FCM_SERVICE_ACCOUNT_JSON` | secret | render-group | dev, prod | Render, the environment group of that environment. The whole JSON key of a Firebase service account allowed to send messages (Firebase console, Project settings, Service accounts). | The alerts worker logs that Android alerts are off; Android devices get no alerts until it is set. |
| `VITE_VAPID_PUBLIC_KEY` | config | vercel | dev, prod | Vercel project, Settings, Environment Variables. The public half of the Web Push key pair of that environment (base64url). | Settings says alerts are not available yet in browsers and Home Screen apps. |
| `GOOGLE_SERVICES_JSON_BASE64` | secret | github-actions | dev | GitHub repository, Settings, Secrets and variables, Actions. The Firebase google-services.json of the Android app, as base64; the Android builds write it into the app only when set. | The Android app builds as before and Settings says alerts are not available yet on Android. |

### Phase 4

| Name | Kind | Stored in | Environments | Where to set it | If it is missing |
| --- | --- | --- | --- | --- | --- |
| `RENDER_DEPLOY_HOOKS_PROD` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. One prod deploy hook URL per line, from each prod worker's Render settings. | The release skips the prod worker deploys. |
| `SUPABASE_ACCESS_TOKEN_PROD` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. A Supabase access token scoped to the prod project only. | The release skips prod migrations and every later prod step. |
| `SUPABASE_DB_PASSWORD_PROD` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. The database password of news-reader-prod. | The release skips prod migrations and every later prod step. |
| `SUPABASE_PROJECT_REF_PROD` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. The prod project reference from Supabase, Project Settings, General. | The release skips prod migrations and every later prod step. |
| `VERCEL_TOKEN` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. Create the token in Vercel, Account Settings, Tokens. | The release skips the prod web app. |
| `VERCEL_ORG_ID` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. The team ID from Vercel, Team Settings. | The release skips the prod web app. |
| `VERCEL_PROJECT_ID_PROD` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. The project ID of news-reader-prod from Vercel, Project Settings. | The release skips the prod web app. |
| `APPLE_SIGNING_CREDENTIALS` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. From the Apple Developer account, set up in phase 4. | Mobile and desktop release jobs cannot sign. |
| `WINDOWS_SIGNING_CREDENTIALS` | secret | github-actions | prod | GitHub repository, Settings, Secrets and variables, Actions. Chosen in phase 4. | Desktop release jobs cannot sign Windows builds. |
<!-- required-env:end -->

## Dev deploy automation (spec 017)

Merging to `main` brings the dev environment in line with the repository, by itself. The "Deploy dev" workflow runs five automations, each only when its own files changed (a manual start runs all five):

| Automation | Runs when this changes | What it does | Secrets it needs |
| --- | --- | --- | --- |
| Migrations | `supabase/migrations/**` | `supabase db push` to the dev project. Never repairs or resets history. | `SUPABASE_ACCESS_TOKEN_DEV` (and `SUPABASE_DB_PASSWORD_DEV` only as a fallback) |
| Render | `render.yaml` | Render's own Auto Sync deploys the blueprint. The workflow reports what it did and which variables are still unset. | `RENDER_API_KEY` |
| Source seed | `services/source-admin/seed/**` | Adds and updates sources and their Bluesky accounts after migrations. Never deletes. | `SUPABASE_ACCESS_TOKEN_DEV` |
| Auth settings | `supabase/config.jsonc` | Sends only the keys under `remotes.dev.auth` to the dev project's auth settings. | `SUPABASE_ACCESS_TOKEN_DEV`, `GOOGLE_OAUTH_CLIENT_ID_DEV`, `GOOGLE_OAUTH_CLIENT_SECRET_DEV` |
| Edge Functions (spec 089) | `supabase/functions/**`, `packages/gmail-edge/src/**` | Sets the functions' `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` secrets through the Management API, then `supabase functions deploy gmail-approval --use-api` (no Docker). Runs after migrations. | `SUPABASE_ACCESS_TOKEN_DEV`, `GOOGLE_OAUTH_CLIENT_ID_DEV`, `GOOGLE_OAUTH_CLIENT_SECRET_DEV` |

A missing secret fails the run and names it. Each run ends with a summary per automation in the run's Summary tab.

One-time setup:

1. **GitHub Actions secrets** (repository Settings, Secrets and variables, Actions, "New repository secret"): the four names above (`SUPABASE_DB_PASSWORD_DEV` is only a fallback if token-only database access does not work). `SUPABASE_ACCESS_TOKEN_DEV` is a personal access token from Supabase, Account, Access Tokens. The two Google values are the client ID and secret of the OAuth client from the spec 015 runbook.

   The dev token must be scoped to the dev project only (Supabase, Account, Access Tokens), with at least: Database (Read and write: the migration step creates a short-lived CLI login role, then drops it; GitHub runners have no IPv6, so it connects through the IPv4 session pooler, whose host is in `tooling/src/deploy/targets.ts`), Project Settings (Read), Migrations (Read and write), API Keys and API key secrets (Read: the seed sync fetches the service key at run time), Auth Config (Read and write) and, since spec 089, Edge Functions and Edge Functions secrets (Read and write: the functions step sets secrets and deploys). With `SUPABASE_DB_PASSWORD_DEV` set, migrations use that password through the pooler instead of the login role. SSL enforcement and Token access are on for news-reader-dev (Dec 9, 2026); they are not needed by the login-role path but do no harm. Through the Management API: `PUT /v1/projects/{ref}/ssl-enforcement` with `{"requestedConfig":{"database":true}}`, then `PUT /v1/projects/{ref}/jit-access` with `{"state":"enabled"}`.
2. **Render blueprint link** (once, in the Render dashboard, by you; agents do not create it): New, Blueprint, pick `cmhac/news-reader`, branch `main`, path `render.yaml`, **Auto Sync on**. Approve the first sync. Secrets marked `sync: false` are entered by hand on each service.
3. **Check it works**: Actions, Deploy dev, Run workflow. Expect migrations applied (or up to date), the seed imported, auth settings applied and a Render report. Run it again: every automation should say "up to date" (the auth run re-sends the Google secret, which Supabase never returns).
4. **Optional**: add the check "Migration preview" to the `main` ruleset's required checks, so a pull request whose migrations would not apply cannot merge. It always starts and skips itself when no migration changed or when the pull request comes from a fork.

## Vercel dev project and required checks (spec 046)

The repository uses no preview deployments. Only merges to `main` deploy `news-reader-dev`; pushes to other branches never deploy. Agents never start a Vercel deployment by hand (the Vercel connector, the CLI or the API), not to satisfy a check and not to preview a branch: each one counts against the Hobby limit of 100 deployments a day, which the project hit on Dec 11, 2026 (106 deployments, 89 of them previews). Screen changes are reviewed through recordings, not previews.

- **Settings to keep** (recorded in `deploy/vercel-dev.project.json`, checked by `pnpm gate deploy-config`): production branch `main`, root directory `apps/client`, preview deployments off. Preview deployments were turned off through the Vercel API (`previewDeploymentsDisabled: true`) on Dec 11, 2026. Do not use the Ignored Build Step to stop previews: builds it cancels still count toward the limit.
- **Required checks on `main`** (GitHub, repository Settings, Rules, Rulesets, `default`): only "CI summary". "Vercel" was removed on Dec 11, 2026, because a commit Vercel does not build posts no status and would block the merge. CI's Android and desktop jobs build the client on every frontend change, so a broken build still fails CI summary.
- **Temporary stop of `main` deploys (Dec 11 to 12, 2026)**: while the daily limit was blocked, the project's Ignored Build Step was set to `exit 0`, so merges to `main` start a deployment that Vercel cancels before building. To turn deploys back on, set Build and Deployment, Ignored Build Step, back to "Automatic" (through the API: `commandForIgnoringBuildStep: null`).

## What each step needs now

1. **Vercel `news-reader-dev` environment variables** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`): needed when the client first talks to Supabase.
2. **Render** (cron jobs, specs 018 and 016): create the blueprint link above from `render.yaml`. It declares `news-ingest-dev` (and `news-ingest-prod`), which reads the outlets' Bluesky accounts every 10 minutes. In the `news-reader-dev-env` environment group enter `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT` and, if you want, `POLLER_USER_AGENT`. Render reads `PYTHON_VERSION` from the blueprint; if Render rejects `3.12.8` on the first deploy, change it to a version it lists. Check the first runs in the Render dashboard (Events and Logs) and the `worker_runs` and `account_runs` tables. Spec 016 adds `gmail-newsletters-dev` (and `gmail-newsletters-prod`), also every 10 minutes; it needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the same group, the values of the Google OAuth web client (see `specs/015-google-sign-in-gmail-access/runbook.md`). Other worker secrets follow each worker's runbook.
3. **Render, once, after spec 018 merges** (by you): delete the two enrichment cron jobs that spec 018 took out of `render.yaml` (one in dev and one in prod; their names have `enrich` where the ingest jobs have `ingest`). Render keeps a service whose block leaves the blueprint ("removing a definition from a Blueprint file does not delete the corresponding resource", [Render's Blueprint documentation](https://render.com/docs/infrastructure-as-code), read Dec 9, 2026). Wait for the blueprint sync that follows the merge, then delete each one in its own Settings page. The old jobs can do no harm in the meantime: their code and their database tables are gone, so a run only fails.

## Run one real ingest by hand

Use this to see real items arrive in `news-reader-dev`. It needs the seed's accounts loaded (the dev deploy does that after a merge) and three variables in your shell: `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `POLLER_CONTACT`. Never commit them.

1. See the accounts: `uv run source-admin account list` (this command needs `SUPABASE_SERVICE_ROLE_KEY` in place of `SUPABASE_SECRET_KEY`).
2. Dry run, which reads Bluesky but writes nothing: `uv run python -m news_reader_news_bluesky ingest --sources wapo,la-times --dry-run`
3. Real run: the same without `--dry-run`.
4. Run it again. It should report `items new 0`.
5. In Supabase check `items` (headline, most with a description and an image address on `cdn.bsky.app`), `item_posts` (the posts, with like, repost, reply and quote counts), `account_runs` and `worker_runs`.

`--force` reads the chosen accounts even while they are backing off after failures. `--budget SECONDS` changes the 7-minute stop. Details: `specs/018-bluesky-news-ingest/contracts/cli.md` and `specs/018-bluesky-news-ingest/quickstart.md`.

To add or remove an outlet's account: `uv run source-admin account add <handle> --source <slug>` and `uv run source-admin account remove <handle>` (see `services/source-admin/README.md`), or edit the `source_accounts` table directly.

## Classifier training job (spec 117)

`newsletter-training-dev` on Render makes the newsletter model from made-up mail. It never runs on its own. Once, after the blueprint adds it, open the service, then Environment, and add `ANTHROPIC_API_KEY` and `SUPABASE_SECRET_KEY`. Each paid run needs Chris's approval. The steps, including the private test list, are in `specs/117-synthetic-classifier-training/quickstart.md`.

## Prod (phase 4)

Prod is not created until phase 4. When it is, in this order:

1. Create the Supabase prod project (Pro plan, in its own organization), then set `SUPABASE_PROJECT_REF_PROD` and `SUPABASE_DB_PASSWORD_PROD` as GitHub Actions secrets.
2. Create the Render prod environment from `render.yaml`, enter the group values, and put each worker's deploy hook URL, one per line, in `RENDER_DEPLOY_HOOKS_PROD`.
3. Create the Vercel project `news-reader-prod` with Root Directory `apps/client` and **no Git connection** (see `deploy/vercel-prod.project.json` for why), then set `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID_PROD`.
4. Set the prod Edge Function secrets once by hand (Supabase dashboard, Edge Functions, Secrets): `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` of the prod Google client (spec 089). The release deploys `gmail-approval` after prod migrations, and the prod token needs the Edge Functions permissions above.
5. Push a `v*` tag. Every prod step that has its secrets runs, in order: prod migrations and Edge Functions, Render deploy hooks, prod web. Steps without secrets skip with a notice. The release refuses to start migrating unless the dev deploy passed for the tagged commit.

Until every prod secret exists, pushing a `v*` tag changes nothing and the run stays green.

## Local database

See `docs/setup/local-database.md`.
