---
name: contract-change
description: Use when a feature needs a new or changed field, table or item shape in the shared data contract, so the request goes to the coordinator instead of editing the contract.
---

# Contract change

The JSON Schema contract, the database migrations and the worker-core interfaces define every table and item shape (constitution V). Only the data-contract feature, or a later explicit contract-change feature, edits them.

## When to use

- Your feature needs a field, table, enum value or interface that the contract does not have.
- Your feature disagrees with a contract field's meaning or constraint.
- Not when you only need to read the contract: read it and code against it.

## Steps

1. **Confirm the gap.** Read `packages/contracts` and the migrations. Check that you cannot do the job with the current shape.
2. **Write the request.** One message to the coordinator with: the feature and spec number, the exact table or item, the field name and type, nullability, constraints, why it is needed, and what you will do meanwhile. Use `message_coordinator` from a project thread.
3. **Code against fixtures meanwhile.** Use saved fixtures and seed data with the shape you need, in your own folders. Mark them clearly as awaiting the contract change.
4. **Wait for the contract feature.** It edits the contract, regenerates the types from it and updates the shared fixtures. Generated types derive from the contract, never the other way round.
5. **Adopt the change.** After it merges, rebase or merge `main` into your branch, replace your temporary fixtures with the shared ones, and run the tests.

## Output

- A written request to the coordinator and temporary fixtures in your own folder.

## Never

- Do not edit `packages/contracts`, `supabase/migrations` or the worker-core interfaces from a feature that is not the contract feature.
- Never edit generated types by hand or reverse the direction (types to contract).
- Never use `--no-verify` to get past a contract drift check.
