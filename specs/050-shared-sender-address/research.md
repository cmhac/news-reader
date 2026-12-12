# Research: Split newsletters that share one sender address

## R1 Where the name rule lives

- **Decision**: In SQL only. `newsletter_senders.name_key` is a stored generated column, `lower(regexp_replace(btrim(coalesce(display_name, '')), '\s+', ' ', 'g'))`, and the unique key is `(owner_id, address, name_key)`.
- **Rationale**: One definition, enforced by the database. Python's `str.lower()` and whitespace rules differ from Postgres for some Unicode text; if the worker computed the key, a mismatch could misfile mail or fail to find a sender it just inserted.
- **Alternatives**: worker writes `name_key` (two definitions, drift risk); case-sensitive unique key on `display_name` (breaks clarify Q2).

## R2 How the worker finds or creates a sender

- **Decision**: A database function `public.note_newsletter_sender(p_owner_id, p_address, p_display_name, p_detected_as)` that inserts with `on conflict (owner_id, address, name_key) do nothing`, then returns the matching row as JSON plus `created` (true when this call inserted it). Execute granted to `service_role` only, like `insert_items_ignore`.
- **Rationale**: Matching by the normalised key needs the key computed from the incoming name, which only SQL knows (R1). One call replaces the previous GET + POST + GET.
- **Alternatives**: PostgREST upsert with `on_conflict=owner_id,address,name_key` and `ignore-duplicates`, then a GET filtered by `name_key` (needs the key in Python again).

## R3 Name trimming before storage

- **Decision**: The function stores `left(btrim(p_display_name), 200)`, and stores null when the trimmed name is empty, so a nameless email and an email whose name is only spaces share the address's nameless sender. The key is computed from the stored value, so names differing only after character 200 match (spec edge case).
- **Rationale**: Matches the existing 200-character check and today's worker truncation.

## R4 The worker's per-run cache and the approval import

- **Decision**: `SyncStats.senders` is keyed by `(address, name as received)`. The approval import no longer seeds the cache with the approved sender; each imported message goes through the same lookup as live mail.
- **Rationale**: Seeding by address filed every message from the address under the approved sender, which would store mail of other, unapproved newsletters on that address (FR-007). Keying the cache by the raw name never merges two names that SQL treats as different; at worst two spellings of one name cost one extra call.

## R5 Existing data

- **Decision**: No data change beyond adding the generated column. Existing rows already have one sender per address, so they satisfy the new unique key and keep their ids, names and decisions (FR-011). Mis-filed mail stays (clarify Q1); quickstart describes the manual reset.

## R6 Contract versioning

- **Decision**: `name_key` is added to `newsletter-sender.schema.json` as an optional read-only string (maxLength 200), schema `x-version` 1.3.0, package `VERSION` 4.7.0 (minor; nothing removed or narrowed). The function is internal to the worker and the database (like `insert_items_ignore`), documented in `contracts/note-newsletter-sender.md`.
