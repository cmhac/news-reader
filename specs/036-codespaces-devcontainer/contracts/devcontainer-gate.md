# Contract: `pnpm gate devcontainer`

Command-line interface of the new gate, in the style of the other gates (`tooling/README.md`).

```
pnpm gate devcontainer [--root DIR]
```

- Reads `.devcontainer/devcontainer.json` (JSON with comments), `.devcontainer/Dockerfile`, `.node-version`, `.python-version`, `package.json` and `.github/workflows/deploy-dev.yml` under `DIR` (default: the repo root).
- Exit codes: `0` every rule passes; `1` one or more rules fail (each printed on its own line, naming the file, what is wrong and how to fix it); `2` a file is missing or cannot be parsed.
- Rules: the table in [data-model.md](../data-model.md).
- Prints nothing secret: on a secret-looking value it prints the variable name only.

The test `tooling/tests/devcontainer.test.ts` runs the gate on fixtures (one good config, one per broken rule) and once on the real repo files.
