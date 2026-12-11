# Data model: dev Vercel settings record

File `deploy/vercel-dev.project.json` (new). A record of the settings of the Git-connected dev project, not a file Vercel reads.

| Field | Value | Rule checked by the deploy-config gate |
| --- | --- | --- |
| `name` | `news-reader-dev` | none (informational) |
| `rootDirectory` | `apps/client` | must be `apps/client` |
| `gitRepository` | `cmhac/news-reader` | must be set (dev is Git-connected) |
| `productionBranch` | `main` | must be `main` |
| `previewDeploymentsDisabled` | `true` | must be `true` |
| `note` | plain-English explanation | must mention previews |

Unchanged: `deploy/vercel-prod.project.json` (gains a pointer to the dev record in its note) and `apps/client/vercel.json` (still must not turn off Git deployments, so `main` keeps deploying dev).
