# Newsletter classifier training

Makes the model that decides which senders to suggest as newsletters. The training mail is made up: Claude writes it from a recipe in this folder. The model itself is small, runs without any AI service, and is read by `../newsletter-model`.

You can run every step below without an account, a key or anyone's mail.

## Try it

```bash
uv sync
uv run newsletter-training plan --mode full                       # what the recipe asks for
uv run newsletter-training run --fake --mode trial --out /tmp/t   # a free dry run with a stand-in for Claude
uv run newsletter-training train --data /tmp/t/dataset --out /tmp/model
```

`train` writes `model.json` and a report. The same dataset, code and library versions always give the same model file. A dry run's emails are nonsense, so its model is only good for checking the code.

To write new mail with Claude, set `ANTHROPIC_API_KEY` and leave out `--fake`. This costs money. The run stops before it passes the dollar limit in `recipe.toml`.

## Change it

| File          | What it holds                                                                            |
| ------------- | ---------------------------------------------------------------------------------------- |
| `recipe.toml` | How many senders of each topic, kind and difficulty, the tricky cases, models and limits |
| `prompts/`    | What Claude is told, including the definition of a newsletter                            |
| `data/`       | Released synthetic datasets, training and test. One folder per version                   |
| `releases/`   | One record for each released model                                                       |

After a change, run a trial, read some of the emails, then make a full dataset.

## Real test mail is not in git

Non-synthetic test data is not tracked in git, and must never be. The project's own is a short list of the owner's mail. It is in the private Supabase bucket `classifier-test-data`, under `newsletter-sender/` (`test-list.json`). It is only used to score a finished model. It is never sent to an AI service or used to train.

Without that list everything still runs, and the report says the real-mail test was skipped.

To test on your own mail:

1. Export your Gmail with [Google Takeout](https://takeout.google.com) (Mail only).
2. Label your senders. This runs on your computer and never uses the network:

   ```bash
   uv run newsletter-training takeout All.mbox --out ~/private/test-list.json
   ```

   It refuses to save inside a git repository.

3. Add it to a training run:

   ```bash
   uv run newsletter-training train --data /tmp/t/dataset --out /tmp/model --test-list ~/private/test-list.json
   ```

The report lists the names of misjudged senders, so keep it private too.

## Good synthetic scores prove little

A model can do well on made-up mail and badly on real mail. Only the real test decides whether a model can ship: it must keep at least 95% of real newsletters and screen out at least half of the other senders.

## How the project makes a model

The Render service `newsletter-training-dev` runs the same code and saves to private storage on the dev project. Someone starts it by hand. Render needs a schedule, so it also starts once a year, but it never pays for the same recipe twice: a finished dataset is only made again when `TRAINING_AGAIN` is set to that run's name. A finished run changes nothing in the app: the app switches when a pull request changes `VERSION` in `../newsletter-model`, and switches back the same way. Copying a model to production is a separate step that the project owner approves.

The full steps are in [the quickstart](../../../specs/117-synthetic-classifier-training/quickstart.md).
