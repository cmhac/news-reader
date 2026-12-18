# Research: Newsletter classifier v1 and "Add a newsletter" search

All decisions below follow the approved spec and its answers (Dec 17 2026): gradient-boosted model at the 95% recall cut-off, placement B (one search for senders and Gmail), model and labelled senders in private storage, waiting senders left alone, Gmail search over the last 3 months.

## R1. Where the model runs: one portable "model bundle", evaluated in plain code

**Decision**: Training uses LightGBM. The shipped artifact is a JSON **model bundle** that holds the featurizer vocabularies and idf weights, the trees (from LightGBM's `dump_model()`), the cut-off, the version and the quality report. Two small evaluators read it, with no machine-learning library at run time:
- Python (`news_reader_newsletter_model.evaluate`), used by the Gmail worker.
- TypeScript (`packages/gmail-edge/src/classifier/`), used by a new `score` action of the `gmail-approval` Edge Function for the app's first Gmail pass (R4).

**Rationale**: The first pass (spec 062) runs in the reader's app, not in the worker, and it creates the first queue a new reader sees, which is where most of the noise is. Shipping the model to the browser would hand pieces of private mail to every reader (spec FR-012). The Edge Function can score server-side if it can read the model, so the model needs a format both languages can evaluate. A JSON bundle plus about 100 lines of evaluator per language does that. It also keeps LightGBM and scikit-learn out of the worker image: they are training-only dependencies, so the Render build and memory stay as they are (SC-006).
**Alternatives considered**: (a) Pickle or LightGBM's native file loaded by `lightgbm` in the worker. It's simplest for the worker, but the first pass can't use it and it adds roughly 10 MB of native dependencies to the cron image. (b) ONNX. That needs a runtime in both places, the Deno runtime is heavy, and the conversion tools for a TF-IDF plus LightGBM pipeline are fragile. (c) A Python scoring web service on Render. That's new always-on infrastructure, which the Dec 9 decision (cron jobs only) rules out. (d) No model in the first pass, rules only. That leaves a new reader's first queue as noisy as today.

**Parity**: A synthetic fixture set (made-up senders, committed) and a tiny model trained on it produce `parity.json`, which holds the expected score for each fixture. The Python evaluator must match LightGBM's `predict_proba` within 1e-9, and the TypeScript evaluator must match the Python evaluator within 1e-9. Featurizer parity (tokens and weights) is checked the same way, including non-ASCII names and URLs.

## R2. Featurizer: our own, the same in both languages

**Decision**: We write our own small featurizer that reproduces the experiment's features, and use it in training too, so the trained trees and the run-time features can't drift apart:
- `name`: lower-cased display name plus address local part, character n-grams of 2 to 4 within words. This matches scikit-learn's `char_wb` padding rule: each whitespace word is wrapped in single spaces, and a word shorter than n yields one n-gram.
- `domain`: lower-cased domain, character n-grams of 3 to 5, same rule.
- `text`: lower-cased subject, snippet and body text, word unigrams and bigrams using the token rule `\b\w\w+\b` (Unicode letters, digits and underscore), capped at the 3,000 most frequent terms.
- All three use a minimum document frequency of 2, sublinear term frequency `1 + ln(tf)`, smoothed idf `ln((1 + n) / (1 + df)) + 1`, and are L2-normalised per block.
- Shape counts, taken from the experiment (`lp_len`, `lp_digits`, `lp_noreply`, `dom_depth`, `dom_len`, `dom_sub`, `dom_substack`, `name_len`, `name_words`, `name_eq_lp`, `body_len`, `body_links`, `body_unsub`, `has_text`), computed per email. Two experiment features are **dropped**: `stored_items`, which counts stored newsletters and so leaks the reader's own approval, and the multi-email `subj_n`.

A training-side test checks our vocabularies and weights against scikit-learn's `TfidfVectorizer` on the synthetic fixtures. scikit-learn is used only in that test, as a reference.

## R3. Retraining per email, and the ship gate

**Decision**: Training rows are **emails, not senders**: up to 3 per sender from split-v2, each labelled with its sender's gold label, plus one row per sender with no text (name and address only). Each email row is also repeated with its body blanked (subject and snippet only), because the first pass only sees headers (R4). Folds are grouped by sender address, as in the experiments. The cut-off is the highest score that keeps at least 95% of dev **newsletters** recalled, where a sender counts as recalled when any of its emails scores at or above the cut-off. That is the same rule the worker applies (spec FR-004). Hyperparameters are the experiment's (200 trees, 4 leaves, learning rate 0.05, column sample 0.3, seed 0).

**Ship gate** (spec SC-001): on the frozen 80 test senders, scored once, sender-level recall must be at least 21/22 and at least 29 of 58 non-newsletters must be dropped, both with full text and with the body blanked. If either check fails, the thread stops and reports to Chris before anything ships, because the per-email model differs from the sender-level one he picked. After the gate passes, the shipped bundle is retrained on all 301 senders, with its cut-off chosen on grouped out-of-fold scores at 95% recall, as the spec assumes. Both runs are deterministic (SC-007): fixed seeds, `deterministic=True`, `num_threads=1`.

**Rationale**: The worker and the first pass see one email at a time, so the model has to be trained on what it will see. The experiment's sender-level features (several emails' text joined, stored-item counts) don't exist at decision time.

## R4. The app's first pass uses the model through the Edge Function

