# Feature Specification: Contract changes in any pull request

**Feature Branch**: `021-contract-changes-in-any-pr`

**Created**: 2026-12-10

**Status**: Draft

**UI impact**: none

**Input**: User description: "this PR can have the contract change. also, we will remove the requirement that contract changes be made in their own PR." (Chris, Dec 10, 2026). Remove the rule that changes to the shared data contract must be made in their own pull request or contract-change feature, everywhere it is written or enforced, while keeping the checks that keep the contract valid.

## Clarifications

### Session 2026-12-10

- Q: Rules alone don't stop an agent from bypassing the process, so what technical enforcement replaces the branch guard? → A: Replace it with new checks (Chris, Dec 10): keep every existing contract correctness check, and add (1) every public database table must have a contract schema, (2) a pull request that adds or changes a migration must also add or change a database test, (3) CI summary flags every pull request that changes the data contract and lists the files. If no such enforcement were possible, Chris would keep the current guard instead.
- Q: What happens to the `contract-change` skill? → A: Rewrite it as the steps a feature follows to change the contract in its own pull request (Chris, Dec 10); it is not deleted.

## Background

The shared data contract (the JSON Schemas in `packages/contracts`, the types generated from them, the database migrations, database tests and seed in `supabase/`, and the worker-core interfaces) is the single source of truth for every table and item shape (constitution principle V). Since spec 007, the same principle has also said that only the data-contract feature or an explicit contract-change feature may edit it, and that every other feature must ask the coordinator for a change and wait for that separate pull request.

That rule is written or enforced in these places on `main` (Dec 10, 2026):

- Constitution principle V (version 2.0.0) and the governance it carries.
- `CLAUDE.md`: the Workflow line "Stay in your own feature's folders ... ask the coordinator (see the `contract-change` skill)", the Contract section's last sentence, and the Skills table row for `contract-change`.
- The `contract-change` skill, which tells a feature to send a request and code against temporary fixtures until a contract feature merges.
- The `db-migration` skill, which sends contract migrations through the `contract-change` skill first.
- The contract guard gate, which fails any commit, push or CI run that touches a guarded contract path from a branch whose slug is not `data-contract`, `contract-change*` or `*-contract-update`. It carries a list of one-off exceptions (today `018-bluesky-news-ingest`), and it runs as a pre-commit job, in CI through the same job list, in the hooks self-test, and is described in `tooling/README.md`.
- Tests that pin the rule's wording (the skills and `CLAUDE.md` tests in `tooling/claude-hooks/tests/`, and the contract guard and CI command tests in `tooling/tests/`).

In practice the rule has cost more than it saved: spec 018 (PR 31) needed a one-off exception decided by Chris, and spec 020 (PR 32) needed the same decision for a one-word enum value. Chris decided on Dec 9 (8:25 PM ET) and again on Dec 10 that a feature may carry the contract change it needs in its own pull request.

The contract guard enforces only *which branch* edits the contract, never *whether the edit is correct*. Chris still sees every contract change, because he approves every spec and merges every pull request. Because written rules alone do not stop an agent from skipping steps, the guard is replaced by technical checks on the change itself (see Clarifications).

The separate checks that keep the contract correct are not part of this rule and stay: the `contracts` gate (schema validity, no redefinitions of contract types, generated types in sync, cross-language fixtures, `x-version` and `packages/contracts/VERSION` raised when schemas change, a major bump for breaking changes), the database tests, and the rule that generated types derive from the schemas and are never edited by hand.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A feature changes the contract in its own pull request (Priority: P1)

A feature thread finds that its work needs a new field, enum value or table. It edits the schema, regenerates the types, bumps the versions, adds fixtures and the migration, and commits all of that together with the code that uses it, on its own feature branch, in its own pull request. No hook, CI check or written rule stops it or tells it to ask for a separate pull request.

**Why this priority**: This is the decision itself. Without it, open work such as spec 020 still needs a one-off exception.

**Independent Test**: On a branch named like any ordinary feature (for example `099-some-feature`), commit a change to a schema, a migration and the seed. The commit and push hooks pass, and the CI summary for that change does not fail on a contract ownership check.

**Acceptance Scenarios**:

1. **Given** a branch `NNN-slug` whose slug has nothing to do with contracts, **When** a commit changes a file under `packages/contracts/schemas`, `supabase/migrations`, `supabase/tests`, `supabase/seed` or the worker-core interfaces, **Then** no gate fails because of the branch name.
2. **Given** that same branch in CI, **When** the pull request's checks run, **Then** the CI summary reports no contract ownership failure.
3. **Given** a pull request that changes a schema without raising its `x-version` or `packages/contracts/VERSION`, **When** the checks run, **Then** the `contracts` gate still fails exactly as it does today.

---

### User Story 2 - Every written rule says the same thing (Priority: P1)

