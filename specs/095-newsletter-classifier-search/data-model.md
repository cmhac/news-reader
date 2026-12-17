# Data model: Newsletter classifier v1 and "Add a newsletter" search

## newsletter_senders (existing table, changed)

| Column | Type | Notes |
| --- | --- | --- |
| `found_by` | `sender_found_by` enum, not null, default `'rules'` | `rules`: today's rules suggested it (all rows before this feature, and every platform-domain sender). `model`: a rule flagged it and the model scored it at or above the cut-off. `reader`: the reader added it from the Gmail search. |
| `model_version` | text, null | Set only when `found_by = 'model'`; the bundle version, e.g. `2026-12-18.1`. |
| `model_score` | real, null, check 0 to 1 | Set only when `found_by = 'model'`. |

Check: `found_by = 'model'` if and only if `model_version` and `model_score` are not null. `detected_as` is unchanged and still records which rule flagged the sender (`other` for a reader-added sender).

Lifecycle (unchanged except where marked): new → `pending` (rules or model) → `approved` / `rejected`; **new: reader search → `approved` directly with `found_by = 'reader'`**; an undone reader add (within 10 minutes) deletes the row and anything fetched for it.

Contract: new schema `sender-found-by.schema.json`; `newsletter-sender.schema.json` gains the three fields (minor `x-version` bump); `packages/contracts/VERSION` minor bump; fixtures for each `found_by` value.

## Functions (RPC)

- `note_newsletter_sender(...)` (worker, service key) and `note_first_pass_sender(...)` (app): new optional parameters `p_found_by` (default `'rules'`), `p_model_version`, `p_model_score`. They still never change an existing sender.
- **new** `add_newsletter_sender(p_address text, p_display_name text) returns newsletter_senders`: authenticated, security definer, needs a connected Gmail. It validates the address and name like `note_first_pass_sender`. No row: it inserts `approved`, `found_by = 'reader'`, `decided_at = now()`. A pending or rejected row: it approves that row (keeps its `found_by`). An approved row: it returns it unchanged.
- **new** `undo_add_newsletter_sender(p_sender_id uuid) returns boolean`: it deletes the reader's own row and its items only if `found_by = 'reader'`, `status = 'approved'` and `decided_at > now() - interval '10 minutes'`. Otherwise it returns false.

## Storage

- **new** bucket `classifier-models`, private, no policies for `anon` or `authenticated` (service key only). Object `newsletter-sender/<version>.json` is the model bundle ([contracts/model-bundle.md](contracts/model-bundle.md)). It is uploaded by hand by Chris, never from the repo.

## Not stored (by design)

- Scores, names, addresses or text of candidates below the cut-off (worker and Edge Function).
- Gmail search results (the app's memory only).
- The labelled senders and any trained bundle, in the repository.