**Decision**: `runFirstPass` still applies rules 1 to 4 on the device. A rule-1 (platform) candidate is saved as today. A candidate from rules 2 to 4 is sent, as name, address, subject and snippet, to a new `score` action on `gmail-approval`. It is saved only when the answer is `suggest: true`, and the score and version go with it. Candidates are batched up to 25 per call. If the function fails or the model is unavailable, the first pass falls back to rules only for that batch (spec FR-009) and counts the fallbacks.
**Rationale**: This keeps one model and one cut-off for every place that suggests senders. Nothing about a candidate below the cut-off is stored: the Edge Function keeps nothing and logs only counts.

## R5. Where the model lives (private storage) and how a version ships

**Decision**: A migration creates a private Supabase Storage bucket, `classifier-models`. It has no RLS policies for `anon` or `authenticated`, so only the service key can read it. The bundle is the object `newsletter-sender/<version>.json`. The repo pins the version in one place, `services/gmail/newsletter-model/src/news_reader_newsletter_model/version.py`, and the Edge Function imports the same value from a generated `packages/gmail-edge/src/classifier/version.ts`; a test checks that the two match. The worker loads the bundle once per run using its existing secret key, and the Edge Function loads it once per cold start. Shipping a new model takes three steps: train, upload the file to the bucket on dev (later prod) in the Supabase dashboard, then open a pull request that bumps the version. Chris merges that pull request. Threads never upload with keys and never run SQL on hosted projects (CLAUDE.md), so the upload is Chris's one manual step, written up in quickstart.md.
**Alternatives considered**: A `current.json` object read without a pinned version. That's simpler, but a model change would ship with no review. A database table holding the bundle. Uploading to it would mean running SQL on a hosted project.

## R6. Gmail sender search runs on the device, like the approval fetch

**Decision**: The search reuses spec 089's pattern. The app gets a short-lived read-only Google token from the `gmail-approval` `token` action and calls the Gmail API from the device. The token is held in memory only. The query is `from:(<term>) newer_than:90d <OUT_OF_BOUNDS_QUERY>`, where the existing out-of-bounds query already excludes Spam, Trash, Sent and the reader's own mail (spec 091). The app lists up to 50 message ids, reads each one's `From`, `Subject` and `Date` headers (format `metadata`), groups them by address and normalised name (the spec 050 rule), keeps only senders whose name or address actually contains the term, drops senders the reader already has (they show under "Your senders"), and shows the newest 10. Nothing is written anywhere, and the results live in component state. This corrects a spec assumption: the reader's device does hold a short-lived token, as spec 089 already allows. The spec's Assumptions line is updated.
**Gmail facts**: Google documents `from:` as matching a sender, with examples by address (`from:amy@example.com`) and by name (`from:amy`), and `newer_than:` as a relative time filter in days, months or years (https://support.google.com/mail/answer/7190). Because Gmail's matching of partial words isn't documented, the client also filters results by plain substring. If Gmail returns nothing for a short partial term, the "no match" text suggests part of the address.
**Quota**: one `list` call (5 units) plus up to 50 `get` calls with metadata (5 units each), about 255 units per search. Google's quota page now lists 6,000 units per user per minute (older copies say 15,000; https://developers.google.com/gmail/api/reference/quota), so one search uses under 5%. Per-method costs are to be confirmed against that page during implementation, and the existing spec 089 pacing helper is reused. The 400 ms pause and the 2-character minimum keep it to one search per typed term.

## R7. Adding a sender, and Undo

**Decision**: A new RPC, `add_newsletter_sender(p_address, p_display_name)`, which is security definer and requires a connected Gmail. It creates the sender as approved with `found_by = 'reader'`, or approves an existing pending or rejected one, keeping its `found_by`. It returns the sender, and the app then runs the spec 089 approval fetch exactly as Approve does. For Undo after adding a sender the reader **didn't already have**, a second RPC, `undo_add_newsletter_sender(p_sender_id)`, deletes that row and anything fetched for it (the existing reject-delete path). It works only while `found_by = 'reader'` and `decided_at` is less than 10 minutes old. So an undone add leaves nothing behind (spec FR-017). Undo of Approve or Add again on a known sender uses today's undo.

## R8. Recording how a sender was found

**Decision**: A contract change. `newsletter_senders` gains `found_by` (a new enum `sender-found-by`: `rules` | `model` | `reader`; existing rows default to `rules`), `model_version` (text, nullable) and `model_score` (real 0 to 1, nullable; set only when `found_by = 'model'`). `detected_as` is unchanged, so a model suggestion still records which rule flagged it. `note_newsletter_sender` (worker) and `note_first_pass_sender` (app) gain the three optional parameters, and existing calls keep working. The schemas' `x-version` and `packages/contracts/VERSION` go up by a minor version.

## R9. Worker integration point

**Decision**: In `sync.process_message`, after `detect()`, the worker scores a candidate only when **(a)** the rule is 2 to 5 and **(b)** the reader has no sender for that address and name yet. A new store call, `find_sender`, checks the per-run cache (`stats.senders`) first and then the database. Below the cut-off, the worker returns before `note_sender`, so nothing is stored (FR-003). Known senders behave exactly as today (FR-005). The `ReaderStats` counts gain `scored`, `suggested`, `dropped` and `fallbacks`, and they are logged per run with no addresses (FR-010). A missing or broken bundle sets a run-level "rules only" flag, and every candidate then follows today's path (FR-009).
