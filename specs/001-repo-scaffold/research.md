# Research: Repo scaffold

Versions below were checked on 2026-12-08 against the npm and PyPI registries.

| Topic | Decision | Rationale | Alternatives |
|-------|----------|-----------|--------------|
| Package manager | pnpm 12.26.0 via `packageManager` and corepack | Matches the plan; version exists on npm | npm workspaces (no strict store) |
| Task runner | Turborepo 2.11.14 with `--affected` | Plan decision | Nx |
| Hooks | lefthook 2.3.2 as npm devDependency, installed by `prepare` | Same pinned version everywhere, no system install | pre-commit (Python), husky |
| App | Ionic React 9.0.15 on Vite; React 19 | Plan decision. Ionic's router needs react-router 5 or 6 (peer range `>=6.4 <7`), so pin react-router 6 | Next.js (rejected by plan) |
| TS tests | Vitest 5.1.2 + @vitest/coverage-v8 | Plan decision | Jest |
| E2E, UI | @playwright/test 1.65.2, @axe-core/playwright 4.14.1 | Plan decision; webServer runs `pnpm dev:web` | Cypress |
| Layout | snug-cli 0.3.0 (bin `snug`) | Plan decision; no exit codes or baseline, so wrapper owns both | none |
| Python | uv 0.11, Python 3.11+, ruff 0.17.6, mypy 2.4.1, pytest 9.2.0, pytest-cov 7.1.0, diff-cover 12.0.0 | Plan decision | poetry |
| Lint and types | ESLint 10.16.0 flat config, Prettier 3.10.2, TypeScript 7.0.2 | Current majors. If TypeScript 7 or ESLint 10 break a plugin, fall back one major and note it | pin older |
| Video | ffmpeg for MP4, split by duration to stay under 10 MB | GitHub cap treated as 10 MB until experiments confirm | WebM only |

## Open risks to test early

1. Lefthook `use_stdin` for pre-push ref lines is untested (noted in project memory). Task 1 of the push guard proves it on a temp repo.
2. Snug 0.3.0 output format: capture a real sample into `tooling/tests/fixtures` before writing the parser.
3. Whether the sandbox can run Playwright with the preinstalled Chromium and Snug's own headless Chromium.
4. `gh pr comment --attach` requires gh 2.99+; the sandbox has 2.89. `record:ui` only produces clips and a manifest; posting is documented, not run here.
