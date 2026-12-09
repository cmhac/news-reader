# Contract: GitHub secrets (set by hand by Chris)

| Name | Used by | Where to get it |
| --- | --- | --- |
| `SUPABASE_ACCESS_TOKEN` | migrations, seed, auth | Supabase, Account, Access Tokens (already listed) |
| `SUPABASE_DB_PASSWORD_DEV` | migrations | Supabase, news-reader-dev, Project Settings, Database (already listed) |
| `RENDER_API_KEY` | Render report | Render, Account Settings, API Keys |
| `GOOGLE_OAUTH_CLIENT_ID_DEV` | auth | Google Cloud OAuth client used for dev sign-in |
| `GOOGLE_OAUTH_CLIENT_SECRET_DEV` | auth | same OAuth client |

Names are checked against `deploy/required-env.yaml` and the workflow files by `pnpm gate deploy-config`. Prod gets `_PROD` twins in phase 4.
