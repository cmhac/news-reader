# Data model: Repo scaffold

No database. The entities are small files, all validated by tests.

- **Scope** (`tooling/scopes.yaml`): `name`, `paths[]` (globs), `checks[]`, optional `all: true` (tooling triggers every scope), optional `also[]` (scopes whose checks also run; `contracts` also runs `frontend` and `workers`). The `workers` scope includes `packages/py-smoke/**`.
- **CoverageFloor** (`tooling/coverage-floors.json`): `{ "<package>": { lines, branches, functions } }`, numbers 0 to 100. Invariant: only ever raised; starting value 90.
- **SnugBaseline** (`tooling/snug/baseline.yaml`): list of `{ route, width, rule, selector }` known errors. Starts empty. Changing it needs Chris's review.
- **RecordingManifest** (`.recordings/manifest.json`): `{ commit, clips: [{ file, route, width, mode, part }] }`.
- **VisualQaReport** (`specs/NNN-slug/visual-qa/report.json`): `{ hash, commit, modes[], findings[] }`. `hash` is sha256 over sorted `path:blobhash` of changed frontend files.
- **FeatureContext** (printed, not stored): feature number, directory, spec link, contract version or "none", PR checks status.
- **GateFailure** (message): `{ check, reproduce, fix[], doNot[], askChris }`.
