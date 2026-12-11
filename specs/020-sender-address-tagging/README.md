# Spot newsletters by the sender's address

## In short

A small fix to how the Gmail job recognises newsletters: if the word "newsletter" appears in the sender's own email address, the sender is treated as a newsletter.

## What problem this solves

Chris found a newsletter sender labelled "other" even though its address contained the word "newsletter". The job only looked at other clues, such as mailing-list headers.

## What changes

Adds a detection rule that checks the sender's From address, placed between two existing rules, and a new label for senders found this way. Existing senders were left as they were; Chris fixes old rows by hand.

## Where it fits

Changes the Gmail job from 016. It changed the shared data definitions in its own pull request, which led directly to 021, where that became the normal way of working.

## Status

Shipped Dec 9, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [016-gmail-newsletter-ingest](../016-gmail-newsletter-ingest/)
- Related: [021-contract-changes-in-any-pr](../021-contract-changes-in-any-pr/)