An agent starting a thread reads the constitution, `CLAUDE.md` and the project skills. None of them tells it to send contract changes to the coordinator or into a separate feature. They tell it that a feature may change the contract in its own pull request and how to do it correctly (schema first, regenerate, versions, fixtures, migration with its tests).

**Why this priority**: Threads follow the written rules even when no hook enforces them. A leftover sentence would keep the old behaviour alive.

**Independent Test**: Search the constitution, `CLAUDE.md`, `.claude/skills/` and `tooling/README.md` for the old rule's wording ("contract-change feature", "only the data-contract feature", "ask the coordinator" for contract changes, "contract guard"). Nothing that states the old rule remains.

**Acceptance Scenarios**:

1. **Given** the amended constitution, **When** principle V is read, **Then** it still says the contract is the single source of truth and generated types derive from it, and it no longer limits who may edit the contract.
2. **Given** the amended constitution, **When** its version line is read, **Then** the version is raised by a major step (2.0.0 to 3.0.0, because a principle is redefined), the amendment date is updated, and the Sync Impact Report lists the change.
3. **Given** `CLAUDE.md` and the skills, **When** an agent looks up how to change the contract, **Then** it finds one set of steps it carries out in its own pull request, not a request to the coordinator.

---

### User Story 3 - Open pull requests stop needing exceptions (Priority: P2)

Once this feature merges, no pull request needs a one-off exception to change the contract. Spec 020 (PR 32), which planned such an exception for itself, can drop it, and whichever of the two merges second reconciles with the other by merging `main` in.

**Why this priority**: It removes the immediate cost that prompted the decision, but it depends on Stories 1 and 2.

**Independent Test**: After this feature merges, PR 32's branch with `main` merged in passes its checks with its contract change and no exception entry.

**Acceptance Scenarios**:

1. **Given** this feature has merged, **When** a pull request that changes the contract runs its checks, **Then** it passes without any exception list naming its branch.
2. **Given** PR 32 merged first with a one-off exception entry, **When** this feature merges `main` in, **Then** the entry is removed along with the rest of the guard and no conflict is left unresolved.

### User Story 4 - Contract changes are checked, not just allowed (Priority: P1)

Removing the branch guard must not leave a contract change unchecked. A migration that adds a table without a contract schema, a migration with no database test, or a contract change that a reviewer could miss is caught by a hook and by CI, not by a written rule.

**Why this priority**: Chris's condition for removing the guard (Dec 10): rules and instructions are not enough, so there must be technical enforcement.

**Independent Test**: On a feature branch, (a) add a migration that creates a public table with no schema, (b) add a migration with no database test change, (c) change a schema correctly. (a) and (b) fail at commit or push and in CI; (c) passes and CI summary shows a "changes the data contract" notice listing the files.

**Acceptance Scenarios**:

1. **Given** a migration that creates a table in the public schema, **When** no contract schema names that table, **Then** the database checks fail and name the table.
2. **Given** a pull request that adds or changes a file in `supabase/migrations`, **When** it adds or changes no file in `supabase/tests`, **Then** a pre-push check and the matching CI check fail, saying which migration needs a test.
3. **Given** a pull request that changes any contract path, **When** CI summary is written, **Then** it shows that the pull request changes the data contract and lists the changed contract files; a pull request that changes none shows no such notice.
4. **Given** a commit made with hooks skipped, **When** CI runs, **Then** checks 1 and 2 still fail in CI, so the pull request cannot merge (CI summary is required on `main`).

---

### Edge Cases

