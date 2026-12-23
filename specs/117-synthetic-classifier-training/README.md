# Train the newsletter classifier on synthetic data

## In short

A repeatable way to build the small model that spots newsletters, using made-up emails written by Claude instead of anyone's real mail. Real mail is used only to check the result.

## What problem this solves

The app scores new senders with a small machine-learning model before suggesting them as newsletters. Today's model learned from 301 senders labelled by hand. That data is private, so nobody else can rebuild the model, and improving it means labelling more real mail.

## What changes

- The repository gets a recipe for about 2,000 made-up senders: 20 topics, a mix of easy and hard cases, and 12 kinds of tricky mail with a guaranteed number of each.
- A job on Render, started by hand, has Claude write and double-check the emails, trains the model and saves the results to private Supabase storage.
- The made-up training and test emails are kept in the repository, so anyone can retrain and test the model for free.
- A script on Chris's computer turns his own Gmail export into a short, private test list. That list is never put in the repository.
- A new model goes live only if it keeps at least 95% of real newsletters, screens out at least half of other senders, and Chris approves the switch.

People using the app see no new screens. The model still runs on the project's own servers, and no AI service reads their mail.

## Where it fits

It replaces the training data behind the model from 095. How the app uses the model stays the same.

## Status

Built Dec 22 2026. The hosted job has no schedule and runs only when someone starts it. The first full dataset is in the repository. The model trained on it has not been tested on real mail yet, so the current model stays live.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [The current classifier](../095-newsletter-classifier-search/)
- [Gmail newsletter ingest](../016-gmail-newsletter-ingest/)
