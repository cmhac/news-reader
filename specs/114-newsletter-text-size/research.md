# Research

## What identifies a newsletter

- **Decision**: the entry's `sender_id`; the entry id when there is none.
- **Rationale**: a sender is how the app already groups a publication's issues, including newsletters split from one shared address (spec 050).
- **Alternatives**: the item id (per issue, not what was asked); the sender's address (not unique, spec 050).

## Where the size is kept

- **Decision**: one `localStorage` entry holding only non-default choices.
- **Rationale**: matches spec 097's per-device choice; no database change.

## Existing app size

- **Decision**: not copied to newsletters; each starts at Default.
- **Rationale**: the Settings size must not change email content.

## Text the app adds inside the frame

- **Decision**: the date and subject on phones, and the "Remote image hidden" box, follow the app size.
- **Rationale**: they are the app's own text; on computers the date and subject are already outside the frame and follow the app size.