- Two open pull requests change the contract at the same time (for example both raise `packages/contracts/VERSION` to the same number, or both add a migration). The second to merge gets a conflict or a failing `contracts` check after merging `main` in, and fixes it in its own branch (raise the version again, rename the migration timestamp). This was already possible between contract features and is not prevented by any ownership rule.
- A pull request changes only generated types by hand. The `contracts` gate still fails it, because generated files must match what the schemas produce.
- Historical specs (007, 009, 013, 018 and others) describe the old rule. They are records of past decisions and are not rewritten.
- The `*-contract-update` and `contract-change*` branch slugs used by earlier features stay valid branch names; they simply carry no special permission any more.
- A migration that only changes data or drops a table still counts as a migration change and needs a database test change (for example a test that the table is gone), as spec 018's removal test did.
- Tables outside the public schema (Supabase's own `auth`, `storage`, `vault` and similar) are not checked for a contract schema.
- On `main` on Dec 10, every public table created by the migrations already has a contract schema (checked by comparing migration table names with the schemas' `x-db.table` values), so the new table check should pass without changes to existing tables.
- The hooks self-test and the CI job list refer to the contract guard by name. Removing the gate must leave both working, with no dangling reference.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Any feature branch MUST be able to change the shared data contract (schemas, generated types via regeneration, migrations, database tests, seed, worker-core interfaces) in its own pull request, without an exception list, a special branch slug or a separate contract feature.
- **FR-002**: No pre-commit hook, pre-push hook or CI check MUST fail a change because of which branch or feature changed a contract path.
- **FR-003**: The checks that keep the contract valid MUST keep working unchanged: schema validity, no redefinition of contract types, generated types in sync with the schemas, cross-language fixtures, the `x-version` and `packages/contracts/VERSION` bump rules (including a major bump for breaking changes), and the database tests.
- **FR-004**: Constitution principle V MUST keep "the contract is the single source of truth" and "generated types derive from the contract and never the other way round", and MUST drop the limit on who may edit the contract and the instruction to request changes through the coordinator.
- **FR-005**: The constitution amendment MUST follow its own governance: a major version bump (to 3.0.0), the Last Amended date, and an updated Sync Impact Report.
- **FR-006**: `CLAUDE.md` MUST no longer tell agents to ask the coordinator for contract changes, and its Contract section and Skills table MUST describe the in-pull-request steps instead.
- **FR-007**: The `contract-change` skill MUST be kept and rewritten into the steps a feature follows to change the contract correctly in its own pull request (schema first, regenerate, raise versions, add fixtures, migration with RLS and database tests through the `db-migration` skill, update the worker-core interfaces if needed, and say in the pull request description that it changes the contract). The `db-migration` skill MUST no longer route contract migrations through a separate request.
- **FR-008**: The contract guard gate's branch ownership rule, its one-off exception list, its pre-commit job, its self-test case, its CI command mapping, its README entry and its tests MUST be removed, since enforcing the ownership rule is their only purpose. The generated `lefthook.yml` MUST be regenerated from the template, not edited by hand.
- **FR-009**: Tests that pin the wording of `CLAUDE.md` and the skills MUST be updated to the new wording, and MUST check that the old rule is not stated, so it cannot come back unnoticed.
- **FR-010**: Historical spec folders of earlier features MUST NOT be edited.
- **FR-011**: The tooling coverage floor MUST NOT drop because of the removal; changed lines keep 100% coverage.
- **FR-012**: The database checks MUST fail when a table in the public schema has no contract schema that names it as its database table, naming each such table. This runs wherever the existing schema-to-table check runs (pre-push database job and CI).
- **FR-013**: A check MUST fail when a branch adds or changes a file in `supabase/migrations` without adding or changing a file in `supabase/tests`, comparing the branch with `main`. It MUST run at pre-push and in CI, MUST print how to reproduce and fix it, and MUST NOT depend on the branch name.
- **FR-014**: CI summary MUST show a notice on every pull request that changes a contract path (the paths the old guard protected: `packages/contracts`, `packages/contracts-py`, `supabase/migrations`, `supabase/tests`, `supabase/seed`, the worker-core interfaces) and list those files. The notice is informational and does not fail the pull request.
- **FR-015**: Each new check MUST have tests, including a regression test for each failure it catches, and MUST be covered by the hooks self-test where the other gates are.

### Key Entities

- **Shared data contract**: the schemas, generated types, migrations, database tests, seed and worker-core interfaces that define every table and item shape. Unchanged in content by this feature.
- **Contract ownership rule**: the rule being removed, which limited contract edits to designated features.
- **Contract validity checks**: the `contracts` gate and database tests, which stay, plus the new table-has-schema and migration-needs-test checks and the CI summary contract notice.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A contract change committed from an ordinary feature branch passes every hook and CI check that it would pass if it were not a contract change (0 failures caused by branch ownership).
- **SC-002**: A schema change without a version bump still fails the contract checks, in 100% of the cases it fails today.
- **SC-003**: 0 sentences in the constitution, `CLAUDE.md`, the project skills and the tooling README still state that contract changes need their own pull request, feature or coordinator request.
- **SC-004**: After this feature merges, 0 one-off contract exceptions exist anywhere in the repository, and no future pull request needs a decision from Chris to change the contract.
- **SC-005**: Each of the three cases in User Story 4 (table without schema, migration without test, correct contract change) behaves as described in 100% of runs, both in hooks and in CI.

## Assumptions

- The contract guard has no purpose other than the ownership rule (checked Dec 10: it only compares the branch slug against guarded paths), so its ownership check is removed; the new checks may reuse its list of contract paths and its code where that fits.
- The decision covers every guarded path, including `supabase/seed`, `supabase/tests` and the worker-core interfaces, not only the JSON Schemas.
- Coordination between parallel pull requests that both change the contract relies on the existing project rules (merge `main` in, never rebase or force-push, keep both sides of a conflict) and the `contracts` version checks; no new mechanism is added.
- This feature changes tooling, rules and skills only; it adds no schema, migration or product behaviour.
- Spec 020 (PR 32) is handled by whichever of the two pull requests merges second, by merging `main` in.
