# Research: Sender address in newsletter tagging

## R1. Where the address check goes in the rule order
**Decision**: platform domain (1) → sender address (2, new) → List-Id (3) → "newsletter" in name, subject or other headers (4) → body markers (5). The `rule` number in a detection result follows the new order.
**Rationale**: spec FR-002. Platform domains are more specific than the address word, so substack and beehiiv keep winning; the address is more telling than a List-Id header, which most bulk mail carries.
**Alternatives**: address check before platforms (loses substack/beehiiv labels for e.g. `newsletter@substack.com`); keep rule numbers and add "1b" (the number is an int used only by tests and logs, renumbering is clearer).

## R2. What counts as "the sender address"
**Decision**: the parsed From address only (`ParsedMessage.from_address`), local part and domain, matched case-insensitively for the substring `newsletter` with the same pattern rule 4 uses.
**Rationale**: spec FR-001 and edge cases; Return-Path and Sender are bounce or relay addresses and keep their role in rule 1 only.
**Alternatives**: word-boundary match (would miss `weeklynewsletter@`, which Chris's "only newsletter, anywhere" covers).

## R3. Adding the enum value to the contract
**Decision**: schema `sender-detected-as` enum gains `address` (x-version 1.0.0 → 1.1.0), contract `VERSION` 2.0.0 → 2.1.0 (an added value is backward compatible for readers that store, not switch on, the label), regenerate TS and Python types with `pnpm gate contracts --write`, add a valid fixture, and a migration that replaces the domain's check constraint: `alter domain public.sender_detected_as drop constraint sender_detected_as_check; alter domain ... add constraint sender_detected_as_check check (value in (...,'address'))`.
**Rationale**: constitution V order (schema first); the domain was created with an unnamed check, which Postgres names `sender_detected_as_check`. Re-adding validates existing rows, which all hold old values.
**Alternatives**: `alter type` (it is a domain, not an enum type); a new domain (needless column rewrite).

## R4. Contract guard
**Decision**: add `020-sender-address-tagging` to `ONE_OFF_EXCEPTIONS` in `tooling/src/contract-guard.ts`, citing Chris's Dec 10 message, with the test updated to the two allowed names.
**Rationale**: the existing, tested mechanism from PR 31. Removing the guard altogether is a separate change Chris announced; the coordinator has it.

## R5. Existing rows
**Decision**: none touched (no data migration, no relabel on later sightings). Chris relabels the dev rows by hand.
**Rationale**: spec FR-006, Chris Dec 10.
