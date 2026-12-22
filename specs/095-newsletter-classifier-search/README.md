# Smarter newsletter suggestions, and adding one the app missed

## In short

The app gets better at telling newsletters apart from other mail, using a small machine-learning model that runs on our own servers. Readers also get a search of their own Gmail to add a newsletter the app never suggested.

## What problem this solves

When mail looks like a newsletter, the app asks the reader to approve or reject its sender. The fixed rules behind that question catch almost every real newsletter, but also a lot of shop promotions and account notices: on the two test accounts, about 7 in 10 suggested senders were not newsletters. Reviewing them wastes time. And when the app does miss a newsletter, the reader has had no way to add it.

## What changes

- New senders that the old rules flag are now also scored by a gradient-boosted model (many small decision trees combined) trained on 301 senders labelled by hand. Only senders that score high enough are suggested; Substack-style platform senders are always suggested. The cut-off is set so about 95 in 100 real newsletters still get through.
- The same model also checks the app's first quick look at a newly connected Gmail, on our own server, so a new reader's first list is cleaner too.
- Nothing is kept about senders the model does not suggest. The trained model stays in private storage, because it is built from real mail and this code is public; the code that trains and runs it is in the repository.
- The existing search on Review newsletters now also looks in the last 3 months of your Gmail: type part of a name or address, see your own senders first and then new ones from Gmail with a few recent subject lines, and tap Add. Search results are never stored.
- Senders already waiting for review when this ships stay as they are.

## Where it fits

It changes how the Gmail worker picks newsletter senders (first built in 016, refined in 020 and 050) and adds to the Review newsletters part of Sources (092). Adding a sender works like approving one, including fetching its last 30 days of mail (089), and never looks in Gmail Spam (091).

## Status

Built Dec 17 2026; pull request in review. Before it works on dev, Chris uploads the private model file by hand (see quickstart). The model kept 19 of 22 test newsletters, below the 21 aimed for; Chris chose to ship it anyway. [117](../117-synthetic-classifier-training/) replaces the training data with made-up mail; this model stays live until a new one passes its test.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Gmail newsletter ingest](../016-gmail-newsletter-ingest/)
- [Review newsletters](../092-review-newsletters/)
- [Fetch on approve](../089-fetch-on-approve/)
- [Never look in Spam](../091-gmail-never-spam/)
