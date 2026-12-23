# Quickstart

## 1. Check it from the repo alone (no secrets, no cost)

```bash
uv sync
uv run newsletter-training plan --mode full          # counts match the spec's tables
uv run newsletter-training run --fake --mode trial --out /tmp/trial
uv run newsletter-training train --data /tmp/trial/dataset --out /tmp/a
uv run newsletter-training train --data /tmp/trial/dataset --out /tmp/b
cmp /tmp/a/model.json /tmp/b/model.json              # identical
uv run pytest services/gmail/newsletter-training
uv run pytest services/gmail/newsletter-model
```

Expected: the report says the real-mail test was skipped and the model is not cleared to ship.

A full-size stand-in run (`run --fake --mode full`, 2,200 senders and 6,556 emails) took 2 minutes 9 seconds on the 4-core cloud machine used on Dec 22 2026. With the real Claude, writing takes longer.

Once a dataset is released, use `services/gmail/newsletter-training/data/<version>` in place of `/tmp/trial/dataset`.

## 2. Chris, once, after the merge

1. In Render, wait for the blueprint to add the workflow `classifier-training-dev`.
2. Make an Anthropic API key in the [Claude Console](https://platform.claude.com/settings/keys), used for this job only.
3. Open the workflow, then Environment, and add `ANTHROPIC_API_KEY` and `SUPABASE_SECRET_KEY` (the dev project's secret key, the same one the other dev jobs use). Save. Never paste either into a chat.
4. Delete the old cron job `newsletter-training-dev` (its Settings page, at the bottom). Render keeps it otherwise. It is suspended, so it cannot run.

## 3. The trial

1. Chris says yes to the cost (well under $1 expected).
2. In Render, open `classifier-training-dev`, select the task `train`, press Run Task and enter `["trial"]`. It writes 120 senders.
3. A Claude thread shows about 50 of the emails as a page that works on a phone. Chris approves them or asks for changes to the recipe.

## 4. The real test list

1. Export Gmail with [Google Takeout](https://takeout.google.com): Mail only, `.mbox`.
2. On the same computer, in a copy of this repo:

   ```bash
   uv run newsletter-training takeout ~/Downloads/Takeout/Mail/*.mbox --out ~/newsletter-test/test-list.json --count-only
   uv run newsletter-training takeout ~/Downloads/Takeout/Mail/*.mbox --out ~/newsletter-test/test-list.json
   ```

   Answer `n` (newsletter), `o` (not a newsletter) or `s` (skip). `b` goes back, `q` stops and keeps your answers.
3. In Supabase (dev), Storage, bucket `classifier-test-data`, make the folder `newsletter-sender` and upload `test-list.json` there.

## 5. The full run

1. Chris approves the trial and the cost (about $12 expected, $20 at most).
2. Run the task `train` with `["full"]`. If it stops, the same start continues it. Once it has finished, another start with the same recipe stops without spending anything. To pay for a second dataset from the same recipe, add the finished run's name: `["full", "full-2026-12-22.205730"]`.
3. A Claude thread unpacks the dataset, checks its fingerprint and opens a pull request with it.

## 6. Release, or go back

1. The report says whether the model can ship. If it can, the file is already in `classifier-models` on dev.
2. A pull request changes `VERSION` in `newsletter-model`'s `version.py` and adds the release record. Chris merges it.
3. To undo, change `VERSION` back.
4. Copying the model to production is a separate step that Chris approves.

## Retrain without Claude

Run the task `train` with `["retrain", "full-2026-12-22.205730"]`, using the name of the run whose dataset to train on.
