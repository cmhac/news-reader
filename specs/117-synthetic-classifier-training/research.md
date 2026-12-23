# Research: Train the newsletter classifier on synthetic data

External facts were read on Dec 22 2026.

## R1. A Render Workflow that is started by hand

**Decision**: workflow `classifier-training-dev`, `type: workflow` in `render.yaml`, with one task, `train`. It has no schedule. Someone starts it with Run Task in the Render dashboard and types what to run as a JSON list. Automatic retries are off, the time limit is 12 hours and it uses Render's default `flex` size (up to 1 CPU and 4 GB). A build filter limits rebuilds to the classifier's own files, so the task always has the merged recipe. A start that finds the same mode and recipe already finished stops before it asks Claude for anything, unless it names that finished run.
**Rationale**: Chris wants no schedule at all, not even once a year (Dec 22 2026). A cron job cannot do that, because `schedule` is a required field ([blueprint reference](https://render.com/docs/blueprint-spec)). Workflows have no schedules ([Render Workflows](https://render.com/docs/workflows)) and have a button in the dashboard ([running a workflow](https://render.com/docs/workflows-running)). Render retries a failed task three times by default, so the task sets retries to 0 ([defining tasks](https://render.com/docs/workflows-defining)).
**Two starts at once**: a second start of a cron job cancels the first, but workflow runs can overlap. Each start writes its own mark in the run's `state.json`. The older one sees the change before its next batch and stops.
**What went wrong before**: the job was first a cron job set to February 31, a date that never comes. Render started a second full run by itself 22 minutes after the first one finished, marked "Scheduled". [Another user reported](https://community.render.com/t/impossible-cron-job-runs-every-30-mins/160) that Render runs such a date every 30 minutes. A yearly date replaced it for a few hours, and then the workflow replaced the cron job.
**A new name**: Render does not delete a service that leaves the blueprint ([deleting resources](https://render.com/docs/infrastructure-as-code#deleting-resources)), so the workflow does not reuse the name `newsletter-training-dev`. The old cron job is suspended and is deleted by hand.
**Alternatives considered**: a cron job with a rare date (rejected by Chris); Render's one-off jobs (started only through the API, and they need another service to copy); GitHub Actions (6-hour limit, and Chris asked for Render).

## R2. Secrets

**Decision**: the service does not join the shared environment group. `SUPABASE_URL` and `PYTHON_VERSION` have values in `render.yaml`; the project address is public. `SUPABASE_SECRET_KEY` and `ANTHROPIC_API_KEY` are `sync: false` and set by hand on this service.
**Rationale**: the group also holds the Google and push secrets, which this job must not have (FR-024). Render asks for `sync: false` values only when a blueprint is first created and ignores them on updates ([blueprint reference](https://render.com/docs/blueprint-spec)), so Chris adds both on the workflow's Environment page. The job checks all settings before it does anything else and names what is missing.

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
