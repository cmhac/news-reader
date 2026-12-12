# Research: Image switch in a dropdown for approved senders

## R1 Reuse the waiting row layout

- **Decision**: Approved rows with a caret use the same `nr-sender--waiting` grid (caret | who | actions, panel in row 2), renamed in CSS to `nr-sender--caret` since it now serves both groups.
- **Rationale**: One layout for both groups; spec 052's grid already passed Snug and a regression test. A second grid would drift.
- **Alternatives**: A native `<details>`/`<summary>`: different focus and marker styling than the waiting caret, and the summary would have to wrap the name block.

## R2 One caret control

- **Decision**: Extract the caret button to `senders/SenderCaret.tsx` (`open`, `controls`, `label`, `onClick`), used by recent emails and settings.
- **Rationale**: FR-001 asks for the same caret; one component guarantees it.

## R3 Accessible name

- **Decision**: "Settings for <sender name>", with `aria-expanded` and `aria-controls`. The switch keeps its label "Always load images" inside a group named for the sender.
- **Rationale**: FR-003; distinguishes it from the waiting caret ("Recent emails from …").

## R4 Open state

- **Decision**: Local component state, closed on every visit; not in the address.
- **Rationale**: Spec assumption; matches spec 052.
