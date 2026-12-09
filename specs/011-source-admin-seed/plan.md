# Implementation Plan: Source admin and seed list

**Branch**: `011-source-admin-seed` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/011-source-admin-seed/spec.md`

## Summary

A local command-line tool, `source-admin`, in a new Python package `services/source-admin` (uv workspace member). It validates candidate feeds with one polite fetch, adds, lists, edits, pauses and removes sources and feeds in the `sources` and `feeds` tables, and imports and exports a version-controlled seed file (`services/source-admin/seed/sources.yaml`) that holds about 25 paywalled US outlets with their feeds, verification status and caveats. All data shapes come from `news-reader-contracts` (generated Pydantic models); the tool defines no copy of them. The catalogue sits behind a small `Catalogue` interface with an in-memory implementation (used by every test) and a PostgREST implementation (used for real, with the operator's service key from the environment). Decisions are in [research.md](research.md), shapes in [data-model.md](data-model.md), commands in [contracts/cli.md](contracts/cli.md).

## Technical Context

**Language/Version**: Python 3.11+ (repo runs 3.13)

**Primary Dependencies**: `httpx` (fetching and PostgREST calls), `defusedxml` (safe XML parsing), `PyYAML` (seed file), `pydantic` v2 via `news-reader-contracts`; CLI on stdlib `argparse` (no extra dependency). Exact pins in `pyproject.toml`, resolved into `uv.lock`.

**Storage**: Supabase Postgres, tables `sources` and `feeds` only, through PostgREST with the service key. No schema change.

**Testing**: pytest with fixtures in `tests/fixtures/` (RSS, Atom, news sitemap, broken, missing dates, huge) and `httpx.MockTransport`; fake in-memory catalogue. No network, no real database.

**Target Platform**: The operator's machine (Linux, macOS), run with `uv run source-admin`. Never deployed; not in `render.yaml`.

**Project Type**: Single Python package with console script.

**Performance Goals**: Import of 25 sources and about 60 feeds under 1 minute (SC-001); validation fetch timeout 15 s and 5 MiB size limit.

**Constraints**: Service key read from `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` only, never printed; polite fetching (identifiable user agent, no retries in one run, no block evasion); nothing about article text stored; only this feature's folders plus the minimal wiring below are touched.

**Scale/Scope**: Tens of sources, a few feeds each.

## Constitution Check

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | specify, clarify, plan, tasks, analyze, implement, converge in this PR | Pass |
| II Humans merge | PR left ready for Chris; agent never merges | Pass |
| III One agent file | No AGENTS.md | Pass |
| IV Strict phases | Phase 1; contract (007) merged; siblings 009, 010, 012 run in parallel with no shared files | Pass |
| V Contract is the source of truth | Uses generated models; no contract, migration or worker-core edit | Pass |
| VI Tests and coverage | Tests first; fixtures only; floor 90%, 100% of new lines | Pass |
| VII UI recordings | UI impact none | n/a |
| VIII Content rules | Reads only link, title, date from feeds; stores none of the text; no paywall bypass; polite polling headers; robots caveats recorded as notes, polling decision is Chris's (Dec 7) | Pass |
| IX Secrets | Key only from environment; `.env.example` lists names; tests use fake values; output redacts | Pass |
| X Gates identical | Package auto-discovered by the gates once it is a workspace member; coverage floor entry added | Pass |

**Post-design re-check**: unchanged, no violations.

## Project Structure

### Documentation (this feature)

```text
specs/011-source-admin-seed/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/cli.md          # commands, flags, exit codes, output
├── checklists/requirements.md
└── tasks.md                  # created by /speckit-tasks
```

### Source Code (repository root)

```text
services/source-admin/
├── pyproject.toml            # name "source-admin", script source-admin = source_admin.cli:main
├── README.md
├── seed/sources.yaml         # reviewed seed list (feeds with verification and notes)
├── src/source_admin/
│   ├── __init__.py
│   ├── cli.py                # argparse wiring, exit codes, output formatting
│   ├── catalogue.py          # Catalogue protocol, MemoryCatalogue, errors
│   ├── postgrest.py          # PostgrestCatalogue (httpx), env config
│   ├── fetch.py              # polite fetcher (user agent, timeout, size limit)
│   ├── parse.py              # RSS, Atom, news sitemap parsers -> entries (link, title, published)
│   ├── validate.py           # ValidationReport from fetch + parse
│   ├── seed.py               # seed model, load, validate-all, plan, apply, export
│   └── ops.py                # add, list, inspect, edit, pause, remove (use Catalogue)
└── tests/
    ├── fixtures/             # saved feed responses
    └── test_*.py
```

Wiring outside the package (the only other files touched): root `pyproject.toml` workspace members, `uv.lock`, `tooling/coverage-floors.json` (new `source-admin` entry), `services/.env.example` (names only), and `.github/generated/paths-filter.yml` if the generator output changes.

## Complexity Tracking

None.
