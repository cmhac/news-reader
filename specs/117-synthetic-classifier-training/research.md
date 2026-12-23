# Research: Train the newsletter classifier on synthetic data

External facts were read on Dec 22 2026.

## R1. A Render cron service that is started by hand

**Decision**: service `newsletter-training-dev`, `type: cron`, schedule `0 0 1 12 *` (once a year), started with Trigger Run. A start that finds the same mode and recipe already finished stops before it asks Claude for anything, unless `TRAINING_AGAIN` names that finished run. Plan `1c-2g`. A build filter limits rebuilds to the classifier's own files, so the service always has the merged recipe.
**Rationale**: Render's one-off jobs need an API call and a base service; a cron service has a dashboard button. A deploy of a cron service builds it and does not run it. Triggering a run cancels one that is active, and a run is stopped after 12 hours ([Render cron jobs](https://render.com/docs/cronjobs)), so the job must resume (R6).
**Corrected Dec 22 2026**: the first version used February 31 as a date that never comes. Render started a second full run by itself 22 minutes after the first one finished, marked "Scheduled". [Another user reported](https://community.render.com/t/impossible-cron-job-runs-every-30-mins/160) that Render runs such a date every 30 minutes. A real yearly date and the check in the job replace it.
**Alternatives considered**: Render Workflows (a new product and SDK for one job); GitHub Actions (6-hour limit, and Chris asked for Render).

## R2. Secrets

**Decision**: the service does not join the shared environment group. `SUPABASE_URL` and `PYTHON_VERSION` have values in `render.yaml`; the project address is public. `SUPABASE_SECRET_KEY` and `ANTHROPIC_API_KEY` are `sync: false` and set by hand on this service.
**Rationale**: the group also holds the Google and push secrets, which this job must not have (FR-024). Render asks for `sync: false` values only when a blueprint is first created and ignores them on updates ([blueprint reference](https://render.com/docs/blueprint-spec)), so Chris adds both in the service's Environment page. The job checks all settings before it does anything else and names what is missing.

## R3. Claude models and calls

**Decision**: official `anthropic` SDK, streaming, structured JSON output, low effort. Haiku 5.5 writes most senders and gives the first blind label. Sonnet 5.6 writes the matched pairs and gives the second label on hard senders. Models and prices are in `recipe.toml`. Eight requests run at once.
**Rationale**: approved in the spec. Ordinary requests rather than the half-price batch service, because a batch cannot be stopped at a spending limit as precisely and would make resuming harder. Any stop reason except `end_turn` counts as a failed attempt.
**No automatic fallback model**: Sonnet requests do not turn on Claude's server-side fallback for refusals. A refused sender is written again and then replaced (spec, Edge Cases), and a label silently given by another model would blur the second check.

## R4. Assigning every sender before writing

**Decision**: the grid is built in balanced blocks of 200 (10 for training, 1 for the synthetic test, 1 smaller block of 120 for a trial). Each block has the spec's exact share of labels, topics, types, difficulty and edge cases, and 5 matched pairs. The first 2, 5 and 10 blocks are the 400, 1,000 and 2,000 stages. Email counts are dealt by "whichever bucket is furthest behind" inside each label and difficulty or edge-case group, which gives the exact split at every multiple of 10.
**Rationale**: exact counts by construction, and every stage has the same proportions. The recipe says which sender types each edge case can be.

## R5. Claude writes; code addresses the envelope

**Decision**: Claude invents the organization, sender name, domain and emails. Code builds the address (style drawn from the recipe), the headers and the snippet, and makes sure one of the app's rules 2 to 5 fires on every email by adding a List-Id header, a "View in browser" line, or the word "newsletter" where that rule needs it. The dataset keeps the headers, and a check runs the app's real `detect` on every email.
**Rationale**: the rule mix is the same for both labels, so it cannot become a clue. Headers are not something the model reads.

## R6. Saving, resuming and the spending limit

**Decision**: the job saves a small state file and one file per batch of 20 senders. Everything else (which senders pass, what is missing) is worked out again from those files, so a restart needs no other memory. Before each batch it saves the most that batch could cost as "reserved"; afterwards it saves the real cost. If a run dies mid-batch, the reserved amount counts as spent. A request that could pass the limit is not sent.
**Rationale**: the limit holds even when the process is killed. The error is always on the side of spending less.
**Same run or new run**: a start continues the current run when it is unfinished and has the same mode and the same recipe apart from limits. Otherwise it starts a new run folder. Finished runs are never written to again.

## R7. Dataset checks

**Decision**: per sender: the app's rules, no platform address, no well-known domain, complete emails, blind label agreement. Across the whole set: one organization and domain per sender (pairs share one), and near-duplicates by cosine similarity of word-pair counts at 0.8 or more. The later of two similar senders is replaced, and a test-set sender is never kept if it resembles a training one. Giveaways are words or word pairs in at least 5% of one label's senders and at least 20 times as common there as on the other side.
**Rationale**: simple, deterministic and quick at 6,600 emails.

## R8. Equal weight per sender

**Decision**: `train_bundle` gains `equal_senders=False`. When on, a sender's rows share a total weight of 1 (scaled so the average row weighs 1), and the text vocabulary counts senders rather than emails. `Sender` gains an optional `group`, so a matched pair stays in one fold. The `Block` term index is built once instead of once per email.
**Rationale**: the defaults leave spec 095's output identical, which its byte-for-byte fixture test proves.

## R9. Cut-off, tests and the final set

**Decision**: the cut-off is the highest score that keeps 95% of the tuning set's newsletters; with no tuning set, the same rule on held-out folds of the training set. The final set is scored only when the tuning result already screens out half of the others, so a weak model does not use up a look at it. Each look is added to a log beside the test list. The range shown for a rate is the 95% Wilson interval.
**Fixed rules on real senders**: the test list holds only senders the rules flag, so the rules keep all of them and screen out none. The report shows that as the baseline.

## R10. Reading a Takeout export

**Decision**: Python's `mailbox` reads the export one message at a time. Each message is turned into the same structure the Gmail API returns and goes through the worker's own `parse_message`, `detect` and `email_of`. Takeout's own headers (`X-Gmail-Labels`, `X-GM-THRID`) are used to skip Spam, Trash, Sent, Drafts and Chats and are then removed, because a label called "Newsletters" would otherwise trip the rules. Takeout has no snippet, so the first 200 characters of the text stand in for it.
**Rationale**: the test sees what the app would see. The only known difference is the snippet.

## R11. Keeping real mail out of git

**Decision**: a test in the package reads every file under `data/` and fails unless each line carries the synthetic marker and the manifest's fingerprint matches; it also fails if git tracks an `.mbox`, `.eml` or test-list file anywhere. It runs in the commit hook and CI whenever `services/` changes. The Takeout script refuses to write inside any git working copy, and `.gitignore` covers the usual file names.

## R12. Constitution

**Decision**: one sentence added to principle VIII and version 4.3.0. If the open topic-label pull request merges first and also bumps the version, the later one takes the next number when main is merged in.
