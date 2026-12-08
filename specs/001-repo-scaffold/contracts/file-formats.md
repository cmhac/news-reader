# File formats

See [data-model.md](../data-model.md) for fields. `scopes.yaml` example:

```yaml
scopes:
  frontend:
    paths: ["apps/client/**", "apps/desktop/**", "packages/ui/**"]
  workers:
    paths: ["services/**", "packages/worker-core/**"]
  contracts:
    paths: ["packages/contracts/**"]
  database:
    paths: ["supabase/**"]
  specs:
    paths: ["specs/**", ".specify/**"]
  tooling:
    paths: ["tooling/**", "lefthook.yml", ".github/**", "pnpm-lock.yaml", "uv.lock"]
    all: true
```

`contracts` scope also triggers frontend and workers (`also: [frontend, workers]`). The Python smoke package `packages/py-smoke` belongs to `workers` through an extra path entry.
