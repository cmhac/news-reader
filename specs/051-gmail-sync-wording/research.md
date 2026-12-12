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

- **Decision**: leave every spec 040 file unchanged; [contracts/ui-copy.md](contracts/ui-copy.md) maps old to new wording and this README links to spec 040.
- **Rationale**: the spec check (`tooling/src/spec-check.ts`) rejects a branch that changes another feature's spec folder except that folder's root README.md ("a feature may update the README of one it replaces"). Found during implement: the first attempt also edited spec 040's `contracts/ui-states.md`, `quickstart.md` and `design/README.md` and the check failed, so those edits were reverted. The second attempt kept only spec 040's README change, which the spec check allows, but CI's `qa-report --check` then could not find the feature folder because the change touched two `specs/` folders (`tooling/src/qa-report.ts` `featureDir` needs exactly one when `.specify/feature.json` is absent, as in CI). That README change was reverted too; the gate mismatch was reported to the coordinator rather than fixed here, since the gate belongs to the tooling features.
- **Alternatives considered**: editing spec 040's contract, quickstart and design notes (blocked by the spec check, and those files are its record anyway); re-rendering spec 040's mockups (approved records; words only).
