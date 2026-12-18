# Quickstart: Newsletter classifier v1 and "Add a newsletter" search

## 1. Train and check the model (private data, never committed)

```bash
uv sync --group train
D=/mnt/project-files/newsletter-classifier/split-v2
# The ship gate: train on dev senders, check the held-out test senders once.
uv run newsletter-model gate --dev $D/dev.csv --test $D/test.csv --min-kept 21 --min-dropped 29
# The shipped bundle: train on every labelled sender.
uv run newsletter-model train --data $D/dev.csv $D/test.csv \
  --out /mnt/project-files/newsletter-classifier/ship-v1/
```

`gate` prints kept and dropped counts with full text and with the body blanked, and exits non-zero below the minimums. `train` writes `newsletter-sender-<version>.json`; two runs give byte-identical files (SC-007).

Result on Dec 17, 2026 (counts only; the repo is public): the gate **missed** the recall minimum. Test: 19 of 22 newsletters kept, 37 of 58 others dropped, the same with the body blanked. Chris chose to ship at the 95% setting anyway (Dec 17, 6:36 PM ET). Shipped bundle `2026-12-17.1`, cut-off 0.0785 from grouped out-of-fold scores on all 301 senders (80 of 84 newsletters kept, 118 of 217 others dropped).

## 2. Upload the bundle (Chris, by hand)

In the Supabase dashboard for **news-reader-dev**, go to Storage and open the private bucket `classifier-models` (the migration creates it). Create the folder `newsletter-sender/` and upload project file `newsletter-classifier/ship-v1/newsletter-sender-2026-12-17.1.json` renamed to `2026-12-17.1.json`. Until it is there, the worker and the app's first pass fall back to today's rules and count the fallback. Do the same for prod before the release that ships this version.

## 3. Automated checks (CI runs these)

- `pnpm test`: Python featurizer, evaluator and training (`services/gmail/newsletter-model/tests`), worker scoring (`services/gmail/newsletters/tests/test_nl_classifier.py`, `test_classifier_perf.py`), Edge evaluator and `score` action (`packages/gmail-edge`), first pass with scoring, Gmail sender search, and the Review newsletters search UI (Vitest).
- `pnpm gate migration-tests` and the database job: `found_by` defaults and checks, `add_newsletter_sender` and `undo_add_newsletter_sender` permissions, and no `authenticated` access to the `classifier-models` bucket.
- Playwright `apps/client/tests/ui/add-newsletter.spec.ts`: search "heat" shows your senders first, then the Gmail group, Add, Undo, no match and failure, in light, dark and e-ink.

## 4. On dev after merge

1. Watch one `gmail-newsletters-dev` run. The run log line shows `scored=N suggested=K dropped=M fallbacks=0`.
2. In Review newsletters, search part of a newsletter's address that isn't listed. It appears under "In your Gmail". Tap Add, and its last 30 days arrive.
3. Check with the Supabase MCP (read-only) that no new `newsletter_senders` rows exist for dropped senders: every new row since the deploy has `found_by` in (`rules`, `model`, `reader`), and model rows have a score at or above the cut-off.
