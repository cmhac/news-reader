# File formats

## deploy/required-env.yaml
```yaml
variables:
  - name: SUPABASE_ACCESS_TOKEN
    kind: secret
    consumers: [github-actions]
    store: github-actions
    environments: [dev, prod]
    phase: 0
    example_in: []
    where: GitHub repository, Settings, Secrets and variables, Actions
    failure_if_missing: Dev deploy skips migrations with a notice.
```

## deploy-plan output (stdout or $GITHUB_OUTPUT)
```text
migrate=true|false
migrate_reason=<text, names only>
migrations=true|false   # release only: any .sql file under supabase/migrations
hooks=true|false
hooks_reason=<text>
web=true|false
web_reason=<text>
```

## Workflow skip notice
Every skipped prod job writes one line to the job summary: `skipped: <job>: <reason>`. Reasons name secret names, never values.
