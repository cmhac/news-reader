# Quickstart: Newsletter classifier v1 and "Add a newsletter" search

## 1. Train and check the model (private data, never committed)

```bash
uv sync --group train
uv run newsletter-model train \
  --data /mnt/project-files/newsletter-classifier/split-v2 \
  --out /mnt/project-files/newsletter-classifier/model-v1/
```
Expected output: the gate report (R3). Test sender recall is at least 21/22 and at least 29/58 non-newsletters are dropped, both with full text and with the body blanked. Then the full-data bundle `newsletter-sender-<version>.json` and its report. Run it twice and compare the files: they must be byte-identical (SC-007).

## 2. Upload the bundle (Chris, by hand)

In the Supabase dashboard for **news-reader-dev**, go to Storage, open `classifier-models`, create the folder `newsletter-sender/` and upload `<version>.json` from project files `newsletter-classifier/model-v1/`. Do the same for prod before the release that pins this version.

## 3. Automated checks (CI runs these)

- `pnpm test`: Python featurizer and evaluator parity (`services/gmail/newsletter-model/tests`), worker integration (`services/gmail/newsletters/tests/test_sync_classifier.py`), Edge evaluator and `score` action (`packages/gmail-edge`), first pass with scoring, Gmail search grouping, and the Review newsletters search UI (Vitest).
- `pnpm gate migration-tests` and the database job: `found_by` defaults and checks, `add_newsletter_sender` and `undo_add_newsletter_sender` permissions, and no `authenticated` access to the `classifier-models` bucket.
- Playwright `apps/client/tests/ui/add-newsletter.spec.ts` in the demo app (`?demo=1`): search "heat" shows your senders first, the Gmail group, Add, Undo, no match and failure, in light, dark and e-ink.

## 4. On dev after merge

1. Watch one `gmail-newsletters-dev` run. The log shows `classifier <version> scored N suggested K dropped M fallbacks 0`.
2. In Review newsletters, search part of a newsletter's address that isn't listed. It appears under "In your Gmail". Tap Add, and its last 30 days arrive.
3. Check with the Supabase MCP (read-only) that no new `newsletter_senders` rows exist for dropped senders: every new row since the deploy has `found_by` in (`rules`, `model`, `reader`), and model rows have a score at or above the cut-off.
