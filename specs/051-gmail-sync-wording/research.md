# Research: Gmail sync wording (spec 051)

## R1. Which strings say "in step"

- **Decision**: three reader-facing strings: `SyncNotice.tsx` (title and `aria-label`), `SettingsGmail.tsx` (two state lines), `useConnection.ts` (`SYNC_ON`). Everything else matching "in step" in `apps/client` is a code comment or test name.
- **Rationale**: `grep -rn "in step" apps packages` on main f75d151. `packages/ui` and the recording scripts (`tooling/src/recording-scripts.ts`, which click "Not now" and scroll) do not contain the phrase.
- **Alternatives considered**: none.

## R2. Wording

- **Decision**: "Keep Gmail in sync" (notice), "Gmail sync: on" / "Gmail sync: off" (Settings), "Gmail sync is on. Your newsletters get the label within about 10 minutes, older ones included." (return message).
- **Rationale**: notice and Settings as issue #77 suggests; the return message was settled in clarification (option B) so it matches the Settings line. "Gmail syncing was not turned on..." (the decline message) already reads well and stays.
- **Alternatives considered**: "Gmail is in sync." and "Gmail is synced." for the return message.

## R3. Spec 040 documents

- **Decision**: update the quoted wording in spec 040's README, `contracts/ui-states.md`, `quickstart.md` and `design/README.md`, each with "(wording changed by spec 051)". Leave `spec.md`, `plan.md`, `tasks.md`, `analysis.md`, the visual QA report and the mockup PNGs as the historical record.
- **Rationale**: the docs someone would use to check the live app should match the app; the planning record and the QA report describe what was reviewed at the time.
- **Alternatives considered**: rewriting every spec 040 file (churns history for no reader benefit); re-rendering spec 040's mockups (they are approved records and the change is words only).
